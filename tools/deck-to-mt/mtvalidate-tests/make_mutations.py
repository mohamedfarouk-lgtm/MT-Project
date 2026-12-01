"""Make deliberately broken copies of a real MT zip, one rule broken per copy."""
import re, sys, zipfile, os

src, outdir = sys.argv[1], sys.argv[2]
os.makedirs(outdir, exist_ok=True)
sid = os.path.basename(src).split("_")[0]
zin = zipfile.ZipFile(src)
XML = f"{sid}.xml"
base_xml = zin.read(XML).decode("utf-8")

def sub1(pat, rep, s, flags=0):
    new, n = re.subn(pat, rep, s, count=1, flags=flags)
    assert n == 1, f"pattern not found: {pat}"
    return new

def nth_slide(s, k):
    return list(re.finditer(r"<slide [^>]*/>", s))[k]

def edit_slide(s, k, fn):
    m = nth_slide(s, k)
    return s[:m.start()] + fn(m.group(0)) + s[m.end():]

def set_attr(tag, attr, val):
    if re.search(fr' {attr}="[^"]*"', tag):
        return re.sub(fr' {attr}="[^"]*"', f' {attr}="{val}"', tag, count=1)
    return tag.replace("<slide ", f'<slide {attr}="{val}" ', 1)

def del_attr(tag, attr):
    return re.sub(fr' {attr}="[^"]*"', "", tag, count=1)

first_example = next(i for i, m in enumerate(re.finditer(r"<slide [^>]*/>", base_xml)) if 'slide_role="example"' in m.group(0))
first_ie = next(i for i, m in enumerate(re.finditer(r"<slide [^>]*/>", base_xml)) if 'slide_role="interactive_example"' in m.group(0))
first_instr = next(i for i, m in enumerate(re.finditer(r"<slide [^>]*/>", base_xml)) if 'slide_role="instructional"' in m.group(0))
ty = next(i for i, m in enumerate(re.finditer(r"<slide [^>]*/>", base_xml)) if 'slide_role="thank_you"' in m.group(0))

def multipart(s):
    # turn first example + next slide into a 2-part question 999999999999.01/.02
    s = edit_slide(s, first_example, lambda t: set_attr(set_attr(set_attr(set_attr(t, "question_id", "999999999999.01"), "slide_id", "999999999999.01"), "number_of_parts", "2"), "part_number", "1"))
    return edit_slide(s, first_ie, lambda t: set_attr(set_attr(set_attr(set_attr(t, "question_id", "999999999999.03"), "slide_id", "999999999999.03"), "number_of_parts", "3"), "part_number", "3"))

