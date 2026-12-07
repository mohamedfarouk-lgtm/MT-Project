"""Makes deck.pptx, the small Google-Slides-style deck used by test-run.js (needs python-pptx; the .pptx files are committed).
   python3 make_deck.py           → deck.pptx
   python3 make_deck.py --more    → deck-more.pptx (adds a Pictogram-ID picture and an existing two-part question).
   python3 make_deck.py --update  → deck-update.pptx (two existing questions marked question_status: update, with their new text).
   python3 make_deck.py --new     → deck-new.pptx (adds a new question with a temporary ID, new01).
   python3 make_deck.py --unknown → deck-unknown.pptx (adds a picture whose alt text ID the library lookup doesn't know).
   python3 make_deck.py --cards   → deck-cards.pptx (adds a flash-card slide: 4 rounded boxes, each with a picture and a label).
   python3 make_deck.py --audio   → deck-audio.pptx (adds two new listening questions: new02, a dialogue with two voices over two lines; new03, one voice; new06, a phonics question whose audi_script sits inside @STEM and ends with end_audio).
   python3 make_deck.py --grid    → deck-grid.pptx (adds a word-card slide as S21 draws them, v1.29: 4 columns of word / picture / sentence, no boxes).
   python3 make_deck.py --reuse   → deck-reuse.pptx (v1.29: a slide reused from another session, slide_id + source_session_id; and a 12-digit slide_id without its session).
   python3 make_deck.py --listen  → deck-listen.pptx (v1.30: two "Listen and repeat" slides, a word list in the middle with pictures down both sides: 3+2 and 4+4).
   python3 make_deck.py --report  → deck-report.pptx (deck problems for the writer's report, v1.27: a misspelled tag, a tag without its @, an unknown voice, a picture with no source)."""
from pptx import Presentation
from pptx.util import Inches
import sys, io, base64
MORE = "--more" in sys.argv
UPD = "--update" in sys.argv
NEW = "--new" in sys.argv
UNK = "--unknown" in sys.argv
CARDS = "--cards" in sys.argv
AUDIO = "--audio" in sys.argv
REPORT = "--report" in sys.argv
GRID = "--grid" in sys.argv
REUSE = "--reuse" in sys.argv
LISTEN = "--listen" in sys.argv
PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==")
p = Presentation(); p.slide_width, p.slide_height = 9144000, 5143500
p.core_properties.title = "EG_G04_T1_English_S21_Regular"
def slide(lines, notes=None, body=None):
    s = p.slides.add_slide(p.slide_layouts[6])
    tf = s.shapes.add_textbox(Inches(0.5), Inches(0.4), Inches(8), Inches(4)).text_frame
    tf.text = lines[0]
    for l in lines[1:]: tf.add_paragraph().text = l
    if body:  # the question's text, in its own box (as in the writers' decks)
        bf = s.shapes.add_textbox(Inches(0.5), Inches(2.4), Inches(8), Inches(2.5)).text_frame
        bf.text = body[0]
        for l in body[1:]: bf.add_paragraph().text = l
    if notes: s.notes_slide.notes_text_frame.text = notes
    return s
slide(["metasession_id: 111122223333", "slide_title: Session 21: Shapes Around Us"])
slide(["slide_title: Table of Contents", "Shapes"])
slide(["section_id: 444455556666", "section_title: Shapes"])
slide(["slide_id: new", "Shapes are everywhere.", "A cube has six faces."], notes="Engagement: Ask the class to find a cube.")
if UPD:
    slide(["question_id: 777788889999", "question_role: example", "question_status: update"], notes="Read the question aloud.", body=["type: mcq", "language: en", "@STEM", "Which shape has six square faces?", "@CHOICES", "*A cube", "-A circle", "-A triangle"])
else:
    slide(["question_id: 777788889999", "question_role: example"], notes="Read the question aloud.")
slide(["slide_id: new", "A face is a flat surface.", "A cube has 6 faces."])
slide(["question_id: 777788880000", "question_role: interactive_example"])
if UPD:
    slide(["question_id: 999900001111", "question_role: practice", "question_status: update"], body=["type: frq", "language: en", "@STEM", "How many faces does a cube have?", "@ANSWER", "Six"])
else:
    slide(["question_id: 999900001111", "question_role: practice"])
