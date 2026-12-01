#!/usr/bin/env python3
"""
MT Session XML Validation
=========================

Validates MT ZIP archives against the "MT Session XML Validation Rules" document.

Input: {data/input}/{session_id}_mt.zip containing:
  - {session_id}.xml  (metasession + slides + sections + worksheets + ...)
  - {session_id}.pdf  (rendered session, page count must match the XML)
  - per-question subfolders with {id}.tex + {id}.pdf pairs

Strict validation, no fallbacks: any missing or invalid data fails validation.

Usage:
  python validate_mt.py <session_id> [-v]
  python validate_mt.py all [-v]

Options:
  -v, --verbose   Detailed step-by-step output. Without it, a single result line.

Rules implemented (per the rules document):
  1.  <metasession>: required attrs, metasession_type, season, section_type rules
  2.  <metasession_title>: present and non-empty
  3.  <slide> general: required attrs + slide_category/slide_role combinations
  4.  Title & TOC slides: slide_title non-empty
  5.  <section>: required attrs/children, worksheet/essay_questions placement
  5b. Section API validation: section_title, section vs metasession metadata,
      question_id membership (same rules as Metasession Markup Tool)
  6.  Section slides: video_id rule, example/interactive_example attrs + titles
  7.  <worksheet>: worksheet_id + per-question attrs
  8.  <essay_questions> (optional): essay_questions_id + all question_type="frq"
  9.  Thank-you slide: role/category + slide_title by language
  10. <exam>: optional; if present, required attrs + per-question attrs
  11. Question ID rules: uniqueness, format, single/multi-part consistency
  11b. Question ID format for worksheet/essay_questions/exam questions
  12. API validation (ALL questions — live slides + worksheet + essay_questions +
      exam): existence + language/country/grade/subject + type match
  13. ZIP checks: {id}.tex + {id}.pdf pairs (except video) + PDF page count
"""

import sys
import os
import zipfile
import argparse
import time
import re
import xml.etree.ElementTree as ET
import importlib
import tempfile
import glob
import warnings
import csv
from collections import Counter, defaultdict

try:
    from urllib3.exceptions import NotOpenSSLWarning
    warnings.filterwarnings("ignore", category=NotOpenSSLWarning)
except Exception:
    pass

warnings.filterwarnings("ignore", message=".*doesn't match a supported version.*")

import requests
from pathlib import Path

_TOOL_ROOT = Path(__file__).resolve().parent
if str(_TOOL_ROOT) not in sys.path:
    sys.path.insert(0, str(_TOOL_ROOT))

import qms_api
import section_validation
import session_content_rules
import session_permissions


# ---------------------------------------------------------------------------
# Configuration / constants
# ---------------------------------------------------------------------------

VALID_METASESSION_TYPES = [
    "foundation",
    "regular",
    "revision",
    "Foundation",
    "Full Curriculum",
    "Final Revision",
]
NORMALIZED_METASESSION_TYPES = {"foundation", "regular", "revision"}
METASESSION_TYPE_ALIASES = {
    "Foundation": "foundation",
    "foundation": "foundation",
    "Full Curriculum": "regular",
    "full curriculum": "regular",
    "regular": "regular",
    "Final Revision": "revision",
    "final revision": "revision",
    "revision": "revision",
}

PRESENTATION_ROLES = {"title", "toc", "instructional", "video", "activity", "thank_you"}
QUESTION_ROLES = {"example", "interactive_example"}

# Step 6 - example / interactive_example slide titles by language
EXAMPLE_TITLES = {
    "en": "Example",
    "ar": "مثال",
    "fr": "Exemple",
    "es": "Ejemplo",
    "de": "Beispiel",
    "it": "Esempio",
}
INTERACTIVE_EXAMPLE_TITLES = {
    "en": "Interactive Example",
    "ar": "مثال تفاعلي",
    "fr": "Exemple Interactif",
    "es": "Ejemplo Interactivo",
    "de": "Interaktives Beispiel",
    "it": "Esempio Interattivo",
}

# Step 9 - thank-you slide titles by language
THANK_YOU_TITLES = {
    "en": "Thank You!",
    "ar": "شكرًا جزيلًا!",
    "fr": "Merci!",
    "es": "¡Gracias!",
    "de": "Vielen Dank!",
    "it": "Grazie!",
}


# Step 9b - well-done slide titles by language (optional; title-only detection)
WELL_DONE_TITLES = {
    "ar": "عمل رائع!",
    "de": "Gut gemacht!",
    "en": "Well Done!",
    "es": "¡Bien hecho!",
    "fr": "Bravo !",
    "it": "Ben fatto!",
}

SUPPORTED_LANGUAGES = set(EXAMPLE_TITLES.keys())

# Subjects excluded from the subject-mismatch check (XML vs API)
EXCLUDED_SUBJECTS = {
    "Mathematics • Arts Section",
    "Mathematics • Scientific Section",
    "الرياضيات • القسم الأدبي",
    "الرياضيات • القسم العلمي",
}

API_BASE_URL = "https://qms-api.nagwa.com/v1/questions/{base_id}"

QUESTION_ID_RE = re.compile(r"^\d{12}\.\d{2}$")     # e.g. 157167659578.01
PLAIN_ID_RE = re.compile(r"^\d{12}$")               # e.g. 390154270395
ISSUE_FIELDS = [
    "session_id",
    "status",
    "stage",
    "issue_code",
    "severity",
    "category",
    "message",
    "suggested_action",
    "auto_fixable",
    "fixed",
    "source_file",
    "fix_status",
    "applied_fix",
    "not_fixable",
    "fix_failed",
    "needs_rerun_from_step",
]


# ---------------------------------------------------------------------------
# Environment / directories
# ---------------------------------------------------------------------------

def get_directories(input_dir=None, reports_dir=None):
    """Return input/reports directory paths for the standalone tool."""
    root_dir = Path(__file__).resolve().parent
    default_reports = root_dir / "data" / "temp" / "reports"
    reports = Path(reports_dir) if reports_dir else default_reports
    reports.mkdir(parents=True, exist_ok=True)
    return {
        "input": str(input_dir or (root_dir / "data" / "input")),
        "temp": str(reports),
        "output": str(reports),
    }


# ---------------------------------------------------------------------------
# PDF helpers
# ---------------------------------------------------------------------------

PDF_READER_AVAILABLE = False
USE_PYPDF = False


def check_pdf_libraries():
    """Detect an available PDF library (PyPDF2 or pypdf)."""
    global PDF_READER_AVAILABLE, USE_PYPDF
    try:
        importlib.import_module("PyPDF2")
        PDF_READER_AVAILABLE, USE_PYPDF = True, False
        return True
    except ImportError:
        try:
            importlib.import_module("pypdf")
            PDF_READER_AVAILABLE, USE_PYPDF = True, True
            return True
        except ImportError:
            PDF_READER_AVAILABLE = False
            print("❌ Error: No PDF library found. Install PyPDF2 or pypdf.")
            print("   Run: pip install PyPDF2  or  pip install pypdf")
            return False


check_pdf_libraries()


def count_pdf_pages(pdf_path):
    """Return the number of pages in a PDF, or None on failure."""
    if not PDF_READER_AVAILABLE:
        return None
    try:
        module_name = "pypdf" if USE_PYPDF else "PyPDF2"
        pdf_module = importlib.import_module(module_name)
        with open(pdf_path, "rb") as fh:
            reader = pdf_module.PdfReader(fh)
            return len(reader.pages)
    except Exception:
        return None


def find_and_count_pdf_pages(session_id, zip_ref):
    """Find {session_id}.pdf inside the archive and count its pages.

    Returns (pdf_filename, page_count, error_message).
    """
    pdf_matches = [
        f for f in zip_ref.namelist()
        if f.endswith(".pdf") and os.path.basename(f) == f"{session_id}.pdf"
    ]
    if not pdf_matches:
        return None, None, f"PDF file not found: {session_id}.pdf"
    if len(pdf_matches) > 1:
        return None, None, f"Multiple PDFs found with name {session_id}.pdf"

    pdf_name = pdf_matches[0]
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
            tmp.write(zip_ref.read(pdf_name))
            tmp_path = tmp.name
        pages = count_pdf_pages(tmp_path)
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.unlink(tmp_path)

    if pages is None:
        return os.path.basename(pdf_name), None, "Failed to read PDF pages"
    return os.path.basename(pdf_name), pages, None


