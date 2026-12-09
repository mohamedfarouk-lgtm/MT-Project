"""XML-side session content validations ported from the 4Cs tools."""

from __future__ import annotations

import re
import xml.etree.ElementTree as ET

from session_permissions import PermissionContext

ICT_SUBJECTS_RULE40_EXEMPT = frozenset({
    "تكنولوجيا المعلومات والاتصالات",
    "information and communication technology",
    "ict",
    "تكنولوجيا المعلومات والاتصالات (ict)",
    "information and communication technology (ict)",
})

WORKSHEET_COUNT_BOUNDS: dict[int, tuple[int, int]] = {
    1: (20, 40),
    2: (15, 25),
    3: (10, 20),
    4: (10, 15),
}

REGULAR_SECTION_MIN_EXAMPLE_SLIDES = 2
REGULAR_SECTION_MIN_INTERACTIVE_EXAMPLE_SLIDES = 2

RULE40_LIVE_ROLES = frozenset({"example", "interactive_example"})
RULE40_WORKSHEET_ROLES = frozenset({"practice"})

_QUESTION_ID_RE = re.compile(r"^\d{12}(?:\.\d+)?$")


def cell_str(value) -> str:
    if value is None:
        return ""
    return str(value).strip()


def normalize_metasession_type(value) -> str:
    text = cell_str(value)
    lowered = text.lower()
    if lowered == "full curriculum":
        return "regular"
    if lowered == "final revision":
        return "revision"
    if lowered == "foundation":
        return "foundation"
    return lowered


def normalize_section_type(value) -> str:
    text = cell_str(value)
    lowered = text.lower()
    if lowered == "full curriculum":
        return "regular"
    if lowered == "final revision":
        return "revision"
    if lowered == "foundation":
        return "foundation"
    return lowered


def split_question_id_for_api(q_id: str) -> tuple[str | None, int | None]:
    s = cell_str(q_id)
    if not s:
        return None, None
    if "." not in s:
        return s, None
    int_part, dec_part = s.split(".", 1)
    int_part = int_part.strip()
    dec_part = dec_part.strip()
    if not int_part:
        return None, None
    if not dec_part or dec_part == "0":
        return int_part, None
    try:
        return int_part, int(dec_part)
    except ValueError:
        return int_part, None


def is_question_id(value) -> bool:
    s = cell_str(value)
    return bool(s and _QUESTION_ID_RE.fullmatch(s))


def question_type_from_metadata(q_id: str, metadata_by_id: dict[str, dict]) -> str | None:
    """Resolve question type for q_id from QMS metadata type array."""
    base_id, type_index = split_question_id_for_api(q_id)
    if not base_id:
        return None
    metadata = metadata_by_id.get(base_id)
    if not metadata:
        return None
    types = metadata.get("type")
    if isinstance(types, str):
        return cell_str(types).lower()
    if not isinstance(types, list) or not types:
        return None
    if type_index is None:
        return cell_str(types[0]).lower()
    idx = type_index - 1
    if 0 <= idx < len(types):
        return cell_str(types[idx]).lower()
    return None


def collect_regular_sections_from_xml(root: ET.Element) -> dict[str, str]:
    """Map section_id -> section_type for regular sections in XML."""
    regular: dict[str, str] = {}
    for section in root.findall(".//section"):
        sid = cell_str(section.get("section_id"))
        stype = normalize_section_type(section.get("section_type"))
        if sid and stype == "regular":
            regular[sid] = stype
    return regular


def collect_all_sections_from_xml(root: ET.Element) -> dict[str, str]:
    """Map section_id -> section_type for all sections."""
    sections: dict[str, str] = {}
    for section in root.findall(".//section"):
        sid = cell_str(section.get("section_id"))
        stype = normalize_section_type(section.get("section_type"))
        if sid:
            sections[sid] = stype or "unknown"
    return sections


def validate_regular_section_count(
    xml_metasession_type: str,
    regular_sections: dict[str, str],
) -> list[str]:
    if normalize_metasession_type(xml_metasession_type) != "regular":
        return []
    count = len(regular_sections)
    if count < 1 or count > 4:
        return [
            f"Regular session must have between 1 and 4 regular sections; found {count}."
        ]
    return []


def validate_total_section_count(
    sections: dict[str, str],
    xml_metasession_type: str = "",
    permissions: PermissionContext | None = None,
) -> list[str]:
    if normalize_metasession_type(xml_metasession_type) != "regular":
        return []
    count = len(sections)
    if count < 1:
        return [f"Session must have between 1 and 4 sections; found {count}."]
    if count > 4:
        perms = permissions or PermissionContext()
        if perms.has_session_permission("extra_regular_sections"):
            return []
        return [f"Session must have between 1 and 4 sections; found {count}."]
    return []


