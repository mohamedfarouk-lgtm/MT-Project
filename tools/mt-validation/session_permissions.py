"""Self-contained skipping_validations permission support for MT validation."""

from __future__ import annotations

from pathlib import Path

KNOWN_PERMISSION_TAGS = frozenset({
    "questionless_section",
    "mcq_free_percentage",
    "free_worksheet_question_count",
    "no_examples",
    "no_interactive_examples",
    "extra_regular_sections",
    "allow_duplicate_question_id",
})


def cell_str(value) -> str:
    if value is None:
        return ""
    return str(value).strip()


class PermissionContext:
    """Session/section validation skip permissions from skipping_validations sheet."""

    __slots__ = ("session_tags", "section_tags")

    def __init__(self) -> None:
        self.session_tags: set[str] = set()
        self.section_tags: dict[str, set[str]] = {}

    def has_session_permission(self, tag: str) -> bool:
        return tag in self.session_tags

    def has_section_permission(self, section_id: str, tag: str) -> bool:
        return tag in self.section_tags.get(cell_str(section_id), set())

    def info_lines(self) -> list[str]:
        lines = [
            f"permission_tag '{tag}' applied for this session."
            for tag in sorted(self.session_tags)
        ]
        for section_id in sorted(self.section_tags):
            for tag in sorted(self.section_tags[section_id]):
                lines.append(f"permission_tag '{tag}' applied for section {section_id}.")
        return lines


def skipping_validations_from_sheet_rows(
    rows: list[list[str]],
) -> tuple[dict[str, PermissionContext], list[str]]:
    """Build metasession_id -> PermissionContext from skipping_validations sheet rows."""
    by_meta: dict[str, PermissionContext] = {}
    errors: list[str] = []
    if not rows:
        return by_meta, errors
    start = 1 if rows and cell_str(rows[0][0]).lower() == "metasession_id" else 0
    for row in rows[start:]:
        if not row:
            continue
        meta_id = cell_str(row[0] if len(row) > 0 else "")
        section_id = cell_str(row[1] if len(row) > 1 else "")
        tag = cell_str(row[2] if len(row) > 2 else "")
        if not meta_id or not tag:
            continue
        if tag not in KNOWN_PERMISSION_TAGS:
            errors.append(
                f"Unknown permission_tag '{tag}' for metasession_id '{meta_id}'."
            )
            continue
        ctx = by_meta.setdefault(meta_id, PermissionContext())
        if section_id:
            ctx.section_tags.setdefault(section_id, set()).add(tag)
        else:
            ctx.session_tags.add(tag)
    return by_meta, errors


def permissions_for_metasession(
    by_meta: dict[str, PermissionContext] | None,
    metasession_id: str,
) -> PermissionContext:
    """Return permissions for one metasession (empty if none)."""
    if not by_meta:
        return PermissionContext()
    return by_meta.get(cell_str(metasession_id), PermissionContext())


SKIP_VALIDATIONS_SPREADSHEET_ID = "1m-gKt3Y6ihjp9Py3GuwLfCuNq_PjUyP5IqJl3cS68Lo"
SKIP_VALIDATIONS_TAB = "skipping_validations"
SKIP_VALIDATIONS_RANGE = "A:C"
GOOGLE_SCOPES = ["https://www.googleapis.com/auth/spreadsheets"]


def _tool_root() -> Path:
    return Path(__file__).resolve().parent


def _credentials_paths() -> tuple[Path, Path]:
    # OAuth files live OUTSIDE the project (never commit/upload them).
    # Folder from MT_SECRETS_DIR, default ~/mt-secrets.
    import os
    root = Path(os.environ.get("MT_SECRETS_DIR") or (Path.home() / "mt-secrets"))
    return root / "credentials.json", root / "token_sheet.json"


def _load_sheets_credentials():
    credentials_path, token_path = _credentials_paths()
    try:
        from google.auth.transport.requests import Request
        from google.oauth2.credentials import Credentials
        from google_auth_oauthlib.flow import InstalledAppFlow
    except ImportError as exc:
        raise RuntimeError(f"Missing Google Sheets auth dependencies: {exc}") from exc

    creds = None
    if token_path.exists():
        try:
            creds = Credentials.from_authorized_user_file(str(token_path), GOOGLE_SCOPES)
        except Exception:
            creds = None

    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            if not credentials_path.exists():
                raise RuntimeError(f"Missing OAuth client file: {credentials_path}")
            flow = InstalledAppFlow.from_client_secrets_file(
                str(credentials_path),
                GOOGLE_SCOPES,
            )
            creds = flow.run_local_server(port=0)
        token_path.write_text(creds.to_json(), encoding="utf-8")
    return creds


def load_skipping_validations_rows() -> tuple[list[list[str]], str | None]:
    """Read skipping_validations sheet rows. Returns (rows, error_message)."""
    try:
        from googleapiclient.discovery import build
    except ImportError as exc:
        return [], f"Missing google-api-python-client: {exc}"

    try:
        creds = _load_sheets_credentials()
        service = build("sheets", "v4", credentials=creds, cache_discovery=False)
        range_name = f"{SKIP_VALIDATIONS_TAB}!{SKIP_VALIDATIONS_RANGE}"
        result = (
            service.spreadsheets()
            .values()
            .get(spreadsheetId=SKIP_VALIDATIONS_SPREADSHEET_ID, range=range_name)
            .execute()
        )
        return result.get("values", []) or [], None
    except Exception as exc:
        return [], f"Could not read skipping_validations sheet: {exc}"


def load_skipping_validations_by_metasession() -> tuple[dict[str, PermissionContext], list[str]]:
    """Load permissions keyed by metasession_id. Callers should abort on errors."""
    rows, load_err = load_skipping_validations_rows()
    if load_err:
        return {}, [load_err]
    return skipping_validations_from_sheet_rows(rows)