# ---------------------------------------------------------------------------
# Question ID parsing / API
# ---------------------------------------------------------------------------

def parse_question_id(question_id):
    """Parse a question_id into (base_id, part_number).

    Accepts the {12-digit}.{2-digit-part} format (e.g. 157167659578.01).
    Returns (base_id, int_part) or (None, None) if the format is invalid.
    """
    if question_id and QUESTION_ID_RE.match(question_id):
        base, part = question_id.split(".")
        return base, int(part)
    return None, None


def are_question_types_compatible(xml_type, api_type):
    """Return True if the XML question_type is compatible with the API type."""
    if xml_type == api_type:
        return True
    if xml_type == "frq" and api_type in {"frq", "frq_ai", "short_answer", "essay"}:
        return True
    if xml_type == "gap" and api_type in {"gap", "gapText"}:
        return True
    return False


_API_CACHE = {}


def fetch_question_metadata_from_api(base_question_id, retries=3, backoff=1.5):
    """Fetch question metadata from the Nagwa API (cached per run).

    Returns a (status, payload) tuple:
      ("ok", dict)        - question found, payload is the metadata
      ("notfound", None)  - API returned 404, the question does not exist
      ("error", message)  - request failed after all retries (transient/network)
    """
    if base_question_id in _API_CACHE:
        return _API_CACHE[base_question_id]

    url = API_BASE_URL.replace("{question_id}", base_question_id).replace(
        "{base_id}", base_question_id
    )
    headers = {"accept": "application/json", "x-api-key": qms_api.QMS_API_KEY}

    result = ("error", "unknown error")
    for attempt in range(retries):
        try:
            response = requests.get(url, headers=headers, timeout=20)
            if response.status_code == 404:
                result = ("notfound", None)
                break
            response.raise_for_status()
            result = ("ok", response.json())
            break
        except Exception as exc:
            result = ("error", str(exc))
            if attempt < retries - 1:
                time.sleep(backoff * (attempt + 1))

    _API_CACHE[base_question_id] = result
    return result


# ---------------------------------------------------------------------------
# XML loading / parsing into a structured model
# ---------------------------------------------------------------------------

def load_root_from_zip(session_id, zip_ref):
    """Load and parse {session_id}.xml from the archive. Returns (root, error)."""
    xml_name = f"{session_id}.xml"
    matches = [f for f in zip_ref.namelist() if f.endswith(xml_name)]
    if not matches:
        return None, f"XML file not found: {xml_name}"
    try:
        root = ET.fromstring(zip_ref.read(matches[0]))
    except ET.ParseError as exc:
        return None, f"XML is not well-formed: {exc}"
    if root.tag != "metasession":
        meta = root.find(".//metasession")
        if meta is None:
            return None, "Root <metasession> element not found"
        root = meta
    return root, None


def _to_int(value):
    try:
        return int(str(value).strip())
    except (TypeError, ValueError):
        return None


def normalize_metasession_type(value):
    if value is None:
        return None
    return METASESSION_TYPE_ALIASES.get(str(value).strip(), str(value).strip().lower())


def normalize_section_type(value):
    if value is None:
        return None
    text = str(value).strip()
    lowered = text.lower()
    if lowered == "full curriculum":
        return "regular"
    if lowered == "final revision":
        return "revision"
    if lowered == "foundation":
        return "foundation"
    return lowered


def collect_slides(root):
    """Collect all <slide> elements with their owning section_id (or None)."""
    slides = []

    def add(elem, section_id):
        slides.append({
            "elem": elem,
            "section_id": section_id,
            "slide_id": elem.get("slide_id"),
            "slide_number": elem.get("slide_number"),
            "slide_number_int": _to_int(elem.get("slide_number")),
            "slide_category": elem.get("slide_category"),
            "slide_role": elem.get("slide_role"),
            "slide_title": elem.get("slide_title"),
            "video_id": elem.get("video_id"),
            "question_id": elem.get("question_id"),
            "question_type": elem.get("question_type"),
            "number_of_parts": elem.get("number_of_parts"),
            "part_number": elem.get("part_number"),
        })

    for child in list(root):
        if child.tag == "slide":
            add(child, None)
        elif child.tag == "section":
            section_id = child.get("section_id")
            for sub in child.iter("slide"):
                add(sub, section_id)
    return slides


# Container tags that hold <question> children, and their id attribute.
QUESTION_CONTAINER_ID_ATTR = {
    "worksheet": "worksheet_id",
    "essay_questions": "essay_questions_id",
    "exam": "exam_id",
}


def collect_all_questions(root, slides):
    """Collect every question across ALL tags, not just live slides.

    Sources covered:
      - live example / interactive_example <slide> questions
      - <worksheet> <question> entries
      - <essay_questions> <question> entries
      - <exam> <question> entries
      - <question> entries inside any other (future) container

    Returns a list of dicts with keys: question_id, question_type,
    number_of_parts, part_number, origin, source, section_id, slide_number_int.
    """
    questions = []

    # Live question slides (example / interactive_example)
    for s in slides:
        if s["slide_role"] in QUESTION_ROLES:
            label = s["slide_id"] or s["slide_number"] or "<unknown>"
            questions.append({
                "question_id": s["question_id"],
                "question_type": s["question_type"],
                "number_of_parts": s["number_of_parts"],
                "part_number": s["part_number"],
                "origin": "live",
                "source": f"{s['slide_role']} slide '{label}'",
                "section_id": s["section_id"],
                "slide_number_int": s["slide_number_int"],
            })

    # Build a parent map so we can resolve container + enclosing section.
    parent = {}
    for p in root.iter():
        for c in p:
            parent[c] = p

    def enclosing_section_id(elem):
        cur = parent.get(elem)
        while cur is not None:
            if cur.tag == "section":
                return cur.get("section_id")
            cur = parent.get(cur)
        return None

    # Every <question> element anywhere in the tree (worksheet/essay/exam/other).
    for q in root.iter("question"):
        p = parent.get(q)
        container = p.tag if p is not None else "?"
        id_attr = QUESTION_CONTAINER_ID_ATTR.get(container)
        cid = (p.get(id_attr) if (p is not None and id_attr) else None) or "<unknown>"
        questions.append({
            "question_id": q.get("question_id"),
            "question_type": q.get("question_type"),
            "number_of_parts": q.get("number_of_parts"),
            "part_number": q.get("part_number"),
            "origin": container,
            "source": f"{container} '{cid}'",
            "section_id": enclosing_section_id(q),
            "slide_number_int": None,
        })

    return questions


# ---------------------------------------------------------------------------
# Validation steps
# ---------------------------------------------------------------------------

def expected_season(grade_int, term, course_type):
    """Return expected season from grade, term, and API course_type (not XML metasession_type)."""
    label = str(course_type or "").strip().lower()
    term_s = str(term or "").strip()

    if 1 <= grade_int <= 10:
        if label == "foundation":
            return "1"
        if term_s == "0":
            return "1"
        if term_s == "1" and label == "full curriculum":
            return "2"
        if term_s == "1" and label == "final revision":
            return "3"
        if term_s == "2" and label == "full curriculum":
            return "4"
        if term_s == "2" and label == "final revision":
            return "5"
    if grade_int in (11, 12) and term_s == "0":
        if label == "foundation":
            return "6"
        if label == "full curriculum":
            return "7"
        if label == "final revision":
            return "8"
    return None


def course_type_from_api_data(api_data):
    """API course type label (Full Curriculum / Final Revision / Foundation)."""
    if not api_data:
        return ""
    raw = api_data.get("course_type")
    if raw is None or str(raw).strip() == "":
        raw = api_data.get("metasession_type")
    return str(raw or "").strip()