def count_worksheet_questions_for_section_xml(section: ET.Element) -> int:
    count = 0
    for child in section:
        if child.tag == "worksheet":
            count += len(child.findall("question"))
    return count


def validate_regular_section_worksheet_counts_xml(
    regular_sections: dict[str, str],
    root: ET.Element,
    permissions: PermissionContext | None = None,
) -> list[str]:
    if not regular_sections:
        return []
    bounds = WORKSHEET_COUNT_BOUNDS.get(len(regular_sections))
    if bounds is None:
        return []
    min_q, max_q = bounds
    errors: list[str] = []
    perms = permissions or PermissionContext()
    for section in root.findall(".//section"):
        sid = cell_str(section.get("section_id"))
        if sid not in regular_sections:
            continue
        if (
            perms.has_section_permission(sid, "questionless_section")
            or perms.has_section_permission(sid, "free_worksheet_question_count")
        ):
            continue
        count = count_worksheet_questions_for_section_xml(section)
        if count == 0:
            errors.append(
                f"section {sid}: regular section must have a worksheet with questions."
            )
        elif count < min_q or count > max_q:
            errors.append(
                f"section {sid}: worksheet has {count} question(s); "
                f"expected {min_q}-{max_q} for {len(regular_sections)} regular section(s)."
            )
    return errors


def validate_regular_section_live_roles_xml(
    regular_sections: dict[str, str],
    root: ET.Element,
    permissions: PermissionContext | None = None,
) -> list[str]:
    errors: list[str] = []
    perms = permissions or PermissionContext()
    for section in root.findall(".//section"):
        sid = cell_str(section.get("section_id"))
        if sid not in regular_sections:
            continue
        if perms.has_section_permission(sid, "questionless_section"):
            continue
        example_count = 0
        interactive_count = 0
        for slide in section.findall(".//slide"):
            if slide.get("slide_category") != "question":
                continue
            role = cell_str(slide.get("slide_role")).lower().replace(" ", "_")
            if role == "example":
                example_count += 1
            elif role == "interactive_example":
                interactive_count += 1
        if (
            example_count < REGULAR_SECTION_MIN_EXAMPLE_SLIDES
            and not perms.has_section_permission(sid, "no_examples")
        ):
            errors.append(f"section {sid}: missing at least two example question slides.")
        if (
            interactive_count < REGULAR_SECTION_MIN_INTERACTIVE_EXAMPLE_SLIDES
            and not perms.has_section_permission(sid, "no_interactive_examples")
        ):
            errors.append(
                f"section {sid}: missing at least two interactive_example question slides."
            )
    return errors


def validate_sections_have_instructional_from_xml(root: ET.Element) -> list[str]:
    """Every <section> must contain at least one slide_role=instructional."""
    errors: list[str] = []
    for section in root.findall(".//section"):
        sid = cell_str(section.get("section_id")) or "<unknown>"
        has_instructional = False
        for slide in section.findall(".//slide"):
            role = cell_str(slide.get("slide_role")).lower().replace(" ", "_")
            if role == "instructional":
                has_instructional = True
                break
        if not has_instructional:
            errors.append(f"section {sid}: missing at least one instructional slide.")
    return errors


def _normalize_grade_digits(grade: str) -> str:
    match = re.search(r"\d+", cell_str(grade))
    if match:
        return str(int(match.group()))
    return cell_str(grade)


def is_rule40_exempt(grade: str, subject: str) -> bool:
    try:
        g = int(_normalize_grade_digits(grade))
    except (TypeError, ValueError):
        g = -1
    if g in {10, 11, 12}:
        return True
    subj = cell_str(subject).lower()
    if g == 1 and subj == "اللغة العربية":
        return True
    return subj in ICT_SUBJECTS_RULE40_EXEMPT


def _rule40_bucket_for_role(role: str) -> str | None:
    normalized = cell_str(role).lower().replace(" ", "_")
    if normalized == "interactive":
        normalized = "interactive_example"
    if normalized in RULE40_LIVE_ROLES:
        return "live"
    if normalized in RULE40_WORKSHEET_ROLES:
        return "worksheet"
    return None


def _xml_question_rows_for_rule40(root: ET.Element) -> list[dict[str, str]]:
    rows: list[dict[str, str]] = []
    for slide in root.findall(".//slide"):
        if slide.get("slide_category") != "question":
            continue
        qid = cell_str(slide.get("question_id"))
        if not qid:
            continue
        role = cell_str(slide.get("slide_role")).lower().replace(" ", "_")
        if role == "interactive":
            role = "interactive_example"
        if role in RULE40_LIVE_ROLES:
            rows.append({"question_id": qid, "question_role": role})
    for question in root.findall(".//worksheet/question"):
        qid = cell_str(question.get("question_id"))
        if qid:
            rows.append({"question_id": qid, "question_role": "practice"})
    return rows