if MORE:  # deck-more.pptx: a picture placed from a Pictogram ID, and an existing two-part question
    s = slide(["slide_id: new", "This is a cube."])
    pic = s.shapes.add_picture(io.BytesIO(PNG), Inches(5), Inches(1), Inches(2), Inches(2))
    pic._element.nvPicPr.cNvPr.set("descr", "Pictogram ID: 563108023125")
    slide(["question_id: 888899990000.1", "question_role: practice"])
    slide(["question_id: 888899990000.2", "question_role: practice"])
if NEW:  # deck-new.pptx: a new question with a temporary ID (MMT reads only 12-digit IDs)
    slide(["question_id: new01", "question_role: practice"], body=["type: mcq", "language: en", "@STEM", "Which shape is round?", "@CHOICES", "*A circle", "-A cube", "-A square"])
if AUDIO:  # deck-audio.pptx: a listening question as the writers mark it: audio_script: + what is said (v1.31.2, Mohamed: the tag is audio_script; audi_script still read, new05 keeps it)
    slide(["question_id: new02", "question_role: practice"], body=["type: mcq", "language: en", "@STEM", "Listen and choose the animal.", "@CHOICES", "*A cat", "-A dog", "-A fish", "audio_script: Tom (Charon): Look! What is it? Mum (aoede): It is a cat.", "Tom: It says meow."])
    slide(["question_id: new03", "question_role: practice"], body=["type: frq", "language: en", "audio_script: The sun is hot.", "@STEM", "Listen. What is hot?", "@ANSWER", "The sun"])
    # v1.31 (Mohamed, 2026-12-07): audio_script inside @STEM → the audio goes exactly there; end_audio ends the script, so the word after it stays question text
    slide(["question_id: new06", "question_role: practice"], body=["type: string", "language: en", "@STEM", "Listen and write the missing letter.", "audio_script: cake", "end_audio", "c@BLANKke", "@ANSWER", "a"])
if REPORT:  # deck-report.pptx: mistakes writers make (S21 deck: @GUILDELINES; EG G03 S08: GRAPHIC_NOTE without @)
    slide(["question_id: new04", "question_role: practice"], body=["type: string", "language: en", "@STEM", "Write the shape.", "Cub@BLANK", "GRAPHIC_NOTE: Pictogram ID: 563108023125", "@ANSWER", "e", "@GUILDELINES", "e - 1 - Correct answer."])
    slide(["question_id: new05", "question_role: practice"], body=["type: frq", "language: en", "audi_script: Tom (Bobby): Hello!", "@STEM", "Listen. Who speaks?", "@ANSWER", "Tom"])
    s = slide(["slide_id: new", "This is a box."])
    s.shapes.add_picture(io.BytesIO(PNG), Inches(5), Inches(1), Inches(2), Inches(2))
if UNK:  # deck-unknown.pptx: an ID in the alt text that the library lookup doesn't find (S07, 2026-12-03)
    s = slide(["slide_id: new", "This is ginger."])
    pic = s.shapes.add_picture(io.BytesIO(PNG), Inches(5), Inches(1), Inches(2), Inches(2))
    pic._element.nvPicPr.cNvPr.set("descr", "Graphics: 865174687891")
if CARDS:  # deck-cards.pptx: flash cards as the writers draw them (S07 slide 5, 2026-12-03): empty rounded boxes, a picture and a label inside each
    from pptx.enum.shapes import MSO_SHAPE
    from pptx.dml.color import RGBColor
    from pptx.util import Pt
    s = slide(["slide_id: new"])
    t = s.shapes.add_textbox(400000, 330000, 6000000, 420000).text_frame; t.text = "Shapes We Know"; t.paragraphs[0].runs[0].font.size = Pt(15); t.paragraphs[0].runs[0].font.bold = True
    for i, name in enumerate(["the C___e", "the S____e", "the C____e", "the T______e"]):
        x = 1202000 + i * 1730000
        f = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, x, 900000, 1550000, 1720000)
        f.fill.solid(); f.fill.fore_color.rgb = RGBColor(0xFF, 0xFF, 0xFF); f.line.color.rgb = RGBColor(0x59, 0x59, 0x59); f.line.width = 9525
        pic = s.shapes.add_picture(io.BytesIO(PNG), x + 300000, 970000, 950000, 1000000)
        pic._element.nvPicPr.cNvPr.set("descr", "Pictogram ID: 563108023125")
        lb = s.shapes.add_textbox(x, 2190000, 1550000, 420000).text_frame; lb.text = name
        lb.paragraphs[0].alignment = 2; lb.paragraphs[0].runs[0].font.size = Pt(13)