def validate_season_from_course_type(metadata, api_data):
    """Validate XML season using API course_type + XML grade/term."""
    errors = []
    if not api_data:
        errors.append(
            "metasession: cannot validate season — Metasession API data unavailable."
        )
        return errors

    course_type = course_type_from_api_data(api_data)
    if not course_type:
        errors.append(
            "metasession: cannot validate season — Metasession API did not return course_type."
        )
        return errors

    grade = metadata.get("grade")
    term = metadata.get("term")
    season = metadata.get("season")
    try:
        grade_int = int(str(grade).strip())
    except (TypeError, ValueError):
        return errors  # grade already flagged in validate_metasession

    exp = expected_season(grade_int, term, course_type)
    if exp is None:
        errors.append(
            f"metasession: cannot determine expected season for course_type "
            f"'{course_type}', grade {grade_int}, term '{term}'"
        )
    elif str(season) != exp:
        errors.append(
            f"metasession: 'season' should be '{exp}' for course_type '{course_type}' "
            f"grade {grade_int} term '{term}' (got '{season}')"
        )
    return errors


def validate_metasession(root):
    """Step 1: validate <metasession> attributes. Returns (errors, metadata).

    Season is validated separately via ``validate_season_from_course_type`` using
    Metasession API course_type (not XML metasession_type).
    """
    errors = []
    meta = {}

    metasession_id = root.get("metasession_id")
    metasession_number = root.get("metasession_number")
    language = root.get("language")
    country = root.get("country")
    grade = root.get("grade")
    subject = root.get("subject")
    metasession_type = root.get("metasession_type")
    season = root.get("season")
    term = root.get("term")

    if not language:
        errors.append("metasession: missing/empty 'language'")
    if not country:
        errors.append("metasession: missing/empty 'country'")
    if not subject:
        errors.append("metasession: missing/empty 'subject'")

    grade_int = None
    if not grade:
        errors.append("metasession: missing/empty 'grade'")
    elif not grade.isdigit() or str(int(grade)) != grade or not (1 <= int(grade) <= 12):
        errors.append(
            f"metasession: 'grade' must be an integer 1-12 without prefix/leading zero "
            f"(got '{grade}')"
        )
    else:
        grade_int = int(grade)

    normalized_type = normalize_metasession_type(metasession_type)
    if normalized_type not in NORMALIZED_METASESSION_TYPES:
        errors.append(
            f"metasession: 'metasession_type' must be one of "
            f"{sorted(NORMALIZED_METASESSION_TYPES)} or a supported legacy label "
            f"(got '{metasession_type}')"
        )

    meta = {
        "metasession_id": metasession_id,
        "metasession_number": metasession_number,
        "language": language,
        "country": country,
        "grade": grade,
        "subject": subject,
        "metasession_type": normalized_type,
        "metasession_type_raw": metasession_type,
        "season": season,
        "term": term,
    }
    return errors, meta


def validate_metasession_title(root):
    """Step 2: <metasession_title> must exist with non-empty text."""
    title = root.find("metasession_title")
    if title is None:
        return ["<metasession_title> element is missing"]
    if not (title.text and title.text.strip()):
        return ["<metasession_title> must not be empty"]
    return []


def validate_slides_general(slides):
    """Steps 3 & 4: required attrs + category/role combinations on every slide."""
    errors = []
    required = ["slide_id", "slide_number", "slide_category", "slide_role", "slide_title"]
    for s in slides:
        label = s["slide_id"] or s["slide_number"] or "<unknown>"
        for attr in required:
            value = s[attr]
            if value is None or str(value).strip() == "":
                errors.append(f"Slide '{label}': missing/empty '{attr}'")

        category = s["slide_category"]
        role = s["slide_role"]
        if category == "presentation":
            if role is not None and role not in PRESENTATION_ROLES:
                errors.append(
                    f"Slide '{label}': role '{role}' invalid for "
                    f"slide_category='presentation'"
                )
        elif category == "question":
            if role is not None and role not in QUESTION_ROLES:
                errors.append(
                    f"Slide '{label}': role '{role}' invalid for "
                    f"slide_category='question'"
                )
        elif category is not None:
            errors.append(
                f"Slide '{label}': invalid slide_category '{category}' "
                f"(expected 'presentation' or 'question')"
            )
    return errors


def validate_slide_number_sequence(root):
    """Require slide_number 1..N in document order; slide 1=title, slide 2=toc."""
    errors = []
    slides = list(root.findall(".//slide"))
    n = len(slides)
    for expected, slide in enumerate(slides, 1):
        actual = slide.get("slide_number")
        expected_s = str(expected)
        if actual != expected_s:
            label = slide.get("slide_id") or actual or "<unknown>"
            errors.append(
                f"slide_number sequence invalid: expected 1..{n} in document order "
                f"(first mismatch: slide '{label}' should be '{expected_s}', "
                f"got '{actual}')"
            )
            break
    if n >= 1:
        role1 = (slides[0].get("slide_role") or "").strip()
        if role1 != "title":
            errors.append(f"Slide 1 must have slide_role 'title' (got '{role1}')")
    if n >= 2:
        role2 = (slides[1].get("slide_role") or "").strip()
        if role2 != "toc":
            errors.append(f"Slide 2 must have slide_role 'toc' (got '{role2}')")
    return errors


def validate_slide_groups(root):
    """Validate <slide_group> wrappers without removing child slides from normal checks."""
    errors = []
    seen_group_ids = {}
    for group in root.iter("slide_group"):
        group_id = group.get("slide_group_id")
        label = group_id or "<unknown>"
        if not group_id:
            errors.append("slide_group: missing/empty 'slide_group_id'")
        elif not PLAIN_ID_RE.fullmatch(group_id):
            errors.append(f"slide_group '{label}': slide_group_id must be a 12-digit ID")
        else:
            seen_group_ids[group_id] = seen_group_ids.get(group_id, 0) + 1

        pages = group.get("pages")
        if pages not in {"single", "multiple"}:
            errors.append(
                f"slide_group '{label}': pages must be 'single' or 'multiple' "
                f"(got '{pages}')"
            )

        children = list(group)
        if not children:
            errors.append(f"slide_group '{label}': must contain at least one child slide")
        for child in children:
            if child.tag == "slide_group":
                errors.append(f"slide_group '{label}': nested slide_group is not allowed")
            elif child.tag != "slide":
                errors.append(
                    f"slide_group '{label}': child <{child.tag}> is invalid; expected <slide>"
                )

    for group_id, count in seen_group_ids.items():
        if count > 1:
            errors.append(f"Duplicate slide_group_id '{group_id}' used {count} times")
    return errors


def validate_sections(root, metasession_type, permissions=None):
    """Step 5: <section> required attrs/children + section_type + child placement."""
    errors = []
    sections = root.findall("section")
    normalized_type = normalize_metasession_type(metasession_type)

    for section in sections:
        section_id = section.get("section_id")
        label = section_id or "<unknown>"

        if not section_id:
            errors.append("Section: missing/empty 'section_id'")

        section_type = section.get("section_type")
        if not section_type:
            errors.append(f"Section '{label}': missing/empty 'section_type'")
        else:
            section_type_normalized = normalize_section_type(section_type)
            if normalized_type == "foundation" and section_type_normalized != "foundation":
                errors.append(
                    f"Section '{label}': section_type must be 'foundation' for a "
                    f"foundation metasession (got '{section_type}')"
                )
            elif normalized_type == "regular" and section_type_normalized not in {"regular", "revision"}:
                errors.append(
                    f"Section '{label}': section_type must be 'regular' or 'revision' "
                    f"for a regular metasession (got '{section_type}')"
                )
            elif normalized_type == "revision" and section_type_normalized != "revision":
                errors.append(
                    f"Section '{label}': section_type must be 'revision' for a "
                    f"revision metasession (got '{section_type}')"
                )

        title = section.find("section_title")
        if title is None or not (title.text and title.text.strip()):
            errors.append(f"Section '{label}': missing/empty <section_title>")

        if section.find("worksheet") is None:
            stype_for_ws = normalize_section_type(section_type) if section_type else None
            if stype_for_ws not in {"revision", "foundation"}:
                skip_ws = (
                    permissions is not None
                    and permissions.has_section_permission(
                        section_id, "questionless_section"
                    )
                )
                if not skip_ws:
                    errors.append(f"Section '{label}': missing <worksheet>")

    # <worksheet> and <essay_questions> must be direct children of <section> only
    for tag in ("worksheet", "essay_questions"):
        for elem in root.iter(tag):
            parent = _find_parent(root, elem)
            if parent is None or parent.tag != "section":
                errors.append(
                    f"<{tag}> must be a direct child of <section> only "
                    f"(found under <{parent.tag if parent is not None else '?'}>)"
                )
    return errors


