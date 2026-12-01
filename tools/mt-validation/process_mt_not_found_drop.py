#!/usr/bin/env python3
"""Process MTs dropped into MT_Validation/data/input across 4 sheets.

What it does:
1) Reads *_mt.zip files from data/input (default).
2) Runs sheet actions for sessions found on any sheet, for ALL Hamed-column
   statuses (blank, Approved, MT folder not found, etc.).
3) Runs QMS question_type sync for every drop-folder MT that appears on the
   sheet (any Hamed status), not only ones changed by actions.
4) Writes ONE summary report of MTs found on the sheet and changed.

Default drop folder:
  <this folder>/data/input
"""

from __future__ import annotations

import argparse
import csv
import os
import shutil
import subprocess
import sys
import tempfile
from collections import defaultdict
from pathlib import Path


MT_VALIDATION = Path(__file__).resolve().parent
CLONE = Path("/Users/ahmedhamed/Documents/Clone")
DEFAULT_DROP = MT_VALIDATION / "data" / "input"
SUMMARY_REPORT_NAME = "mt_changed_by_sheet_report.csv"


def run_cmd(args: list[str], *, cwd: Path | None = None, env: dict | None = None) -> int:
    print("\n$ " + " ".join(args), flush=True)
    proc = subprocess.run(args, cwd=str(cwd or CLONE), env=env)
    return proc.returncode


def load_ids(drop_folder: Path) -> list[str]:
    ids = sorted(p.stem.replace("_mt", "") for p in drop_folder.glob("*_mt.zip"))
    return [i for i in ids if i]