def validate_rule40_60_mcq(
    xml_metasession_type: str,
    rows: list[dict[str, str]],
    metadata_by_id: dict[str, dict],
    *,
    grade: str = "",
    subject: str = "",
    permissions: PermissionContext | None = None,
) -> list[str]:
    if normalize_metasession_type(xml_metasession_type) != "regular":
        return []
    perms = permissions or PermissionContext()
    if perms.has_session_permission("mcq_free_percentage"):
        return []
    if is_rule40_exempt(grade, subject):
        return []

    live_total = 0
    live_mcq = 0
    worksheet_total = 0
    worksheet_mcq = 0
    for row in rows:
        qid = cell_str(row.get("question_id"))
        if not qid or not is_question_id(qid):
            continue
        bucket = _rule40_bucket_for_role(row.get("question_role"))
        if bucket is None:
            continue
        q_type = question_type_from_metadata(qid, metadata_by_id)
        if not q_type:
            continue
        if bucket == "live":
            live_total += 1
            if q_type == "mcq":
                live_mcq += 1
        else:
            worksheet_total += 1
            if q_type == "mcq":
                worksheet_mcq += 1

    errors: list[str] = []
    total = live_total + worksheet_total
    mcq = live_mcq + worksheet_mcq
    if total > 0 and mcq / total > 0.6:
        pct = round(100 * mcq / total, 1)
        non_mcq = total - mcq
        non_pct = round(100 * non_mcq / total, 1)
        errors.append(
            f"MCQ share is {pct}% ({mcq}/{total}); must be less than or equal to 60% "
            f"(non-MCQ must be at least 40%; currently {non_pct}%)."
        )
    if live_total > 0 and live_mcq == live_total:
        errors.append(
            f"Live question slides have 0% non-MCQ ({live_mcq}/{live_total} MCQ); "
            "at least one non-MCQ live question is required."
        )
    if worksheet_total > 0 and worksheet_mcq == worksheet_total:
        errors.append(
            f"Worksheet questions have 0% non-MCQ ({worksheet_mcq}/{worksheet_total} MCQ); "
            "at least one non-MCQ practice question is required."
        )
    return errors


def validate_question_id_uniqueness_from_xml(
    root: ET.Element, permissions: PermissionContext | None = None
) -> list[str]:
    # MMT 5382185 (2026-12-08): allow_duplicate_question_id skips this check for the session
    if permissions is not None and permissions.has_session_permission("allow_duplicate_question_id"):
        return []
    locations: dict[str, list[str]] = {}

    def _add(qid: str, label: str) -> None:
        if qid and is_question_id(qid):
            locations.setdefault(qid, []).append(label)

    for slide in root.findall(".//slide"):
        if slide.get("slide_category") != "question":
            continue
        qid = cell_str(slide.get("question_id"))
        sn = cell_str(slide.get("slide_number")) or "?"
        _add(qid, f"live slide {sn}")
    for question in root.findall(".//worksheet/question"):
        _add(cell_str(question.get("question_id")), "worksheet")
    for question in root.findall(".//exam/question"):
        _add(cell_str(question.get("question_id")), "exam")

    errors: list[str] = []
    for qid, places in sorted(locations.items()):
        if len(places) > 1:
            errors.append(
                f"Duplicate question_id '{qid}' found at: {', '.join(places)}."
            )
    return errors


def validate_session_content_rules_from_xml(
    root: ET.Element,
    *,
    xml_metasession_type: str,
    metadata_by_id: dict[str, dict] | None = None,
    grade: str = "",
    subject: str = "",
    permissions: PermissionContext | None = None,
) -> list[str]:
    regular_sections = collect_regular_sections_from_xml(root)
    all_sections = collect_all_sections_from_xml(root)
    errors = validate_total_section_count(
        all_sections, xml_metasession_type, permissions=permissions
    )
    errors.extend(validate_question_id_uniqueness_from_xml(root, permissions))
    errors.extend(
        validate_regular_section_worksheet_counts_xml(
            regular_sections,
            root,
            permissions=permissions,
        )
    )
    errors.extend(
        validate_regular_section_live_roles_xml(
            regular_sections,
            root,
            permissions=permissions,
        )
    )
    errors.extend(validate_sections_have_instructional_from_xml(root))
    if metadata_by_id is not None:
        errors.extend(
            validate_rule40_60_mcq(
                xml_metasession_type,
                _xml_question_rows_for_rule40(root),
                metadata_by_id,
                grade=grade,
                subject=subject,
                permissions=permissions,
            )
        )
    return errors
