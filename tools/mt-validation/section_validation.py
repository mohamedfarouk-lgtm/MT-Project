"""Section vs metasession API validation for MT XML archives.

Ports the section validation rules used by the Metasession Markup Tool
(section_validator.py) so the standalone MT_Validation package can be handed
to the quality team without depending on the markup tool codebase.

Checks (per section in the XML):
  - Session has sections; live question slides belong to a section
  - XML <section_title> exactly matches QMS section API section_title
  - Section metadata fields match metasession API (subject, grade, term, etc.)
  - Question IDs used in the section (live slides + worksheet) match the
    section API question_ids list exactly (skipped for revision/foundation sections)
"""
from __future__ import annotations

import re
from pathlib import Path

import qms_api

QUESTION_ROLES = {"example", "interactive_example"}
QUESTION_ID_RE = re.compile(r"^(\d{12})\.(\d{2})$")
SECTION_ID_RE = re.compile(r"^\d{12}$")

SECTIONS_REPORT_NAME = "sections_validation_results.txt"


def get_reports_dir() -> Path:
    root = Path(__file__).resolve().parent
    return root / "data" / "temp" / "reports"


def get_sections_report_path() -> Path:
    return get_reports_dir() / SECTIONS_REPORT_NAME


def _cell_str(value) -> str:
    if value is None:
        return ""
    return str(value).strip()


def normalize_section_type(raw, default: str = "regular") -> str:
    s = _cell_str(raw) or _cell_str(default) or "regular"
    lowered = s.lower()
    if lowered == "full curriculum":
        return "regular"
    if lowered == "final revision":
        return "revision"
    if lowered == "foundation":
        return "foundation"
    return lowered


def is_section_id(value) -> bool:
    return bool(SECTION_ID_RE.fullmatch(_cell_str(value)))


def base_question_id(question_id: str) -> str | None:
    qid = _cell_str(question_id)
    if not qid:
        return None
    match = QUESTION_ID_RE.match(qid)
    if match:
        return match.group(1)
    if SECTION_ID_RE.fullmatch(qid):
        return qid
    return None


def skip_section_question_validation(section_type: str) -> bool:
    return normalize_section_type(section_type) in {"revision", "foundation"}


def init_sections_validation_results() -> Path:
    """Return the section validation report path without writing a file."""
    return get_sections_report_path()


def collect_sections_from_xml(root, slides) -> list[dict]:
    """Build section records from XML: id, type, title, used question base ids."""
    sections: list[dict] = []
    for child in root:
        if child.tag != "section":
            continue
        section_id = _cell_str(child.get("section_id"))
        section_type = normalize_section_type(child.get("section_type"))
        title_el = child.find("section_title")
        section_title = ""
        if title_el is not None and title_el.text:
            section_title = title_el.text.strip()

        used_ids: list[str] = []
        for slide in slides:
            if slide.get("section_id") != section_id:
                continue
            if slide.get("slide_role") not in QUESTION_ROLES:
                continue
            base = base_question_id(slide.get("question_id"))
            if base:
                used_ids.append(base)

        for worksheet in child.findall("worksheet"):
            for question in worksheet.findall("question"):
                base = base_question_id(question.get("question_id"))
                if base:
                    used_ids.append(base)

        sections.append({
            "section_id": section_id,
            "section_type": section_type,
            "section_title": section_title,
            "used_question_ids": used_ids,
        })
    return sections


def validate_xml_section_coverage(root, slides) -> list[str]:
    """Ensure the XML has sections and live question slides are assigned to one."""
    errors: list[str] = []
    section_ids = {
        _cell_str(sec.get("section_id"))
        for sec in collect_sections_from_xml(root, slides)
        if is_section_id(sec.get("section_id"))
    }
    if not section_ids:
        errors.append("Session has no sections: XML contains no valid section_id values.")

    orphan_examples: list[str] = []
    for slide in slides:
        if slide.get("slide_role") not in QUESTION_ROLES:
            continue
        qid = _cell_str(slide.get("question_id"))
        if not qid:
            continue
        sid = _cell_str(slide.get("section_id"))
        label = slide.get("slide_number") or slide.get("slide_id") or "?"
        if not is_section_id(sid):
            orphan_examples.append(
                f"Slide {label}: question_id '{qid}' is not assigned to a section "
                "(missing section_id)."
            )

    if orphan_examples:
        count = len(orphan_examples)
        noun = "question" if count == 1 else "questions"
        errors.append(f"{count} {noun} are not assigned to a section.")
        errors.append(f"Example: {orphan_examples[0]}")
    return errors