def _find_parent(root, target):
    """Return the parent element of target within root (or None)."""
    for parent in root.iter():
        for child in list(parent):
            if child is target:
                return parent
    return None


def validate_section_slides(slides, language):
    """Step 6: video / example / interactive_example slide rules."""
    errors = []
    for s in slides:
        if s["section_id"] is None:
            continue  # only slides inside sections

        role = s["slide_role"]
        label = s["slide_id"] or s["slide_number"] or "<unknown>"

        if role == "video":
            if not s["video_id"]:
                errors.append(f"Video slide '{label}': missing 'video_id'")
            elif s["video_id"] != s["slide_id"]:
                errors.append(
                    f"Video slide '{label}': video_id '{s['video_id']}' must equal "
                    f"slide_id '{s['slide_id']}'"
                )

        elif role in QUESTION_ROLES:
            for attr in ("question_id", "question_type", "number_of_parts", "part_number"):
                if s[attr] is None or str(s[attr]).strip() == "":
                    errors.append(
                        f"{role} slide '{label}': missing/empty '{attr}'"
                    )

            if s["question_id"] and s["slide_id"] and s["question_id"] != s["slide_id"]:
                errors.append(
                    f"{role} slide '{label}': slide_id must equal question_id "
                    f"(question_id='{s['question_id']}')"
                )

            if language in SUPPORTED_LANGUAGES:
                expected = (EXAMPLE_TITLES if role == "example"
                            else INTERACTIVE_EXAMPLE_TITLES)[language]
                if s["slide_title"] != expected:
                    errors.append(
                        f"{role} slide '{label}': slide_title should be '{expected}' "
                        f"for language '{language}' (got '{s['slide_title']}')"
                    )
    return errors


def _validate_question_attrs(question, context):
    """Shared per-<question> attribute check (worksheet / essay / exam)."""
    errors = []
    qid = question.get("question_id") or "<unknown>"
    for attr in ("question_id", "question_type", "number_of_parts", "part_number"):
        value = question.get(attr)
        if value is None or str(value).strip() == "":
            errors.append(f"{context}: question '{qid}' missing/empty '{attr}'")
    return errors


def validate_worksheets(root):
    """Step 7: <worksheet> worksheet_id + per-question attrs."""
    errors = []
    for worksheet in root.iter("worksheet"):
        ws_id = worksheet.get("worksheet_id")
        label = ws_id or "<unknown>"
        if not ws_id:
            errors.append("Worksheet: missing/empty 'worksheet_id'")
        for question in worksheet.findall("question"):
            errors.extend(_validate_question_attrs(question, f"Worksheet '{label}'"))
    return errors


def validate_essay_questions(root):
    """Step 8: <essay_questions> essay_questions_id + all question_type='frq'."""
    errors = []
    for essay in root.iter("essay_questions"):
        eq_id = essay.get("essay_questions_id")
        label = eq_id or "<unknown>"
        if not eq_id:
            errors.append("Essay questions: missing/empty 'essay_questions_id'")
        for question in essay.findall("question"):
            errors.extend(_validate_question_attrs(question, f"Essay questions '{label}'"))
            qtype = question.get("question_type")
            qid = question.get("question_id") or "<unknown>"
            if qtype is not None and qtype != "frq":
                errors.append(
                    f"Essay questions '{label}': question '{qid}' must have "
                    f"question_type='frq' (got '{qtype}')"
                )
    return errors


def validate_thank_you(slides, language):
    """Step 9: thank-you slide role/category + slide_title by language."""
    errors = []
    thank_you_slides = [s for s in slides if s["slide_role"] == "thank_you"]
    if not thank_you_slides:
        return ["Thank-you slide is missing"]
    for s in thank_you_slides:
        label = s["slide_id"] or s["slide_number"] or "<unknown>"
        if s["slide_category"] != "presentation":
            errors.append(
                f"Thank-you slide '{label}': slide_category must be 'presentation' "
                f"(got '{s['slide_category']}')"
            )
        if language in THANK_YOU_TITLES:
            expected = THANK_YOU_TITLES[language]
            if s["slide_title"] != expected:
                errors.append(
                    f"Thank-you slide '{label}': slide_title should be '{expected}' "
                    f"for language '{language}' (got '{s['slide_title']}')"
                )
    return errors


_TASHKEEL_RE = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]")
_WELL_DONE_TITLE_NORMALIZED = frozenset()


def _normalize_well_done_title_for_match(title):
    """Normalize multilingual well-done titles for loose detection."""
    text = _TASHKEEL_RE.sub("", (title or "").strip()).casefold().strip()
    text = text.replace("¡", "")
    text = text.strip("!؟?。．. ")
    text = re.sub(r"\s+", " ", text)
    return text


def _well_done_normalized_set():
    global _WELL_DONE_TITLE_NORMALIZED
    if not _WELL_DONE_TITLE_NORMALIZED:
        _WELL_DONE_TITLE_NORMALIZED = frozenset(
            _normalize_well_done_title_for_match(t) for t in WELL_DONE_TITLES.values()
        )
    return _WELL_DONE_TITLE_NORMALIZED


def is_well_done_title(title):
    """True when *title* matches any supported well-done slide wording."""
    return _normalize_well_done_title_for_match(title) in _well_done_normalized_set()


def validate_well_done(slides, language):
    """Step 9b: optional well-done slides detected by title; require language title when present."""
    errors = []
    well_done_slides = [s for s in slides if is_well_done_title(s.get("slide_title", ""))]
    if not well_done_slides:
        return errors
    if language not in WELL_DONE_TITLES:
        return errors
    expected = WELL_DONE_TITLES[language]
    for s in well_done_slides:
        label = s["slide_id"] or s["slide_number"] or "<unknown>"
        if s["slide_title"] != expected:
            errors.append(
                f"Well-done slide '{label}': slide_title should be '{expected}' "
                f"for language '{language}' (got '{s['slide_title']}')"
            )
    return errors


def validate_exam(root, metasession_type):
    """Step 10: <exam> optional; if present, required attrs + per-question attrs."""
    errors = []
    exams = root.findall("exam")

    for exam in exams:
        label = exam.get("exam_id") or "<unknown>"
        if not exam.get("exam_id"):
            errors.append("Exam: missing/empty 'exam_id'")
        elif not PLAIN_ID_RE.fullmatch(exam.get("exam_id")):
            errors.append(f"Exam '{label}': exam_id must be a 12-digit ID")

        # exam_title may be an attribute or a child element
        title_attr = exam.get("exam_title")
        title_child = exam.find("exam_title")
        title_ok = bool(title_attr and title_attr.strip()) or (
            title_child is not None and title_child.text and title_child.text.strip()
        )
        if not title_ok:
            errors.append(f"Exam '{label}': missing/empty 'exam_title'")

        if not (exam.get("duration") and exam.get("duration").strip()):
            errors.append(f"Exam '{label}': missing/empty 'duration'")

        for question in exam.findall("question"):
            errors.extend(_validate_question_attrs(question, f"Exam '{label}'"))
    return errors


