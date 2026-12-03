"""Makes deck.pptx, the small Google-Slides-style deck used by test-run.js (needs python-pptx; the .pptx files are committed).
   python3 make_deck.py           → deck.pptx
   python3 make_deck.py --more    → deck-more.pptx (adds a Pictogram-ID picture and an existing two-part question).
   python3 make_deck.py --update  → deck-update.pptx (two existing questions marked question_status: update, with their new text).
   python3 make_deck.py --new     → deck-new.pptx (adds a new question with a temporary ID, new01).
   python3 make_deck.py --unknown → deck-unknown.pptx (adds a picture whose alt text ID the library lookup doesn't know)."""
from pptx import Presentation
from pptx.util import Inches
import sys, io, base64
MORE = "--more" in sys.argv
UPD = "--update" in sys.argv
NEW = "--new" in sys.argv
UNK = "--unknown" in sys.argv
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
if UNK:  # deck-unknown.pptx: an ID in the alt text that the library lookup doesn't find (S07, 2026-12-03)
    s = slide(["slide_id: new", "This is ginger."])
    pic = s.shapes.add_picture(io.BytesIO(PNG), Inches(5), Inches(1), Inches(2), Inches(2))
    pic._element.nvPicPr.cNvPr.set("descr", "Graphics: 865174687891")
slide(["slide_title: Recap", "Shapes have faces."])
slide(["slide_title: Thank you!"])
args = [a for a in sys.argv[1:] if a not in ("--more", "--update", "--new", "--unknown")]
p.save(args[0] if args else ("deck-more.pptx" if MORE else "deck-update.pptx" if UPD else "deck-new.pptx" if NEW else "deck-unknown.pptx" if UNK else "deck.pptx"))
