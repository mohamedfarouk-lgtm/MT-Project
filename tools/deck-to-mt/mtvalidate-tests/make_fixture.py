"""Build deterministic mock API data (questions, sections, metasessions) from MT zips.
Perturbations by ID arithmetic so every API branch is exercised (404, error, mismatches, ok)."""
import json, re, sys, zipfile, os
import xml.etree.ElementTree as ET

out = sys.argv[1]
questions, sections, metas = {}, {}, {}
for zp in sys.argv[2:]:
    sid = os.path.basename(zp).split("_")[0]
    z = zipfile.ZipFile(zp)
    names = [n for n in z.namelist() if n.endswith(f"{sid}.xml")]
    if not names:
        continue
    try:
        root = ET.fromstring(z.read(names[0]))
    except ET.ParseError:
        continue
    if root.tag != "metasession":
        continue
    lang, country, grade, subject = (root.get(k) for k in ("language", "country", "grade", "subject"))
    mid = root.get("metasession_id")
    if mid and mid not in metas:
        n = int(mid)
        metas[mid] = {
            "course_type": ["Full Curriculum", "Final Revision", "Foundation", ""][n % 4] if n % 3 else "Full Curriculum",
            "subject": {"id": 42, "name": subject},
            "language": {"iso_code": lang, "name": "Arabic"},
            "country": {"name": "egypt", "iso_code": country},
            "grade": {"id": 12, "url_text": "grade-12"},
            "term": {"id": 0},
        }
    by_base = {}
    for el in list(root.iter("slide")) + list(root.iter("question")):
        q = el.get("question_id") or ""
        m = re.match(r"^(\d{12})\.(\d{2})$", q)
        if m:
            by_base.setdefault(m.group(1), {})[int(m.group(2))] = el.get("question_type")
    for b, parts in by_base.items():
        if b in questions:
            continue
        n = int(b)
        if n % 23 == 0:
            questions[b] = {"status": "notfound"}
            continue
        if n % 29 == 0:
            questions[b] = {"status": "error", "payload": "HTTP 500 Server Error"}
            continue
        types = [parts.get(i) or "frq" for i in range(1, max(parts) + 1)]
        if n % 5 == 0:
            types = ["frq_ai" if t == "frq" else "gap" for t in types]
        payload = {"language": lang if n % 13 else "en", "country": country,
                   "grade": grade if n % 17 else int(grade or 0), "subject": subject,
                   "type": types, "number_of_parts": len(types) + (1 if n % 19 == 0 else 0)}
        questions[b] = {"status": "ok", "payload": payload}
    for sec in root.findall("section"):
        sec_id = sec.get("section_id")
        if not sec_id or sec_id in sections:
            continue
        t = sec.find("section_title")
        used = sorted({m.group(1) for el in list(sec.iter("slide")) + list(sec.iter("question"))
                       for m in [re.match(r"^(\d{12})\.\d{2}$", el.get("question_id") or "")] if m})
        n = int(sec_id)
        qids = used[1:] + ["100000000001"] if n % 2 else used
        sections[sec_id] = {"section_title": (t.text or "").strip() if t is not None else "",
                            "question_ids": qids, "subject_name": subject, "subject_id": 42 if n % 3 else 41,
                            "country_iso_code": country, "term_code": "t0", "grade_id": "12"}
json.dump({"questions": questions, "sections": sections, "metas": metas}, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(questions), "questions", len(sections), "sections", len(metas), "metasessions")