def validate_question_ids(slides):
    """Step 11: uniqueness, format, single/multi-part consistency."""
    errors = []

    # Uniqueness of slide_id across all slides
    seen = {}
    for s in slides:
        sid = s["slide_id"]
        if sid:
            seen.setdefault(sid, 0)
            seen[sid] += 1
    for sid, count in seen.items():
        if count > 1:
            errors.append(f"Duplicate slide_id '{sid}' used {count} times")

    question_slides = [s for s in slides if s["slide_role"] in QUESTION_ROLES]

    # Format + single/multi-part attribute consistency
    base_groups = {}
    for s in question_slides:
        qid = s["question_id"]
        label = s["slide_id"] or s["slide_number"] or "<unknown>"
        base, part = parse_question_id(qid)
        if base is None:
            errors.append(
                f"Question slide '{label}': question_id '{qid}' has invalid format "
                f"(expected 12-digit base + .NN part)"
            )
            continue

        n_parts = _to_int(s["number_of_parts"])
        part_attr = _to_int(s["part_number"])

        if n_parts is None:
            errors.append(f"Question '{qid}': 'number_of_parts' must be numeric")
        if part_attr is None:
            errors.append(f"Question '{qid}': 'part_number' must be numeric")

        if part_attr is not None and part_attr != part:
            errors.append(
                f"Question '{qid}': id part '{part:02d}' does not match "
                f"part_number '{part_attr}'"
            )

        if n_parts == 1 and part_attr not in (None, 1):
            errors.append(
                f"Question '{qid}': single-part question must have part_number='1'"
            )

        base_groups.setdefault(base, []).append({
            "question_id": qid,
            "part": part,
            "n_parts": n_parts,
            "slide_number": s["slide_number_int"],
            "section_id": s["section_id"],
        })

    # Multi-part group checks
    for base, parts in base_groups.items():
        declared = {p["n_parts"] for p in parts if p["n_parts"] is not None}
        max_declared = max(declared) if declared else 1

        if max_declared <= 1 and len(parts) <= 1:
            continue  # single-part question, nothing more to check

        parts_sorted = sorted(parts, key=lambda p: p["part"])
        present_parts = [p["part"] for p in parts_sorted]

        if len(declared) > 1:
            errors.append(
                f"Multi-part question {base}: inconsistent number_of_parts "
                f"across parts {sorted(declared)}"
            )

        # Parts numbered consecutively 1..n and count matches number_of_parts
        expected_parts = list(range(1, max_declared + 1))
        if present_parts != expected_parts:
            errors.append(
                f"Multi-part question {base}: parts present {present_parts} do not "
                f"form a consecutive sequence {expected_parts} matching number_of_parts"
            )

        # Consecutive slide numbers
        slide_numbers = [p["slide_number"] for p in parts_sorted]
        if all(n is not None for n in slide_numbers):
            for i in range(1, len(slide_numbers)):
                if slide_numbers[i] != slide_numbers[i - 1] + 1:
                    errors.append(
                        f"Multi-part question {base}: parts not in consecutive slides "
                        f"(slide {slide_numbers[i-1]} then {slide_numbers[i]})"
                    )
                    break

        # All parts in the same section
        section_ids = {p["section_id"] for p in parts_sorted}
        if len(section_ids) > 1:
            errors.append(
                f"Multi-part question {base}: parts span multiple sections {section_ids}"
            )

    return errors


def validate_nonlive_question_formats(questions):
    """Step 11b: question_id format + part consistency for non-live questions
    (worksheet / essay_questions / exam / other). Live slides are covered by
    Step 11."""
    errors = []
    for entry in questions:
        if entry["origin"] == "live":
            continue
        qid = entry["question_id"]
        src = entry["source"]
        if not qid:
            continue  # missing attribute already reported in Steps 7/8/10
        base, part = parse_question_id(qid)
        if base is None:
            errors.append(
                f"{src}: question_id '{qid}' has invalid format "
                f"(expected 12-digit base + .NN part)"
            )
            continue
        n_parts = _to_int(entry["number_of_parts"])
        part_attr = _to_int(entry["part_number"])
        if part_attr is not None and part_attr != part:
            errors.append(
                f"{src}: question '{qid}' id part '{part:02d}' does not match "
                f"part_number '{part_attr}'"
            )
        if n_parts == 1 and part_attr not in (None, 1):
            errors.append(
                f"{src}: question '{qid}' single-part must have part_number='1'"
            )
    return errors


def validate_questions_with_api(questions, metadata):
    """Step 12: validate EVERY question (live slides, worksheet, essay_questions,
    exam, and any other container) against the API.

    Checks per base question id:
      - existence (404 -> error)
      - language / country / grade / subject vs the metasession metadata
      - question_type compatibility per part for every occurrence
      - number_of_parts attribute vs API for live / worksheet / exam
      - multi-part completeness for live / worksheet / exam (essay_questions excluded)
    """
    errors = []
    complete_origins = {"live", "worksheet", "exam"}

    # Map base_id -> list of (entry, part)
    base_to_entries = {}
    for entry in questions:
        base, part = parse_question_id(entry["question_id"])
        if base is None:
            continue  # format already reported in the question-id steps
        base_to_entries.setdefault(base, []).append((entry, part))

    for base, entries in base_to_entries.items():
        status, payload = fetch_question_metadata_from_api(base)
        if status == "notfound":
            sources = sorted({e["source"] for e, _ in entries})
            errors.append(
                f"Question {base}: does not exist (API returned 404) "
                f"[{'; '.join(sources)}]"
            )
            continue
        if status != "ok":
            errors.append(f"Question {base}: API request failed ({payload})")
            continue
        api_data = payload

        # Metadata checks (language, country, grade, subject) - once per base
        for field in ("language", "country", "grade", "subject"):
            xml_value = metadata.get(field)
            api_value = api_data.get(field)
            if xml_value != api_value:
                if field == "subject" and (
                    xml_value in EXCLUDED_SUBJECTS or api_value in EXCLUDED_SUBJECTS
                ):
                    continue
                sources = sorted({e["source"] for e, _ in entries})
                errors.append(
                    f"Question {base}: {field} mismatch - XML '{xml_value}', "
                    f"API '{api_value}' [{'; '.join(sources)}]"
                )

        api_types = api_data.get("type") or []
        api_n_parts = api_data.get("number_of_parts")

        # Type match + number_of_parts attr per occurrence
        for entry, part in entries:
            qid = entry["question_id"]
            qtype = entry["question_type"]
            src = entry["source"]
            origin = entry.get("origin")
            if not (1 <= part <= len(api_types)):
                errors.append(
                    f"Question {qid} ({src}): part {part} requested but API has "
                    f"{len(api_types)} part(s)"
                )
                continue
            api_type = api_types[part - 1]
            if not are_question_types_compatible(qtype, api_type):
                errors.append(
                    f"Question {qid} ({src}): type mismatch - XML '{qtype}', "
                    f"API '{api_type}'"
                )
            if origin in complete_origins and isinstance(api_n_parts, int):
                xml_n = _to_int(entry.get("number_of_parts"))
                if xml_n is not None and xml_n != api_n_parts:
                    errors.append(
                        f"Question {qid} ({src}): number_of_parts mismatch - "
                        f"XML '{xml_n}', API '{api_n_parts}'"
                    )

        # Multi-part completeness for live / worksheet / exam
        if isinstance(api_n_parts, int) and api_n_parts > 1:
            for origin in sorted(complete_origins):
                origin_parts = {
                    part for entry, part in entries if entry.get("origin") == origin
                }
                if not origin_parts:
                    continue
                missing = sorted(set(range(1, api_n_parts + 1)) - origin_parts)
                if missing:
                    missing_ids = ", ".join(f"{base}.{m:02d}" for m in missing)
                    errors.append(
                        f"Multi-part question {base}: missing parts vs API: "
                        f"{missing_ids} [{origin}]"
                    )

    return errors