X = {
 "mtype_bad": lambda s: sub1(r'metasession_type="[^"]*"', 'metasession_type="weird"', s),
 "grade_leading_zero": lambda s: sub1(r' grade="(\d+)"', r' grade="0\1"', s),
 "no_language": lambda s: sub1(r' language="[^"]*"', '', s),
 "title_empty": lambda s: sub1(r"<metasession_title>.*?</metasession_title>", "<metasession_title>  </metasession_title>", s, re.S),
 "title_missing": lambda s: sub1(r"<metasession_title>.*?</metasession_title>", "", s, re.S),
 "slide_cat_bad": lambda s: edit_slide(s, 3, lambda t: set_attr(t, "slide_category", "bogus")),
 "slide_role_bad": lambda s: edit_slide(s, 3, lambda t: set_attr(t, "slide_role", "lecture")),
 "slide_title_missing": lambda s: edit_slide(s, 4, lambda t: del_attr(t, "slide_title")),
 "slide_num_gap": lambda s: edit_slide(s, 5, lambda t: set_attr(t, "slide_number", "50")),
 "slide1_not_title": lambda s: edit_slide(s, 0, lambda t: set_attr(t, "slide_role", "toc")),
 "section_type_foundation": lambda s: sub1(r'section_type="regular"', 'section_type="foundation"', s),
 "section_title_missing": lambda s: sub1(r"<section_title>.*?</section_title>", "", s, re.S),
 "section_id_missing": lambda s: sub1(r' section_id="\d+"', '', s),
 "worksheet_removed": lambda s: sub1(r"<worksheet .*?</worksheet>", "", s, re.S),
 "worksheet_few": lambda s: sub1(r"(<worksheet [^>]*>\s*(?:<question [^>]*/>\s*){3})(?:<question [^>]*/>\s*)*", r"\1", s),
 "worksheet_q_no_type": lambda s: sub1(r'(<worksheet [^>]*>\s*<question [^>]*?) question_type="[^"]*"', r"\1", s),
 "worksheet_q_bad_id": lambda s: sub1(r'(<worksheet [^>]*>\s*<question question_id=")(\d{12})\.01"', r'\g<1>\2.1"', s),
 "worksheet_q_part_mismatch": lambda s: sub1(r'(<worksheet [^>]*>\s*<question [^>]*?part_number=")1"', r'\g<1>2"', s),
 "worksheet_dup": lambda s: sub1(r'(<worksheet [^>]*>\s*)(<question [^>]*/>)', r"\1\2\2", s),
 "worksheet_no_id": lambda s: sub1(r'<worksheet worksheet_id="\d+"', "<worksheet", s),
 "worksheet_under_root": lambda s: sub1(r"(</metasession>)", r'<worksheet worksheet_id="111111111111"><question question_id="111111111111.01" number_of_parts="1" part_number="1" question_type="mcq"/></worksheet>\1', s),
 "example_title_wrong": lambda s: edit_slide(s, first_example, lambda t: set_attr(t, "slide_title", "Example")),
 "slide_id_ne_qid": lambda s: edit_slide(s, first_example, lambda t: set_attr(t, "slide_id", "123456789012")),
 "qid_bad_format": lambda s: edit_slide(s, first_example, lambda t: set_attr(set_attr(t, "question_id", "12345"), "slide_id", "12345")),
 "qid_missing": lambda s: edit_slide(s, first_example, lambda t: del_attr(t, "question_id")),
 "part_mismatch": lambda s: edit_slide(s, first_example, lambda t: set_attr(t, "part_number", "2")),
 "parts_nonnumeric": lambda s: edit_slide(s, first_example, lambda t: set_attr(set_attr(t, "part_number", "x"), "number_of_parts", "one")),
 "multipart_broken": multipart,
 "dup_slide_id": lambda s: edit_slide(s, 4, lambda t: set_attr(t, "slide_id", nth_slide(s, 3).group(0).split('slide_id="')[1].split('"')[0])),
 "few_examples": lambda s: edit_slide(s, first_example, lambda t: set_attr(t, "slide_role", "interactive_example")),
 "no_instructional": lambda s: re.sub(r'slide_role="instructional"', 'slide_role="activity"', s),
 "thankyou_title": lambda s: edit_slide(s, ty, lambda t: set_attr(t, "slide_title", "Thank you")),
 "thankyou_missing": lambda s: edit_slide(s, ty, lambda t: set_attr(t, "slide_role", "instructional")),
 "thankyou_cat": lambda s: edit_slide(s, ty, lambda t: set_attr(t, "slide_category", "question")),
 "welldone_title": lambda s: edit_slide(s, first_instr, lambda t: set_attr(t, "slide_title", "well done")),
 "video_no_mp4": lambda s: edit_slide(s, first_instr, lambda t: set_attr(set_attr(t, "slide_role", "video"), "video_id", "555555555555")),
 "video_id_ne": lambda s: edit_slide(s, first_instr, lambda t: set_attr(set_attr(t, "slide_role", "video"), "video_id", "555555555556")),
 "essay_mcq": lambda s: sub1(r"(</worksheet>)", r'\1<essay_questions><question question_id="222222222222.01" number_of_parts="1" part_number="1" question_type="mcq"/></essay_questions>', s),
 "exam_bad": lambda s: sub1(r"(</metasession>)", r'<exam exam_id="12"><question question_id="333333333333.02" number_of_parts="1" part_number="1"/></exam>\1', s),
 "exam_ok": lambda s: sub1(r"(</metasession>)", r'<exam exam_id="444444444444" duration="30"><exam_title>Final</exam_title><question question_id="444444444444.01" number_of_parts="1" part_number="1" question_type="frq"/></exam>\1', s),
 "slide_group_bad": lambda s: sub1(r"(</metasession>)", r'<slide_group slide_group_id="abc" pages="many"><note/><slide_group slide_group_id="666666666666" pages="single"/></slide_group><slide_group slide_group_id="666666666666" pages="single"/>\1', s),
 "too_many_sections": lambda s: sub1(r"(</metasession>)", "".join(f'<section section_id="77777777777{i}" section_type="revision"><section_title>R{i}</section_title></section>' for i in range(5)) + r"\1", s),
 "revision_type_in_regular": lambda s: sub1(r'section_type="regular"', 'section_type="Final Revision"', s),
 "grade5": lambda s: sub1(r' grade="\d+"', ' grade="5"', s),
 "grade5_term1_s2": lambda s: sub1(r' season="\d+"', ' season="2"', sub1(r' term="\d+"', ' term="1"', sub1(r' grade="\d+"', ' grade="5"', s))),
 "grade5_allmcq": lambda s: re.sub(r'question_type="frq"', 'question_type="mcq"', sub1(r' grade="\d+"', ' grade="5"', s)),
 "xml_mismatched_tag": lambda s: sub1(r"</section_title>", "</section_titel>", s),
 "xml_undefined_entity": lambda s: sub1(r"(<metasession_title>)", r"\1&nbsp;", s),
 "xml_junk_after_root": lambda s: s + "<extra/>",
 "xml_comment_cdata_entities": lambda s: sub1(r"(<metasession_title>)", r"\1<!-- c --><![CDATA[ x ]]>&amp;&#65;", s),
 "xml_attr_entity_title": lambda s: edit_slide(s, ty, lambda t: set_attr(t, "slide_title", "Thank&#32;You&amp;!")),
}