if LISTEN:  # deck-listen.pptx: "Listen and repeat" as EG G03 T1 Connect Plus S06 slide 5 draws it (2026-12-07)
    from pptx.util import Pt
    from pptx.dml.color import RGBColor
    for left, right, words in [(3, 2, ["Mood", "Food", "Room", "Moon", "Tool"]), (4, 4, ["Cube", "Tube", "Mule", "Cute", "Huge", "Flute", "June", "Rule"])]:
        s = slide(["slide_id: new"])
        t = s.shapes.add_textbox(3032025, 300000, 1938000, 600000).text_frame; t.text = "Listen and repeat"; t.paragraphs[0].runs[0].font.bold = True
        w = s.shapes.add_textbox(3542275, 1000000, 1735800, 3800000).text_frame
        for k, word in enumerate(words):
            para = w.paragraphs[0] if k == 0 else w.add_paragraph()
            for j, ch in enumerate([word[0], word[1:3], word[3:]]):  # the letters as separate runs, the sound in bold (as the writers do)
                r = para.add_run(); r.text = ch; r.font.size = Pt(18); r.font.bold = (j == 1)
                if j == 2 and word.endswith("e") and len(words) == 8: r.font.color.rgb = RGBColor(0xE1, 0x4B, 0x3B)  # the silent e in red (S21 style)
        for side, n in (("L", left), ("R", right)):
            for k in range(n):
                x = 700000 if side == "L" else 5700000
                pic = s.shapes.add_picture(io.BytesIO(PNG), x, 300000 + k * int(4600000 / n), 1700000, int(4600000 / n) - 150000)
                pic._element.nvPicPr.cNvPr.set("descr", "Pictogram ID: 563108023125")
if REUSE:  # deck-reuse.pptx: slides kept from an older session (the case 32 decks give 12-digit slide_ids)
    slide(["slide_id: 719152417849", "source_session_id: 125180624168", "Old slide, copied as it is."])
    slide(["slide_id: 518103125085", "This slide has no source session."])
if GRID:  # deck-grid.pptx: word cards as S21 (EG G04 T1, 2026-12-07) draws them: no boxes; a word above each picture, a sentence below
    from pptx.util import Pt
    s = slide(["slide_id: new"])
    t = s.shapes.add_textbox(400000, 250000, 6000000, 420000).text_frame; t.text = "Shape Words"; t.paragraphs[0].runs[0].font.size = Pt(15)
    for i, (word, sent) in enumerate([("cube", "A dice is a cube."), ("sphere", "A ball is a sphere."), ("cone", "An ice cream is a cone."), ("cylinder", "A can is a cylinder.")]):
        x = 700000 + i * 2000000
        w = s.shapes.add_textbox(x, 800000, 1700000, 380000).text_frame; w.text = word; w.paragraphs[0].alignment = 2; w.paragraphs[0].runs[0].font.size = Pt(14)
        pic = s.shapes.add_picture(io.BytesIO(PNG), x + 350000, 1250000, 1000000, 1000000)
        pic._element.nvPicPr.cNvPr.set("descr", "Pictogram ID: 563108023125")
        b = s.shapes.add_textbox(x, 2350000, 1700000, 600000).text_frame; b.text = sent; b.paragraphs[0].alignment = 2; b.paragraphs[0].runs[0].font.size = Pt(12)
slide(["slide_title: Recap", "Shapes have faces."])
slide(["slide_title: Thank you!"])
args = [a for a in sys.argv[1:] if a not in ("--more", "--update", "--new", "--unknown", "--cards", "--audio", "--report", "--grid", "--reuse", "--listen")]
p.save(args[0] if args else ("deck-more.pptx" if MORE else "deck-update.pptx" if UPD else "deck-new.pptx" if NEW else "deck-unknown.pptx" if UNK else "deck-cards.pptx" if CARDS else "deck-audio.pptx" if AUDIO else "deck-report.pptx" if REPORT else "deck-grid.pptx" if GRID else "deck-reuse.pptx" if REUSE else "deck-listen.pptx" if LISTEN else "deck.pptx"))