def validate_zip_pairs(zip_ref, slides):
    """Step 13 (pairs): each subfolder must have {id}.tex + {id}.pdf (except video)."""
    errors = []
    names = set(zip_ref.namelist())
    video_ids = {s["video_id"] for s in slides if s["slide_role"] == "video" and s["video_id"]}

    # Group entries by their top-level subfolder
    folders = set()
    for name in names:
        if "/" in name:
            folder = name.split("/", 1)[0]
            if folder:
                folders.add(folder)

    for folder in sorted(folders):
        if folder in video_ids:
            continue
        tex = f"{folder}/{folder}.tex"
        pdf = f"{folder}/{folder}.pdf"
        has_tex = tex in names
        has_pdf = pdf in names
        # Only enforce pairing for folders that look like content folders
        if has_tex and not has_pdf:
            errors.append(f"Subfolder '{folder}': has {folder}.tex but missing {folder}.pdf")
        elif has_pdf and not has_tex:
            errors.append(f"Subfolder '{folder}': has {folder}.pdf but missing {folder}.tex")
    return errors


def validate_video_mp4(zip_ref, slides):
    """Step 13 (video): each video slide folder must contain a non-empty .mp4 file."""
    errors = []
    infos = {info.filename: info for info in zip_ref.infolist()}
    for s in slides:
        if s["slide_role"] != "video":
            continue
        label = s["slide_id"] or s["slide_number"] or "<unknown>"
        folder = s["video_id"]
        if not folder:
            continue  # missing video_id is already reported by Step 6
        mp4_files = [
            name
            for name, info in infos.items()
            if name.lower().endswith(".mp4")
            and not info.is_dir()
            and name.split("/", 1)[0] == folder
        ]
        if not mp4_files:
            errors.append(
                f"Video slide '{label}': folder '{folder}' has no .mp4 file"
            )
            continue
        if not any(infos[name].file_size > 0 for name in mp4_files):
            empty = ", ".join(sorted(mp4_files))
            errors.append(
                f"Video slide '{label}': .mp4 file is empty (0 KB): {empty}"
            )
    return errors


def compute_expected_pages(slides):
    """Step 13 (pages): title + toc + instructional + video + thank_you."""
    breakdown = {
        "title": 0, "toc": 0, "instructional": 0, "video": 0,
        "thank_you": 0, "example": 0, "interactive_example": 0,
    }
    for s in slides:
        role = s["slide_role"]
        if role in breakdown:
            breakdown[role] += 1
    expected = (
        breakdown["title"] + breakdown["toc"]
        + breakdown["instructional"] + breakdown["video"]
        + breakdown["thank_you"]
    )
    return expected, breakdown


def load_permissions_or_exit():
    """Load skipping_validations permissions, hard-failing like the 4Cs tools."""
    by_meta, errors = session_permissions.load_skipping_validations_by_metasession()
    if errors:
        print("❌ Could not load skipping_validations permissions:", flush=True)
        for error in errors:
            print(f"   • {error}", flush=True)
        raise SystemExit(1)
    return by_meta


def fetch_content_rule_metadata(root):
    """Fetch QMS metadata needed by rule 40, reusing the validator API cache."""
    metadata_by_id = {}
    seen = set()
    for elem in list(root.findall(".//slide")) + list(root.findall(".//question")):
        qid = elem.get("question_id")
        base_id, _part = session_content_rules.split_question_id_for_api(qid)
        if not base_id or not base_id.isdigit() or len(base_id) != 12 or base_id in seen:
            continue
        seen.add(base_id)
        status, payload = fetch_question_metadata_from_api(base_id)
        if status == "ok" and isinstance(payload, dict):
            metadata_by_id[base_id] = payload
    return metadata_by_id


# ---------------------------------------------------------------------------
# Validation engine
# ---------------------------------------------------------------------------

def run_validation(
    session_id,
    zip_path,
    use_api=True,
    permissions=None,
    permissions_by_meta=None,
):
    """Run all validation steps. Returns a structured result dict."""
    result = {
        "session_id": session_id,
        "source_file": str(zip_path),
        "status": "unknown",
        "errors": [],
        "expected_pages": None,
        "actual_pages": None,
        "difference": None,
        "pdf_filename": None,
        "slide_breakdown": None,
        "metadata": {},
        "permission_info": [],
        "steps": [],  # list of (step_name, [errors])
    }

    def add_step(name, errs):
        result["steps"].append((name, errs))
        result["errors"].extend(errs)

    if not os.path.exists(zip_path):
        result["status"] = "invalid"
        result["errors"].append("ZIP file not found")
        return result

    try:
        zip_ref = zipfile.ZipFile(zip_path, "r")
    except zipfile.BadZipFile:
        result["status"] = "invalid"
        result["errors"].append("Invalid ZIP file")
        return result
    except Exception as exc:
        result["status"] = "invalid"
        result["errors"].append(f"Error reading ZIP: {exc}")
        return result

    with zip_ref:
        root, err = load_root_from_zip(session_id, zip_ref)
        if root is None:
            result["status"] = "invalid"
            result["errors"].append(err)
            return result

        slides = collect_slides(root)
        all_questions = collect_all_questions(root, slides)

        meta_errors, metadata = validate_metasession(root)
        result["metadata"] = metadata
        language = metadata.get("language")
        metasession_type = metadata.get("metasession_type")
        metasession_id = metadata.get("metasession_id") or root.get("metasession_id") or session_id
        permission_ctx = permissions
        if permission_ctx is None:
            permission_ctx = session_permissions.permissions_for_metasession(
                permissions_by_meta,
                metasession_id,
            )
        result["permission_info"] = permission_ctx.info_lines()
        if use_api:
            metasession_api_data = qms_api.fetch_metasession_data(metasession_id)
            meta_errors.extend(
                validate_season_from_course_type(metadata, metasession_api_data)
            )
        add_step("Step 1 - <metasession>", meta_errors)

        add_step("Step 2 - <metasession_title>", validate_metasession_title(root))
        add_step("Step 3a - <slide_group>", validate_slide_groups(root))
        add_step("Step 3/4 - slides (general/title/toc)", validate_slides_general(slides))
        add_step("Step 3b - slide_number sequence", validate_slide_number_sequence(root))
        add_step(
            "Step 5 - <section>",
            validate_sections(root, metasession_type, permissions=permission_ctx),
        )

        if use_api:
            section_api_errors, _ = section_validation.validate_sections_from_xml(
                root,
                slides,
                metasession_id=metasession_id,
                xml_label=f"{session_id}.xml",
                write_reports=True,
            )
            add_step("Step 5b - section API validation", section_api_errors)
        else:
            result["steps"].append(
                ("Step 5b - section API validation", ["(skipped)"])
            )

        content_rule_metadata = fetch_content_rule_metadata(root) if use_api else None
        add_step(
            "Step 5c - session content rules",
            session_content_rules.validate_session_content_rules_from_xml(
                root,
                xml_metasession_type=metasession_type,
                metadata_by_id=content_rule_metadata,
                grade=metadata.get("grade") or "",
                subject=metadata.get("subject") or "",
                permissions=permission_ctx,
            ),
        )

        add_step("Step 6 - section slides", validate_section_slides(slides, language))
        add_step("Step 7 - <worksheet>", validate_worksheets(root))
        add_step("Step 8 - <essay_questions>", validate_essay_questions(root))
        add_step("Step 9 - thank-you slide", validate_thank_you(slides, language))
        add_step("Step 9b - well-done slide", validate_well_done(slides, language))
        add_step("Step 10 - <exam>", validate_exam(root, metasession_type))
        add_step("Step 11 - question IDs", validate_question_ids(slides))
        add_step("Step 11b - worksheet/essay/exam question IDs",
                 validate_nonlive_question_formats(all_questions))

        if use_api:
            add_step("Step 12 - API validation (all questions)",
                     validate_questions_with_api(all_questions, metadata))
        else:
            result["steps"].append(
                ("Step 12 - API validation (all questions)", ["(skipped)"]))

        add_step("Step 13 - tex/pdf pairs", validate_zip_pairs(zip_ref, slides))
        add_step("Step 13 - video mp4 files", validate_video_mp4(zip_ref, slides))

        # Step 13 - PDF page count
        expected_pages, breakdown = compute_expected_pages(slides)
        result["expected_pages"] = expected_pages
        result["slide_breakdown"] = breakdown

        pdf_filename, actual_pages, pdf_err = find_and_count_pdf_pages(session_id, zip_ref)
        result["pdf_filename"] = pdf_filename
        page_errors = []
        if pdf_err:
            page_errors.append(pdf_err)
        elif actual_pages is not None:
            result["actual_pages"] = actual_pages
            result["difference"] = actual_pages - expected_pages
            if actual_pages != expected_pages:
                page_errors.append(
                    f"PDF page count mismatch (expected {expected_pages}, "
                    f"got {actual_pages})"
                )
        add_step("Step 13 - PDF page count", page_errors)

    result["status"] = "valid" if not result["errors"] else "invalid"
    return result