def parse_session_results(report_csv: Path) -> dict[str, dict[str, object]]:
    """Return per-session summary from a subject action report."""
    out: dict[str, dict[str, object]] = {}
    if not report_csv.exists():
        return out

    with report_csv.open(newline="", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            sid = (row.get("Meta-session ID") or "").strip()
            status = (row.get("Status") or "").strip()
            if not sid:
                continue
            item = out.setdefault(
                sid,
                {"found_on_sheet": True, "updated_count": 0, "statuses": defaultdict(int)},
            )
            item["found_on_sheet"] = True
            item["statuses"][status] += 1  # type: ignore[index]
            if status.lower() == "updated":
                item["updated_count"] = int(item["updated_count"]) + 1
    return out


def write_summary_report(
    path: Path,
    drop_ids: list[str],
    by_subject: dict[str, dict[str, dict[str, object]]],
) -> tuple[list[str], list[str]]:
    """Write one CSV for MTs found on sheet; return (found_ids, changed_ids)."""
    rows: list[dict[str, str]] = []
    found_ids: list[str] = []
    changed_ids: list[str] = []

    for sid in drop_ids:
        subjects_found: list[str] = []
        subjects_changed: list[str] = []
        total_updates = 0
        for subject, data in by_subject.items():
            info = data.get(sid)
            if not info:
                continue
            if info.get("found_on_sheet"):
                subjects_found.append(subject)
            updated = int(info.get("updated_count") or 0)
            if updated > 0:
                subjects_changed.append(subject)
                total_updates += updated

        if not subjects_found:
            continue

        found_ids.append(sid)
        status = "changed" if subjects_changed else "found_on_sheet"
        if subjects_changed:
            changed_ids.append(sid)

        rows.append(
            {
                "Meta-session ID": sid,
                "Found on sheet subjects": ", ".join(subjects_found),
                "Changed by sheet subjects": ", ".join(subjects_changed),
                "Updated actions": str(total_updates),
                "Status": status,
            }
        )

    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(
            f,
            fieldnames=[
                "Meta-session ID",
                "Found on sheet subjects",
                "Changed by sheet subjects",
                "Updated actions",
                "Status",
            ],
        )
        writer.writeheader()
        writer.writerows(rows)
    return found_ids, changed_ids


def copy_ids_to_tmp(drop_folder: Path, ids: set[str], tmp_dir: Path) -> int:
    if tmp_dir.exists():
        shutil.rmtree(tmp_dir)
    tmp_dir.mkdir(parents=True, exist_ok=True)
    count = 0
    for sid in sorted(ids):
        src = drop_folder / f"{sid}_mt.zip"
        if not src.exists():
            continue
        shutil.copy2(src, tmp_dir / src.name)
        count += 1
    return count


def copy_back_from_tmp(tmp_dir: Path, drop_folder: Path) -> int:
    count = 0
    for zp in tmp_dir.glob("*_mt.zip"):
        shutil.copy2(zp, drop_folder / zp.name)
        count += 1
    return count


def script_path(name: str) -> Path:
    local = MT_VALIDATION / name
    if local.exists():
        return local
    return CLONE / name


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument(
        "--drop-folder",
        default=str(DEFAULT_DROP),
        help="Folder containing *_mt.zip files (default: data/input)",
    )
    ap.add_argument(
        "--subjects",
        default="mathematics,arabic,english,science",
        help="Comma list from: mathematics,arabic,english,science",
    )
    ap.add_argument(
        "--run-qms",
        action="store_true",
        default=True,
        help="Run QMS question_type sync for sheet-found MTs (default: on)",
    )
    args = ap.parse_args()

    drop_folder = Path(args.drop_folder)
    if not drop_folder.is_dir():
        print(f"Drop folder not found: {drop_folder}", file=sys.stderr)
        return 1

    ids = load_ids(drop_folder)
    if not ids:
        print(f"No *_mt.zip files found in: {drop_folder}")
        return 0

    subject_order = [s.strip().lower() for s in args.subjects.split(",") if s.strip()]
    valid = {"mathematics", "arabic", "english", "science"}
    bad = [s for s in subject_order if s not in valid]
    if bad:
        print(f"Unsupported subjects: {bad}", file=sys.stderr)
        return 1

    ids_csv = ",".join(ids)
    print(f"Drop folder: {drop_folder}")
    print(f"MT ZIPs found: {len(ids)}")
    print(f"Subjects: {subject_order}")
    print("Hamed filter: ALL statuses (include_all_hamed=ON)")

    specs = {
        "mathematics": {
            "script": script_path("apply_mathematics_question_actions.py"),
        },
        "arabic": {
            "script": script_path("apply_arabic_question_actions.py"),
        },
        "english": {
            "script": script_path("apply_english_question_actions.py"),
        },
        "science": {
            "script": script_path("apply_sciences_question_actions.py"),
            "extra_args": ["--all-actions"],
        },
    }

    env = os.environ.copy()
    py_path = env.get("PYTHONPATH", "")
    parts = [str(CLONE), str(MT_VALIDATION)]
    if py_path:
        parts.append(py_path)
    env["PYTHONPATH"] = os.pathsep.join(parts)

    by_subject: dict[str, dict[str, dict[str, object]]] = {}
    failed_subjects: list[str] = []

    with tempfile.TemporaryDirectory(prefix="mt_sheet_reports_") as tmp:
        tmp_dir = Path(tmp)
        for subject in subject_order:
            spec = specs[subject]
            script = spec["script"]
            if not script.exists():
                print(f"[{subject}] script missing: {script}", file=sys.stderr)
                failed_subjects.append(subject)
                continue

            report = tmp_dir / f"{subject}_tmp_report.csv"
            cmd = [
                sys.executable,
                str(script),
                "--session-ids",
                ids_csv,
                "--include-all-hamed",
                "--folders",
                str(drop_folder),
                "--output-dir",
                str(drop_folder),
                "--report",
                str(report),
            ]
            cmd.extend(spec.get("extra_args", []))
            code = run_cmd(cmd, cwd=CLONE, env=env)
            if code != 0:
                failed_subjects.append(subject)
                continue

            parsed = parse_session_results(report)
            by_subject[subject] = {sid: info for sid, info in parsed.items() if sid in set(ids)}
            changed_now = sorted(
                sid for sid, info in by_subject[subject].items() if int(info.get("updated_count") or 0) > 0
            )
            print(f"[{subject}] changed sessions: {len(changed_now)}", flush=True)

        summary_path = drop_folder / SUMMARY_REPORT_NAME
        found_ids, changed_ids = write_summary_report(summary_path, ids, by_subject)

        print("\n=== MTs found on sheet (any Hamed status) ===")
        if found_ids:
            for sid in found_ids:
                print(sid)
        else:
            print("(none)")
        print(f"Total found: {len(found_ids)}")

        print("\n=== MTs changed by sheet ===")
        if changed_ids:
            for sid in changed_ids:
                print(sid)
        else:
            print("(none)")
        print(f"Total changed: {len(changed_ids)}")
        print(f"Report: {summary_path}")

        if failed_subjects:
            print(f"Subjects failed: {failed_subjects}", file=sys.stderr)

        if not args.run_qms:
            return 1 if failed_subjects else 0

        # QMS for all drop MTs found on sheet under any Hamed status.
        qms_ids = set(found_ids)
        if not qms_ids:
            print("No sheet-found sessions -> QMS sync skipped.")
            return 1 if failed_subjects else 0

        tmp_qms = Path("/tmp/mt_sheet_qms_all_hamed")
        copied = copy_ids_to_tmp(drop_folder, qms_ids, tmp_qms)
        print(f"Prepared {copied} sheet-found ZIP(s) for QMS sync in {tmp_qms}")
        if copied == 0:
            return 1 if failed_subjects else 0

        qms_script = script_path("sync_question_types_qms.py")
        if not qms_script.exists():
            print(f"QMS script missing: {qms_script}", file=sys.stderr)
            return 1

        qms_report = tmp_dir / "qms_tmp_report.csv"
        qms_cmd = [
            sys.executable,
            str(qms_script),
            str(tmp_qms),
            "--report",
            str(qms_report),
        ]
        qms_code = run_cmd(qms_cmd, cwd=CLONE, env=env)
        if qms_code != 0:
            return 1

        copied_back = copy_back_from_tmp(tmp_qms, drop_folder)
        print(f"QMS done. Copied back {copied_back} ZIP(s) to {drop_folder}")
        return 1 if failed_subjects else 0


if __name__ == "__main__":
    raise SystemExit(main())