ZIPOPS = {
 "zip_no_session_pdf": lambda n: n != f"{sid}.pdf",
 "zip_sub_pdf_removed": None,
 "zip_corrupt_pdf": None,
 "zip_no_xml": lambda n: n != XML,
}

names = zin.namelist()
first_folder = next(n.split("/")[0] for n in names if "/" in n and n.endswith(".pdf"))

def write(tag, xml_text=None, keep=lambda n: True, replace=None, extra=None):
    out = os.path.join(outdir, f"{sid}_mt__{tag}.zip")
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zout:
        for info in zin.infolist():
            if not keep(info.filename):
                continue
            data = zin.read(info.filename)
            if info.filename == XML and xml_text is not None:
                data = xml_text.encode("utf-8")
            if replace and info.filename in replace:
                data = replace[info.filename]
            zout.writestr(info.filename, data)
        for n, d in (extra or {}).items():
            zout.writestr(n, d)

for tag, fn in X.items():
    write(tag, fn(base_xml))
write("zip_no_session_pdf", keep=ZIPOPS["zip_no_session_pdf"])
write("zip_no_xml", keep=ZIPOPS["zip_no_xml"])
write("zip_sub_pdf_removed", keep=lambda n: n != f"{first_folder}/{first_folder}.pdf")
write("zip_sub_tex_removed", keep=lambda n: n != f"{first_folder}/{first_folder}.tex")
write("zip_corrupt_pdf", replace={f"{sid}.pdf": b"%PDF-1.7\nnot really a pdf\n"})
# video slide whose folder holds an empty mp4
write("video_empty_mp4", X["video_no_mp4"](base_xml), extra={"555555555555/clip.mp4": b""})
write("video_ok_mp4", X["video_no_mp4"](base_xml), extra={"555555555555/clip.mp4": b"\x00" * 10})
print(len(os.listdir(outdir)), "mutated zips")