# ---------------------------------------------------------------------------
# Output modes
# ---------------------------------------------------------------------------

def print_compact(result, start_time=None):
    """Single-line result output."""
    timing = ""
    if start_time is not None:
        timing = f" | {time.time() - start_time:.2f}s"

    session_id = result["session_id"]
    if result["status"] == "valid":
        print(f"✅ {session_id}: VALID{timing}")
    else:
        primary = result["errors"][0] if result["errors"] else "validation failed"
        extra = f" (+{len(result['errors']) - 1} more)" if len(result["errors"]) > 1 else ""
        print(f"❌ {session_id}: INVALID - {primary}{extra}{timing}")


def print_verbose(result):
    """Detailed step-by-step output."""
    session_id = result["session_id"]
    print(f"🔍 Validating session: {session_id}")
    print("=" * 70)

    meta = result.get("metadata") or {}
    if meta:
        print(f"   • MT / Metasession ID: {meta.get('metasession_id') or session_id} "
              f"(number {meta.get('metasession_number') or '-'})")
        print(f"   • Type: {meta.get('metasession_type')} | Language: {meta.get('language')} "
              f"| Country: {meta.get('country')} | Grade: {meta.get('grade')} "
              f"| Season: {meta.get('season')}")
        print(f"   • Subject: {meta.get('subject')}")
    for info in result.get("permission_info") or []:
        print(f"   • {info}")

    breakdown = result.get("slide_breakdown")
    if breakdown:
        print(f"   • Slides: title={breakdown['title']}, toc={breakdown['toc']}, "
              f"instructional={breakdown['instructional']}, video={breakdown['video']}, "
              f"thank_you={breakdown['thank_you']}, example={breakdown['example']}, "
              f"interactive_example={breakdown['interactive_example']}")
    print(f"   • Expected PDF pages: {result.get('expected_pages')} | "
          f"Actual: {result.get('actual_pages')}")
    print("-" * 70)

    for name, errs in result["steps"]:
        real_errs = [e for e in errs if e != "(skipped)"]
        if errs == ["(skipped)"]:
            print(f"⏭️  {name}: skipped")
        elif not real_errs:
            print(f"✅ {name}")
        else:
            print(f"❌ {name}:")
            for e in real_errs:
                print(f"     • {e}")

    print("=" * 70)
    if result["status"] == "valid":
        print("✅ VALIDATION PASSED")
    else:
        print(f"❌ VALIDATION FAILED ({len(result['errors'])} error(s))")


# ---------------------------------------------------------------------------
# Reporting (for 'all' mode)
# ---------------------------------------------------------------------------

def print_mt_report(result, position=None):
    """Print a simplified per-MT report with its validation items (reasons)."""
    meta = result.get("metadata") or {}
    mt_id = meta.get("metasession_id") or result["session_id"]
    info = (f"{meta.get('metasession_type') or '-'}, grade {meta.get('grade') or '-'}, "
            f"pages {result.get('expected_pages')}/{result.get('actual_pages')}")
    prefix = f"[{position}] " if position else ""

    if result["status"] == "valid":
        print(f"{prefix}✅ MT {mt_id}: VALID  ({info})", flush=True)
        for permission_line in result.get("permission_info") or []:
            print(f"     • {permission_line}", flush=True)
        return

    print(f"{prefix}❌ MT {mt_id}: INVALID  ({info})  -  {len(result['errors'])} issue(s)",
          flush=True)
    for permission_line in result.get("permission_info") or []:
        print(f"     • {permission_line}", flush=True)
    for name, errs in result.get("steps", []):
        real_errs = [e for e in errs if e != "(skipped)"]
        for e in real_errs:
            print(f"     • {e}", flush=True)


def classify_issue(message):
    text = (message or "").lower()
    if (
        "regular session must have between" in text
        or "regular section must have a worksheet" in text
        or "worksheet has" in text
        or "missing at least one example" in text
        or "missing at least two example" in text
        or "missing at least one interactive_example" in text
        or "missing at least two interactive_example" in text
        or "missing at least" in text and "example question slide" in text
        or "mcq share" in text
    ):
        return "session_content"
    if "slide_group" in text:
        return "slide_group"
    if "pdf page count" in text or "pdf file not found" in text or "failed to read pdf" in text:
        return "pdf_page_count"
    if "video slide" in text and ".mp4" in text:
        return "video_asset"
    if "subfolder" in text or "missing " in text and (".tex" in text or ".pdf" in text):
        return "tex_pdf_pair"
    if "section_id=" in text or "section api" in text or "section.question_ids" in text:
        return "section_api"
    if "api request failed" in text:
        return "qms_api"
    if "does not exist (api returned 404)" in text or "type mismatch" in text:
        return "question_metadata"
    if "season" in text or "thank-you" in text or "well-done" in text or "section_title" in text:
        return "season_title_metadata"
    if "html" in text:
        return "html_generation"
    if "metasession" in text or "xml" in text or "slide" in text or "worksheet" in text or "exam" in text:
        return "xml_schema"
    return "xml_schema"


def issue_code_for(message):
    category = classify_issue(message)
    words = re.findall(r"[a-zA-Z0-9]+", message or "")
    suffix = "_".join(words[:6]).lower() or "issue"
    return f"{category}.{suffix}"[:96]


def is_auto_fixable_issue(message):
    text = message or ""
    patterns = [
        r"metasession: 'season' should be",
        r"Thank-you slide '.+': slide_title should be",
        r"Well-done slide '.+': slide_title should be",
        r"\[section_id=\d{12}\] section_title from XML",
        r"(example|interactive_example) slide '.+': slide_id must equal question_id",
        r"Question [\d]+\.[\d]+ \(.+?\): type mismatch",
    ]
    return any(re.search(pattern, text) for pattern in patterns)


def suggested_action_for(message, category):
    if is_auto_fixable_issue(message):
        return "Run or review Step 4b --invalid-handle; re-validate after applied fix."
    if category == "slide_group":
        return "Inspect package migration; verify XML group, slide folders, and TeX references."
    if category == "sheet_mapping":
        return "Check Google Sheets auth/quota and rerun migration after resolving mapping write."
    if category == "video_asset":
        return "Add a non-empty .mp4 to the video slide folder in the MT package, then rebuild."
    if category == "tex_pdf_pair":
        return "Inspect MT package folder contents; rebuild after fixing missing TeX/PDF pair."
    if category == "pdf_page_count":
        return "Compare XML counted presentation slides with rendered PDF pages; rebuild after correction."
    if category in {"qms_api", "section_api", "question_metadata"}:
        return "Check API availability and source metadata; rerun validation if the API issue was transient."
    if category == "session_content":
        return "Review section structure/questions or add an approved skipping_validations permission tag."
    if category == "season_title_metadata":
        return "Review source metadata/title mismatch; Step 4b may fix known safe cases."
    return "Manual review required; fix source package or XML, then rerun validation."


def issue_rows_for_results(results):
    rows = []
    for result in results:
        session_id = result.get("session_id", "")
        source_file = result.get("source_file") or f"{session_id}_mt.zip"
        for stage, errs in result.get("steps", []):
            for message in errs:
                if not message or message == "(skipped)":
                    continue
                category = classify_issue(message)
                auto_fixable = is_auto_fixable_issue(message)
                rows.append({
                    "session_id": session_id,
                    "status": result.get("status", ""),
                    "stage": stage,
                    "issue_code": issue_code_for(message),
                    "severity": "error",
                    "category": category,
                    "message": message,
                    "suggested_action": suggested_action_for(message, category),
                    "auto_fixable": "yes" if auto_fixable else "no",
                    "fixed": "no",
                    "source_file": source_file,
                    "fix_status": "",
                    "applied_fix": "",
                    "not_fixable": "",
                    "fix_failed": "",
                    "needs_rerun_from_step": "",
                })
    return rows