def validate_section_titles_from_xml(sections: list[dict]) -> list[str]:
    """Compare XML section_title values with QMS API section_title."""
    errors: list[str] = []
    for section in sections:
        sid = section.get("section_id")
        if not is_section_id(sid):
            continue
        api_data = qms_api.fetch_section_data(sid)
        if not api_data:
            errors.append(
                f"[section_id={sid}] Could not fetch section data from QMS API "
                "for section_title validation."
            )
            continue
        api_title = _cell_str(api_data.get("section_title"))
        if not api_title:
            errors.append(f"[section_id={sid}] No section_title in API response.")
            continue
        xml_title = _cell_str(section.get("section_title"))
        if xml_title != api_title:
            errors.append(
                f"[section_id={sid}] section_title from XML ({xml_title!r}) "
                f"does not match API section_title ({api_title!r})."
            )
    return errors


def _metasession_field_values(metasession_data: dict) -> dict[str, str]:
    subject_obj = metasession_data.get("subject") or {}
    language_obj = metasession_data.get("language") or {}
    country_obj = metasession_data.get("country") or {}
    grade_obj = metasession_data.get("grade") or {}
    term_obj = metasession_data.get("term") or {}
    return {
        "subject_id": str(subject_obj.get("id", "")),
        "subject_name": str(subject_obj.get("name", "")),
        "subject_language_iso_code": str(language_obj.get("iso_code", "")),
        "term_code": f"t{term_obj.get('id', '')}" if isinstance(term_obj, dict) else "",
        "grade_id": str(grade_obj.get("id", "")),
        "grade_url_text": str(grade_obj.get("url_text", "")),
        "country_localization_key": str(country_obj.get("name", "")),
        "country_iso_code": str(country_obj.get("iso_code", "")),
        "language_name": str(language_obj.get("name", "")),
    }


def _field_check_rows(section_data: dict, metasession_data: dict) -> list[dict]:
    meta_vals = _metasession_field_values(metasession_data)
    specs = [
        ("subject_id", "subject_id", "subject.id"),
        ("subject_name", "subject_name", "subject.name"),
        ("subject_language_iso_code", "subject_language_iso_code", "language.iso_code"),
        ("term_code", "term_code", "term.id (as t{id})"),
        ("grade_id", "grade_id", "grade.id"),
        ("grade_url_text", "grade_url_text", "grade.url_text"),
        ("country_localization_key", "country_localization_key", "country.name"),
        ("country_iso_code", "country_iso_code", "country.iso_code"),
        ("language_name", "language_name", "language.name"),
    ]
    rows: list[dict] = []
    for sec_field, meta_key, meta_label in specs:
        sec_val = section_data.get(sec_field)
        meta_val = meta_vals.get(meta_key, "")
        sec_str = str(sec_val or "").strip()
        meta_str = str(meta_val or "").strip()
        if not sec_str and not meta_str:
            status = "SKIP"
        elif not sec_str or not meta_str:
            status = "SKIP"
        elif sec_str.lower() == meta_str.lower():
            status = "OK"
        else:
            status = "MISMATCH"
        rows.append({
            "field": sec_field,
            "section_label": f"section.{sec_field}",
            "metasession_label": f"metasession.{meta_label}",
            "section_value": sec_str or "(empty)",
            "metasession_value": meta_str or "(empty)",
            "status": status,
        })
    return rows


def _format_extra_api_question_error(section_id: str, unused_qids: list[str]) -> str:
    max_show = 200
    shown = unused_qids[:max_show]
    suffix = ""
    if len(unused_qids) > max_show:
        suffix = f" (and {len(unused_qids) - max_show} more)"
    return (
        f"[section_id={section_id}] {len(unused_qids)} question_id(s) in section API "
        f"but not used in this session: {shown}{suffix}"
    )


def _truncate(value: str, max_len: int = 22) -> str:
    if len(value) <= max_len:
        return value
    return value[: max_len - 3] + "..."


def _append_coverage_failure(
    *,
    metasession_id: str,
    xml_label: str,
    errors: list[str],
) -> None:
    """No-op: section validation report file writing is disabled."""
    return