def write_filterable_reports(results, reports_path):
    reports_path = Path(reports_path)
    reports_path.mkdir(parents=True, exist_ok=True)
    issue_rows = issue_rows_for_results(results)

    issues_path = reports_path / "issues.csv"
    with issues_path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=ISSUE_FIELDS)
        writer.writeheader()
        writer.writerows(issue_rows)

    by_session: dict[str, Counter] = defaultdict(Counter)
    for row in issue_rows:
        by_session[row["session_id"]][row["category"]] += 1
    categories = sorted({row["category"] for row in issue_rows})
    summary_fields = [
        "session_id",
        "status",
        "type",
        "grade",
        "pages",
        "total_issues",
        "auto_fixable_issues",
        "manual_blockers",
        *categories,
    ]
    sessions_path = reports_path / "sessions.csv"
    result_by_id = {result.get("session_id", ""): result for result in results}
    with sessions_path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=summary_fields)
        writer.writeheader()
        for session_id in sorted(result_by_id):
            result = result_by_id[session_id]
            meta = result.get("metadata") or {}
            session_rows = [row for row in issue_rows if row["session_id"] == session_id]
            counts = by_session.get(session_id, Counter())
            writer.writerow({
                "session_id": session_id,
                "status": result.get("status", ""),
                "type": meta.get("metasession_type") or "",
                "grade": meta.get("grade") or "",
                "pages": f"{result.get('expected_pages')}/{result.get('actual_pages')}",
                "total_issues": len(session_rows),
                "auto_fixable_issues": sum(
                    1 for row in session_rows if row["auto_fixable"] == "yes"
                ),
                "manual_blockers": sum(
                    1 for row in session_rows if row["auto_fixable"] != "yes"
                ),
                **{category: counts.get(category, 0) for category in categories},
            })

    return {
        "issues": issues_path,
        "sessions": sessions_path,
        "category_counts": Counter(row["category"] for row in issue_rows),
    }


def discover_mt_archives(input_dir):
    """Collect *_mt.zip from top-level, valid/, and invalid/.

    Deduplicates by session_id, preferring valid/ over invalid/ over top-level.
    Returns a sorted list of archive paths.
    """
    by_id = {}
    # Lowest priority first so higher-priority locations overwrite.
    for sub in ("", "invalid", "valid"):
        search_dir = os.path.join(input_dir, sub) if sub else input_dir
        for path in glob.glob(os.path.join(search_dir, "*_mt.zip")):
            session_id = os.path.basename(path).replace("_mt.zip", "")
            by_id[session_id] = path
    return [by_id[sid] for sid in sorted(by_id)]


def validate_all_archives(input_dir, use_api=True, reports_dir=None, permissions_by_meta=None):
    """Validate every {id}_mt.zip in the input directory (live per-MT output)."""
    print("🔍 Validating all MT archives...", flush=True)
    if permissions_by_meta is None:
        permissions_by_meta = load_permissions_or_exit()
    print(
        f"🔐 Loaded skipping_validations permissions for {len(permissions_by_meta)} session(s)",
        flush=True,
    )
    qms_api.clear_api_caches()
    section_validation.init_sections_validation_results()
    mt_files = discover_mt_archives(input_dir)
    if not mt_files:
        print(f"❌ No MT ZIP files found in {input_dir}/")
        return 0, 0, 0, None, []

    total_files = len(mt_files)
    print(f"📦 Found {total_files} MT archive(s)", flush=True)
    print("=" * 70, flush=True)

    results = []
    valid_count = 0
    processed = 0
    for index, mt_file in enumerate(mt_files, start=1):
        session_id = os.path.basename(mt_file).replace("_mt.zip", "")
        if not session_id.isdigit() or len(session_id) != 12:
            print(f"⚠️  {session_id}: skipping (invalid session ID format)", flush=True)
            continue

        print(f"[{index}/{total_files}] Checking MT {session_id} ...", flush=True)
        result = run_validation(
            session_id,
            mt_file,
            use_api=use_api,
            permissions_by_meta=permissions_by_meta,
        )
        results.append(result)
        processed += 1
        if result["status"] == "valid":
            valid_count += 1
        print_mt_report(result, position=f"{index}/{total_files}")
        print("-" * 70, flush=True)

    invalid_count = processed - valid_count

    dirs = get_directories(input_dir=input_dir, reports_dir=reports_dir)
    reports_path = Path(dirs["output"])
    reports_path.mkdir(parents=True, exist_ok=True)
    triage_reports = write_filterable_reports(results, reports_path)

    print(f"📋 ISSUES CSV: {triage_reports['issues']}", flush=True)
    print(f"📋 SESSIONS CSV: {triage_reports['sessions']}", flush=True)
    if triage_reports["category_counts"]:
        counts = ", ".join(
            f"{category}={count}"
            for category, count in sorted(triage_reports["category_counts"].items())
        )
        print(f"📊 Issue categories: {counts}", flush=True)

    return processed, valid_count, invalid_count, None, results


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def main():
    start_time = time.time()
    parser = argparse.ArgumentParser(
        description="Validate MT session XML archives against the validation rules.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument("session_id", nargs="?",
                        help="12-digit session ID, or 'all' to validate every archive")
    parser.add_argument("-v", "--verbose", action="store_true",
                        help="Detailed step-by-step output")
    parser.add_argument("--no-api", action="store_true",
                        help="Skip Step 5b (section API) and Step 12 (question API) validation")
    parser.add_argument("--input-dir", default=None,
                        help="Directory containing *_mt.zip files (default: data/input/)")
    parser.add_argument("--reports-dir", default=None,
                        help="Directory for validation reports (default: data/temp/reports/)")
    args = parser.parse_args()

    if not PDF_READER_AVAILABLE:
        sys.exit(1)

    dirs = get_directories(input_dir=args.input_dir, reports_dir=args.reports_dir)
    input_dir = dirs["input"]
    use_api = not args.no_api
    permissions_by_meta = None

    if not args.session_id:
        print("❌ Error: provide a 12-digit session ID or 'all'")
        sys.exit(1)

    if args.session_id.lower() == "all":
        total, valid_count, invalid_count, report_path, _results = validate_all_archives(
            input_dir, use_api=use_api, reports_dir=args.reports_dir
        )
        elapsed = time.time() - start_time
        print("=" * 70)
        print(f"📊 SUMMARY: {valid_count} valid | {invalid_count} invalid | "
              f"{total} total ({elapsed:.2f}s)")
        if report_path:
            print(f"📋 REPORT: {report_path}")
        sys.exit(0 if invalid_count == 0 else 1)

    if not args.session_id.isdigit() or len(args.session_id) != 12:
        print(f"❌ {args.session_id}: INVALID - session ID must be exactly 12 digits")
        sys.exit(1)

    zip_path = os.path.join(input_dir, f"{args.session_id}_mt.zip")
    permissions_by_meta = load_permissions_or_exit()
    print(
        f"🔐 Loaded skipping_validations permissions for {len(permissions_by_meta)} session(s)"
    )
    qms_api.clear_api_caches()
    section_validation.init_sections_validation_results()
    result = run_validation(
        args.session_id,
        zip_path,
        use_api=use_api,
        permissions_by_meta=permissions_by_meta,
    )

    sections_report = section_validation.get_sections_report_path()
    if use_api and sections_report.is_file() and args.verbose:
        print(f"📋 SECTIONS REPORT: {sections_report}")

    if args.verbose:
        print_verbose(result)
        print(f"\n⏱️  {time.time() - start_time:.2f}s")
    else:
        print_compact(result, start_time)

    sys.exit(0 if result["status"] == "valid" else 1)


if __name__ == "__main__":
    main()