def _write_section_report(
    *,
    section_id: str,
    metasession_id: str,
    xml_label: str,
    section_fetch_ok: bool,
    metasession_fetch_ok: bool,
    field_rows: list[dict],
    used_question_ids: list[str],
    api_question_ids: set[str],
    errors: list[str],
    section_type: str,
    question_check_skipped: bool,
) -> None:
    """No-op: section validation report file writing is disabled."""
    return


def _validate_one_section(
    section: dict,
    *,
    metasession_id: str,
    metasession_data: dict | None,
    xml_label: str,
    write_reports: bool,
) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []
    section_id = section.get("section_id")
    if not is_section_id(section_id):
        return [f"Section has invalid or missing section_id: {section_id!r}"], warnings

    section_data = qms_api.fetch_section_data(section_id)
    if section_data is None:
        errors.append(f"[section_id={section_id}] Could not fetch section data from QMS API.")
    if metasession_data is None:
        errors.append(f"[metasession_id={metasession_id}] Could not fetch metasession data from API.")

    section_type = normalize_section_type(section.get("section_type"))
    used_unique = sorted({q for q in section.get("used_question_ids", []) if q})
    skip_question_check = skip_section_question_validation(section_type)

    if section_data is None or metasession_data is None:
        if write_reports:
            _write_section_report(
                section_id=section_id,
                metasession_id=metasession_id,
                xml_label=xml_label,
                section_fetch_ok=section_data is not None,
                metasession_fetch_ok=metasession_data is not None,
                field_rows=[],
                used_question_ids=used_unique,
                api_question_ids=set(),
                errors=errors,
                section_type=section_type,
                question_check_skipped=skip_question_check,
            )
        return errors, warnings

    field_rows = _field_check_rows(section_data, metasession_data)
    for row in field_rows:
        if row["status"] == "MISMATCH":
            errors.append(
                f"[section_id={section_id}] Mismatch: {row['section_label']}="
                f"{row['section_value']!r} vs {row['metasession_label']}="
                f"{row['metasession_value']!r}"
            )

    api_question_ids: set[str] = set()
    raw_qids = section_data.get("question_ids")
    if isinstance(raw_qids, list):
        api_question_ids = {str(q) for q in raw_qids}

    if not skip_question_check:
        missing_qids = [q for q in used_unique if q not in api_question_ids]
        unused_in_xml = sorted(api_question_ids - set(used_unique))
        if missing_qids:
            errors.append(
                f"[section_id={section_id}] {len(missing_qids)} question_id(s) used in XML "
                f"but NOT in section.question_ids: {missing_qids}"
            )
        if unused_in_xml:
            errors.append(_format_extra_api_question_error(section_id, unused_in_xml))

    if write_reports:
        _write_section_report(
            section_id=section_id,
            metasession_id=metasession_id,
            xml_label=xml_label,
            section_fetch_ok=True,
            metasession_fetch_ok=True,
            field_rows=field_rows,
            used_question_ids=used_unique,
            api_question_ids=api_question_ids,
            errors=errors,
            section_type=section_type,
            question_check_skipped=skip_question_check,
        )
    return errors, warnings


def validate_sections_from_xml(
    root,
    slides,
    *,
    metasession_id: str,
    xml_label: str = "",
    write_reports: bool = True,
) -> tuple[list[str], list[str]]:
    """Run all MMT-style section validations against an MT XML tree."""
    all_errors: list[str] = []
    all_warnings: list[str] = []
    mid = _cell_str(metasession_id) or _cell_str(root.get("metasession_id"))
    label = xml_label or f"{mid or 'unknown'}.xml"

    if not mid or not mid.isdigit():
        return ["Could not determine metasession_id for section validation."], []

    coverage_errors = validate_xml_section_coverage(root, slides)
    if coverage_errors:
        if write_reports:
            _append_coverage_failure(
                metasession_id=mid,
                xml_label=label,
                errors=coverage_errors,
            )
        return coverage_errors, []

    sections = collect_sections_from_xml(root, slides)
    title_errors = validate_section_titles_from_xml(sections)
    if title_errors:
        if write_reports:
            _append_coverage_failure(
                metasession_id=mid,
                xml_label=label,
                errors=title_errors,
            )
        return title_errors, []

    metasession_data = qms_api.fetch_metasession_data(mid)
    for section in sections:
        errs, warns = _validate_one_section(
            section,
            metasession_id=mid,
            metasession_data=metasession_data,
            xml_label=label,
            write_reports=write_reports,
        )
        all_errors.extend(errs)
        all_warnings.extend(warns)
    return all_errors, all_warnings
