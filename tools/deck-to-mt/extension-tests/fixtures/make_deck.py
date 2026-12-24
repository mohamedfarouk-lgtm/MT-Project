"""Makes deck.pptx, the small Google-Slides-style deck used by test-run.js (needs python-pptx; the .pptx files are committed).
   python3 make_deck.py           → deck.pptx
   python3 make_deck.py --more    → deck-more.pptx (adds a Pictogram-ID picture and an existing two-part question).
   python3 make_deck.py --update  → deck-update.pptx (two existing questions marked question_status: update, with their new text).
   python3 make_deck.py --new     → deck-new.pptx (adds a new question with a temporary ID, new01).
   python3 make_deck.py --unknown → deck-unknown.pptx (adds a picture whose alt text ID the library lookup doesn't know).
   python3 make_deck.py --graphic-layout → deck-graphic-layout.pptx (v1.33.4: the same, on a slide tagged "layout: text_left_image_right").
   python3 make_deck.py --cards   → deck-cards.pptx (adds a flash-card slide: 4 rounded boxes, each with a picture and a label).
   python3 make_deck.py --audio   → deck-audio.pptx (adds two new listening questions: new02, a dialogue with two voices over two lines; new03, one voice; new06, a phonics question whose audi_script sits inside @STEM and ends with end_audio).
   python3 make_deck.py --grid    → deck-grid.pptx (adds a word-card slide as S21 draws them, v1.29: 4 columns of word / picture / sentence, no boxes).
   python3 make_deck.py --reuse   → deck-reuse.pptx (v1.29: a slide reused from another session, slide_id + source_session_id; and a 12-digit slide_id without its session).
   python3 make_deck.py --listen  → deck-listen.pptx (v1.30: two "Listen and repeat" slides, a word list in the middle with pictures down both sides: 3+2 and 4+4).
   python3 make_deck.py --layouts → deck-layouts.pptx (v1.32: slides tagged "layout: …": text_left_image_right, words_images_row with sentences, table_3col_subtitle, two_col_text, text_image_below, table_left_image_right, three_col_text, lines_images_right, word_image_card, text_image_bottom_right, phonics_list, cards_grid, text_left_images_right_subtitle, writing_model_answer ×3 (one that can't be split), recap; one tagged slide that doesn't fit its layout; one unknown layout name).
   python3 make_deck.py --blank-lines → deck-blank-lines.pptx (v1.34.5: empty lines between paragraphs, at the start and at the end of a box, on a text_block slide and an untagged slide).
   python3 make_deck.py --numbers → deck-numbers.pptx (v1.36.2: typed "1." and "2." lines with a plain line between them, on a text_block slide and an untagged slide).
   python3 make_deck.py --bold    → deck-bold.pptx (v1.37.0: bold words on a text_block slide and an untagged slide, one bold letter in red; grades 1–3 build plain bold Blue, the red letter stays red).
   python3 make_deck.py --long-text → deck-long-text.pptx (v1.36.3: a text_left_image_right_subtitle slide whose story is too long for the Session tool's text size, as G3 T2 S04 slide 5; a short one that fits).
   python3 make_deck.py --cells   → deck-cells.pptx (v1.33: a table with a picture over each cell of its first row, the words below).
   python3 make_deck.py --columns → deck-columns.pptx (v1.32.2: G6 S07 slide 1 as the writers draw it: a sentence table, 2 + 2 pictures of nearly the same size, a smaller fifth picture; a heading box above).
   python3 make_deck.py --beside  → deck-beside.pptx (v1.34: one picture beside the text, left or right → two columns; 2–3 pictures beside it → free layout; a picture under the text → one column).
   python3 make_deck.py --parts   → deck-parts.pptx (v1.33.2: a slide of seven text lines and a 4:3 picture; v1.33.7: two word cards, the right picture higher; a 56 % text box with two pictures beside it; an existing three-part question whose parts have different roles, part 1 example and parts 2-3 interactive_example, with teacher notes on parts 1 and 3).
   python3 make_deck.py --package / --package-one → deck-package.pptx / deck-package-one.pptx (a whole session with two sections / one, for the package made on this PC; with --exam: deck-package-exam.pptx, a practice exam at the end).
   python3 make_deck.py --report  → deck-report.pptx (deck problems for the writer's report, v1.27: a misspelled tag, a tag without its @, an unknown voice, a picture with no source)."""
from pptx import Presentation
from pptx.util import Inches
import sys, io, base64
MORE = "--more" in sys.argv
UPD = "--update" in sys.argv
PARTS = "--parts" in sys.argv
NEW = "--new" in sys.argv
UNK = "--unknown" in sys.argv or "--graphic-layout" in sys.argv
GLAY = "--graphic-layout" in sys.argv
CARDS = "--cards" in sys.argv
AUDIO = "--audio" in sys.argv
REPORT = "--report" in sys.argv
GRID = "--grid" in sys.argv
REUSE = "--reuse" in sys.argv
LISTEN = "--listen" in sys.argv
LAYOUTS = "--layouts" in sys.argv
BLANKS = "--blank-lines" in sys.argv
COLUMNS = "--columns" in sys.argv
CELLS = "--cells" in sys.argv
BESIDE = "--beside" in sys.argv
QALT = "--question-alt" in sys.argv
NUMS = "--numbers" in sys.argv
LONG = "--long-text" in sys.argv
FIT = "--fit" in sys.argv  # deck-fit.pptx (v1.38.0): a full page of text that fits from grade 4, not in grades 1-3 (as G9 T2 S01 slide 5)
BOLD = "--bold" in sys.argv
TWO = "--two" in sys.argv  # deck-two.pptx (v1.37.3): a second section; 999900001111 (in QMS section 555566667777) sits on the first section's slides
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
if "--package" in sys.argv or "--package-one" in sys.argv:  # a whole session that passes the quality team's rules, tags as in the writers' decks (each in its own box)
    def boxes(*texts, notes=None):
        s = p.slides.add_slide(p.slide_layouts[6])
        for i, t in enumerate(texts): s.shapes.add_textbox(Inches(0.5), Inches(0.3 + 0.7 * i), Inches(8), Inches(0.6)).text_frame.text = t
        if notes: s.notes_slide.notes_text_frame.text = notes
    ONE = "--package-one" in sys.argv
    boxes("slide_title: Shapes Around Us", "slide_id: new", "metasession_id: 111122223333")
    boxes("slide_title: Table of Contents", "slide_id: new")
    # questions 7n0000000001…: odd mcq, even string (test-package-build.js answers for them); 710000000004 has two parts
    for sec, title, k in [("444455556666", "Shapes & Colors", 1), ("555566667777", "Sizes", 2)][:1 if ONE else 2]:
        q = lambda i, part="": f"question_id: 7{k}{i:010d}{part}"
        boxes(f"section_title: {title}", f"section_id: {sec}")
        boxes("slide_id: new", "Shapes are everywhere.", notes="Engagement: Ask the class to find a cube.")
        boxes("slide_id: new", "A cube has six faces.")
        if k == 1:  # three pictures with their words: the right one first in the deck, and the same pictogram twice
            for x, y, alt, word in [(6.4, 2.6, "Image ID: 212178282703", "cone"), (0.5, 2.7, "Pictogram ID: 563108023125", "cube"), (3.4, 2.7, "Pictogram ID: 563108023125", "box")]:
                pic = p.slides[len(p.slides) - 1].shapes.add_picture(io.BytesIO(PNG), Inches(x), Inches(y), Inches(2), Inches(2))
                pic._element.nvPicPr.cNvPr.set("descr", alt)
                p.slides[len(p.slides) - 1].shapes.add_textbox(Inches(x), Inches(4.8), Inches(2), Inches(0.5)).text_frame.text = word
        for i in (1, 2): boxes(q(i), "question_role: example")
        boxes(q(3), "question_role: interactive_example")
        if k == 1: boxes(q(4, ".1"), "question_role: interactive_example"); boxes(q(4, ".2"), "question_role: interactive_example")
        else: boxes(q(4), "question_role: interactive_example")
        for i in range(5, 25 if ONE else 20): boxes(q(i), "question_role: practice")
    boxes("slide_title: Recap", "slide_id: new", "You learned about shapes.")
    boxes("slide_title: Thank You", "slide_id: new")
    if "--exam" in sys.argv: boxes("exam_title: Practice Exam 1", "duration: 120")
    p.save("deck-package-exam.pptx" if "--exam" in sys.argv else "deck-package-one.pptx" if ONE else "deck-package.pptx"); sys.exit()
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
if PARTS:  # deck-parts.pptx (v1.33.2, G6 S01 slides 23-26): each part keeps its own role and notes
    # and G6 S01 slide 22: seven lines of text, then a 4:3 picture (v1.33.2: sized so it stays on the slide)
    s = slide(["slide_id: new", "Let's practice our listening skills!", "Now, we are going to practice our listening skills.", "You will hear a short story about visiting an art gallery.", "Listen carefully for details about the paintings, sculptures, and what the people are saying and feeling.", "Before we listen, think about these questions:", "What do you like to look at in an art gallery?", "How should visitors behave in an art gallery?"])
    pic = s.shapes.add_picture(io.BytesIO(PNG), Inches(2.5), Inches(3.2), Inches(4), Inches(3))
    pic._element.nvPicPr.cNvPr.set("descr", "Image ID: 563108023125")
    # EG G06 S02 slide 4 (v1.33.7): a text box 56 % wide on the left, two pictures one above the other on the right
    s = slide(["slide_id: new"])
    t = s.shapes.add_textbox(int(9144000 * .05), int(5143500 * .12), int(9144000 * .56), int(5143500 * .82)).text_frame
    t.text = "Let's practice our reading skills!"
    for line in ("Do you like looking at paintings?", "Read the text and answer the questions."): t.add_paragraph().text = line
    for y in (.13, .55):
        pic = s.shapes.add_picture(io.BytesIO(PNG), int(9144000 * .63), int(5143500 * y), int(9144000 * .33), int(5143500 * .39))
        pic._element.nvPicPr.cNvPr.set("descr", "Image ID: 563108023125")
    # G6 S01 slide 10 (v1.33.7): two word cards whose right picture sits a little higher than the left one
    s = slide(["slide_id: new"])
    for x, y, h, word, line, pid in ((420000, 1270661, 2702177, "Carve (verb)", "The artist will carve a bird.", "396179830628"), (4672000, 1147400, 2848699, "Sculpture (noun)", "We saw a stone sculpture.", "614135163792")):
        t = s.shapes.add_textbox(x, 620000, 4052000, 420000).text_frame; t.text = word
        pic = s.shapes.add_picture(io.BytesIO(PNG), x + 300000, y, 3400000, h)
        pic._element.nvPicPr.cNvPr.set("descr", "Image ID: " + pid)
        t = s.shapes.add_textbox(x, 4193500, 4052000, 650000).text_frame; t.text = line
    slide(["question_id: 888899990000.1", "question_role: example"], notes="Part one: read the question together.")
    slide(["question_id: 888899990000.2", "question_role: interactive_example"])
    slide(["question_id: 888899990000.3", "question_role: interactive_example"], notes="Part three: let them answer alone.")
if BESIDE:  # deck-beside.pptx (v1.34, Mohamed: “a text and a picture beside it without tags”): text and pictures side by side, either side
    W, H = 9144000, 5143500
    def case(name, tx, tw, pics):
        s = slide(["slide_id: new"]); s.shapes[0].height = int(H * .08)
        t = s.shapes.add_textbox(int(W * tx), int(H * .15), int(W * tw), int(H * .7)).text_frame; t.text = name
        for l in ("Do you like looking at paintings?", "Read the text and answer the questions."): t.add_paragraph().text = l
        for (x, y, w, h) in pics:
            pic = s.shapes.add_picture(io.BytesIO(PNG), int(W * x), int(H * y), int(W * w), int(H * h)); pic._element.nvPicPr.cNvPr.set("descr", "Image ID: 563108023125")
    case("Text left, one picture right", .05, .5, [(.6, .2, .35, .55)])
    case("One picture left, text right", .45, .5, [(.05, .2, .35, .55)])
    case("Text left, two pictures right", .05, .5, [(.6, .13, .33, .39), (.6, .55, .33, .39)])
    case("Three pictures left, text right", .4, .55, [(.05, .03, .25, .3), (.05, .35, .25, .3), (.05, .67, .25, .3)])
    case("A picture, the text, a picture", .3, .4, [(.03, .25, .24, .45), (.73, .25, .24, .45)])
    s = slide(["slide_id: new", "This is a cube."])  # a picture under the text: stays one column
    s.shapes[0].width = int(W * .5); s.shapes[0].height = int(H * .2)
    s.shapes.add_picture(io.BytesIO(PNG), int(W * .3), int(H * .45), int(W * .3), int(H * .45))._element.nvPicPr.cNvPr.set("descr", "Image ID: 563108023125")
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
    if GLAY:  # the tag in its own box at the top right, the text in the slide's text box (as Mariam's decks have them)
        tf = s.shapes[0].text_frame; tf.text = "This is ginger. It is a root we use in cooking."
        tb = s.shapes.add_textbox(6600000, 50000, 2400000, 400000).text_frame; tb.text = "slide_id: new"; tb.add_paragraph().text = "layout: text_left_image_right"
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
if LAYOUTS:  # deck-layouts.pptx (v1.32): the layout tag sits in the slide_id box, as the deck builder writes it
    from pptx.util import Pt
    def pic(s, x, y, w, h):
        p_ = s.shapes.add_picture(io.BytesIO(PNG), x, y, w, h); p_._element.nvPicPr.cNvPr.set("descr", "Pictogram ID: 563108023125"); return p_
    def box(s, x, y, w, h, lines):
        tf = s.shapes.add_textbox(x, y, w, h).text_frame; tf.text = lines[0]
        for l in lines[1:]: tf.add_paragraph().text = l
        return tf
    def tagged(tag):
        s = p.slides.add_slide(p.slide_layouts[6]); box(s, 6600000, 50000, 2400000, 400000, ["slide_id: new", "layout: " + tag]); return s
    s = tagged("text_left_image_right")  # text left, one picture right
    box(s, 450000, 600000, 5000000, 3000000, ["Let's practice our writing skills!", "Write in the first person.", "Use past tense verbs."])
    pic(s, 5800000, 1700000, 3000000, 2000000)
    s = tagged("words_images_row")  # intro line; word / picture / sentence in two columns
    box(s, 450000, 600000, 8300000, 360000, ["Let's learn some new words!"])
    for i, (word, sent) in enumerate([("Ticket machine (noun phrase)", "I bought a ticket from the ticket machine."), ("Announcement (noun)", "We heard an announcement.")]):
        x = 450000 + i * 4200000
        box(s, x, 1000000, 4000000, 400000, [word]); pic(s, x + 500000, 1450000, 3000000, 2500000); box(s, x, 4200000, 4000000, 600000, [sent])
    s = tagged("table_3col_subtitle")  # subtitle, intro line, a 3-column table
    box(s, 450000, 600000, 8300000, 700000, ["Story Elements", "Let's look at the setting and the characters."])
    tbl = s.shapes.add_table(3, 3, 450000, 1500000, 8300000, 1800000).table
    for r, row in enumerate([("Story element", "Definition", "Example"), ("Setting", "Where and when", "A small town"), ("Characters", "The people", "Adam and Lara")]):
        for c, v in enumerate(row): tbl.cell(r, c).text = v
    s = tagged("two_col_text")  # two text columns
    box(s, 450000, 600000, 4000000, 2500000, ["Word (noun)", "Its meaning."]); box(s, 4700000, 600000, 4000000, 2500000, ["Other word (verb)", "Its meaning too."])
    s = tagged("text_image_below")  # text, picture centred below
    box(s, 450000, 600000, 8300000, 800000, ["Today, we are going to talk about the metro.", "1. Have you ever ridden on the metro?"]); pic(s, 2500000, 1600000, 4000000, 3000000)
    s = tagged("table_left_image_right")  # a 2-column table left, a picture right
    tbl = s.shapes.add_table(3, 2, 450000, 700000, 5200000, 1500000).table
    for r, row in enumerate([("Word", "Meaning"), ("elevator", "a lift"), ("escalator", "moving stairs")]):
        for c, v in enumerate(row): tbl.cell(r, c).text = v
    pic(s, 6000000, 700000, 2700000, 2700000)
    s = tagged("three_col_text")  # a title, then three columns
    box(s, 450000, 600000, 8300000, 400000, ["Listening Tips"])
    for i, (h, t) in enumerate([("Predict", "Guess what you will hear."), ("Catch Keywords", "Listen for important words."), ("Tone & Emotion", "Notice how people feel.")]):
        box(s, 450000 + i * 2800000, 1200000, 2600000, 1500000, [h, t])
    s = tagged("lines_images_right")  # an intro line, then three gap lines, each with its own picture
    box(s, 450000, 600000, 5500000, 2600000, ["Let's fill in the gaps together!", "The flower ______.", "What's this? This is a ______.", "I can see a ______."])
    for k in range(3): pic(s, 6500000, 1100000 + k * 1100000, 1000000, 900000)
    s = tagged("word_image_card")  # one word above one picture
    box(s, 3500000, 700000, 2000000, 400000, ["Cat"]); pic(s, 3500000, 1200000, 2000000, 2000000)
    s = tagged("text_image_bottom_right")  # text full width, a picture in the bottom-right corner
    box(s, 450000, 600000, 8300000, 1800000, ["The story so far: the children found a key and opened the old library."]); pic(s, 6500000, 3200000, 2200000, 1600000)
    s = tagged("phonics_list")  # v1.32.1: title and sound above, the word list in the middle, two pictures down each side
    box(s, 2500000, 550000, 4000000, 700000, ["Listen and repeat.", "Short /oo/ sound"])
    box(s, 3300000, 1400000, 2500000, 3000000, ["Book", "Cook", "Good", "Wood"])
    for k in range(2): pic(s, 700000, 1400000 + k * 1600000, 1400000, 1400000); pic(s, 7000000, 1400000 + k * 1600000, 1400000, 1400000)
    s = tagged("cards_grid")  # v1.32.1: an intro line, then 4 cards, each a sentence above its picture
    box(s, 450000, 550000, 8300000, 350000, ["What do you notice about the words in blue?"])
    for k, sent in enumerate(["He's tall and fast.", "She's old and slow.", "She's short and slow.", "He's young and fast."]):
        x, y = 600000 + (k % 2) * 4200000, 1000000 + (k // 2) * 2050000
        box(s, x, y, 3800000, 350000, [sent]); pic(s, x + 1200000, y + 400000, 1400000, 1400000)
    s = tagged("text_left_images_right_subtitle")  # v1.32.3: a subtitle, text left, two pictures stacked on the right
    box(s, 450000, 600000, 5200000, 2500000, ["Asking and Answering Questions", "The Question: What is this?", "The Answer: This is a bag."])
    pic(s, 6200000, 700000, 2000000, 1600000); pic(s, 6200000, 2500000, 2000000, 1600000)
    s = tagged("writing_model_answer")  # v1.32.4: subtitle, task and model answer in three text boxes
    box(s, 450000, 550000, 8300000, 350000, ["This is your example writing task with a possible model answer."])
    box(s, 450000, 1000000, 8300000, 600000, ["Start your diary entry. Write the greeting and an opening sentence."])
    box(s, 450000, 1800000, 8300000, 900000, ["Dear Diary,", "I had the most exciting day today!"])
    s = tagged("writing_model_answer")  # v1.32.4: subtitle box, then task and model answer in one box split by a "Model answer:" line
    box(s, 450000, 550000, 8300000, 350000, ["This is your writing task with a possible model answer."])
    box(s, 450000, 1000000, 8300000, 2000000, ["Write about your weekend.", "Model answer:", "On Saturday, I visited my grandmother."])
    s = tagged("writing_model_answer")  # v1.32.4: task and model answer run together: can't be split, so built the usual way and reported
    box(s, 450000, 550000, 8300000, 350000, ["This is your example writing task with a possible model answer."])
    box(s, 450000, 1000000, 8300000, 2000000, ["Write about your pet.", "My cat is called Mishmish."])
    s = tagged("text_left_image_right")  # doesn't fit: two pictures, so it is built the usual way
    box(s, 450000, 600000, 5000000, 1000000, ["Two pictures here."]); pic(s, 5800000, 700000, 1500000, 1500000); pic(s, 5800000, 2500000, 1500000, 1500000)
    s = tagged("picture_wall")  # not a layout name: reported, built from what the deck shows
    box(s, 450000, 600000, 5000000, 1000000, ["An unknown layout."])
if COLUMNS:  # deck-columns.pptx: G6 S07 slide 1 (2026-12-07), positions and sizes from the real deck (EMU of a 9144000 × 5143500 slide)
    s = slide(["slide_id: new"])
    t = s.shapes.add_textbox(400000, 300000, 8000000, 500000).text_frame; t.text = "Hobbies and Talents"
    rows = ["Her favourite hobby is playing the guitar.", "She is very good at painting.", "Cycling is very popular in our city.", "She has a talent for drawing.", "They like to craft beautiful things out of paper."]
    tb = s.shapes.add_table(5, 1, 338000, 1682000, 2999000, 2999000).table
    tb.columns[0].width = 1562100  # the frame is wider than the table it draws, as in the real deck
    for k, r in enumerate(rows): tb.cell(k, 0).text = r
    for x, y, w, h in ((2021000, 1620000, 2249000, 1533000), (2021000, 3282000, 2249000, 1533000), (4554000, 1620000, 2277000, 1533000), (4554000, 3246000, 2286000, 1533000), (6913000, 2669000, 2012000, 1348000)):
        pic = s.shapes.add_picture(io.BytesIO(PNG), x, y, w, h)
        pic._element.nvPicPr.cNvPr.set("descr", "Image ID: 563108023125")
if CELLS:  # deck-cells.pptx (v1.33): a table with a picture over each cell of its first row, the words in the row below
    s = slide(["slide_id: new"])
    t = s.shapes.add_textbox(400000, 300000, 8000000, 500000).text_frame; t.text = "Look and say."
    shp = s.shapes.add_table(2, 3, 750000, 1000000, 7500000, 3200000); tb = shp.table
    tb.rows[0].height = 2200000; tb.rows[1].height = 1000000
    for c, word in enumerate(["cat", "dog", "fish"]):
        tb.cell(1, c).text = word
        pic = s.shapes.add_picture(io.BytesIO(PNG), 750000 + c * 2500000 + 450000, 1000000 + 200000, 1600000, 1800000)
        pic._element.nvPicPr.cNvPr.set("descr", "Pictogram ID: 563108023125")
if BLANKS:  # deck-blank-lines.pptx (v1.34.5): empty lines between paragraphs, on a tagged slide and an untagged one
    def box2(s, x, y, w, h, lines):
        tf = s.shapes.add_textbox(x, y, w, h).text_frame; tf.text = lines[0]
        for l in lines[1:]: tf.add_paragraph().text = l
        return tf
    s = p.slides.add_slide(p.slide_layouts[6]); box2(s, 6600000, 50000, 2400000, 400000, ["slide_id: new", "layout: text_block"])
    box2(s, 450000, 600000, 8300000, 3500000, ["", "First paragraph.", "", "Second paragraph.", "", "", "Third paragraph.", "Fourth paragraph.", ""])
    slide(["slide_id: new", "", "Untagged first.", "", "Untagged second.", "Untagged third."])
if BOLD:  # deck-bold.pptx (v1.37.0): bold words on a tagged slide and an untagged one (grades 1–3: Blue, the slide font has no bold)
    from pptx.dml.color import RGBColor
    def boldbox(s, x, y, w, h, parts):
        tf = s.shapes.add_textbox(x, y, w, h).text_frame
        para = tf.paragraphs[0]
        for t, b, *c in parts:
            r = para.add_run(); r.text = t; r.font.bold = b
            if c: r.font.color.rgb = RGBColor.from_string(c[0])
        return tf
    s = p.slides.add_slide(p.slide_layouts[6])
    tf = s.shapes.add_textbox(6600000, 50000, 2400000, 400000).text_frame; tf.text = "slide_id: new"; tf.add_paragraph().text = "layout: text_block"
    boldbox(s, 450000, 600000, 8300000, 3500000, [("Tagged: the ", False), ("cat", True), (" sat on the ", False), ("mat", True), (".", False)])
    s = p.slides.add_slide(p.slide_layouts[6])
    s.shapes.add_textbox(6600000, 50000, 2400000, 400000).text_frame.text = "slide_id: new"
    boldbox(s, 450000, 600000, 8300000, 1500000, [("Untagged: a ", False), ("big", True), (" dog. Silent ", False), ("e", True, "E14B3B"), (".", False)])
if LONG:  # deck-long-text.pptx (v1.36.3): G3 T2 S04 slide 5's story (too long at the Session tool's size), then a short slide
    story = ["Let's learn how to use my safety guide!", "", "Today, we are going to read a story about two friends who know a lot about staying safe.", "", "Let's Stay Safe",
             "Tia and Sally are friends. One day, they went outside to play. Before they left the house, Tia said, \u201cRemember, safety comes first. You must wear your helmet when you ride your bike.\u201d",
             "Sally nodded and said, \u201cYes, and you mustn't talk to strangers. If there is an emergency, you must call for help.\u201d",
             "As they walked to the park, Sally saw a stop sign. She said, \u201cStop! Wait for the green light before you cross the street.\u201d",
             "Tia looked both ways and said, \u201cBe careful! Don't run near the street.\u201d", "Tia smiled, \u201cThis is our safety guide. We must always follow these rules to stay safe.\u201d"]
    for body in (story, ["Long story ends here? No: this one is short.", "", "It has two lines."]):
        s = p.slides.add_slide(p.slide_layouts[6])
        tf = s.shapes.add_textbox(6600000, 50000, 2400000, 400000).text_frame; tf.text = "slide_id: new"; tf.add_paragraph().text = "layout: text_left_image_right_subtitle"
        s.shapes.add_textbox(450000, 400000, 6000000, 300000).text_frame.text = "My Safety Guide"
        tf = s.shapes.add_textbox(450000, 800000, 5000000, 4000000).text_frame; tf.text = body[0]
        for l in body[1:]: tf.add_paragraph().text = l
        s.shapes.add_picture(io.BytesIO(PNG), 5800000, 1200000, 2800000, 1800000)._element.nvPicPr.cNvPr.set("descr", "Image ID: 563108023125")
if FIT:  # 16 lines at the grade 4+ size (ends near 68 of 75), 20 at the grade 1-3 size
    para = "People in this town have looked after the old garden for many years, and every spring they plant new trees, clean the paths, and paint the benches together. "
    s = p.slides.add_slide(p.slide_layouts[6])
    tf = s.shapes.add_textbox(6600000, 50000, 2400000, 400000).text_frame; tf.text = "slide_id: new"; tf.add_paragraph().text = "layout: text_block"
    body = ["Read the text and pay attention to the words in bold.", "", "The Garden", (para * 2 + "Everyone is proud.").strip(), (para * 2 + "Everyone is proud.").strip(), (para * 3).strip()[:440]]
    tf = s.shapes.add_textbox(450000, 500000, 8200000, 4300000).text_frame; tf.text = body[0]
    for l in body[1:]: tf.add_paragraph().text = l
if NUMS:  # deck-numbers.pptx (v1.36.2): typed numbers with a plain line between them (G3 T2 S02 slide 28 built "1., 1.")
    lines = ["Practice saying these rules.", "1. Student A: Stop!", "Student B: Wait for the light.", "2. Student A: Be careful!", "Student B: Wear your helmet."]
    s = p.slides.add_slide(p.slide_layouts[6])
    tf = s.shapes.add_textbox(6600000, 50000, 2400000, 400000).text_frame; tf.text = "slide_id: new"; tf.add_paragraph().text = "layout: text_block"
    tf = s.shapes.add_textbox(450000, 600000, 8300000, 3500000).text_frame; tf.text = lines[0]
    for l in lines[1:]: tf.add_paragraph().text = l
    slide(["slide_id: new"] + [l.replace("Student", "Pupil") for l in lines])
if QALT:  # deck-question-alt.pptx (v1.36.1): question pictures whose alt text gives the asset ID, no @GRAPHIC_NOTE typed
    def qpic(s, alt, x=Inches(6.5)):
        s.shapes.add_picture(io.BytesIO(PNG), x, Inches(0.5), Inches(1.5), Inches(1.5))._element.nvPicPr.cNvPr.set("descr", alt)
    qpic(slide(["question_id: new06", "question_role: practice"], body=["type: frq", "language: en", "@STEM", "What is this?", "@ANSWER", "A cube"]), "Image ID: 762192570730")
    slide(["question_id: new07.1", "question_role: practice"], body=["type: frq", "language: en", "@STATEMENT", "Look at the shapes.", "@STEM", "Name the first shape.", "@ANSWER", "A cube"])
    qpic(slide(["question_id: new07.2", "question_role: practice"], body=["@STEM", "Name the second shape.", "@ANSWER", "A sphere"]), "Pictogram ID: 434194363657")
    slide(["question_id: new08.1", "question_role: practice"], body=["type: frq", "language: en", "@STATEMENT", "Look at the box.", "@STEM", "What colour is it?", "@ANSWER", "Red"])
    qpic(slide(["question_id: new08.2", "question_role: practice"], body=["@STEM", "What is inside?", "@ANSWER", "A ball"]), "Screenshot.png")
slide(["slide_title: Recap", "layout: recap", "In today's session, we covered the following:", "1. Shapes have faces."] if LAYOUTS else ["slide_title: Recap", "Shapes have faces."])
if TWO:
    slide(["section_id: 555566667777", "section_title: Other shapes"])
    slide(["slide_id: new", "Some shapes roll.", "A sphere rolls."])
slide(["slide_title: Thank you!"])
args = [a for a in sys.argv[1:] if a not in ("--two", "--more", "--update", "--new", "--unknown", "--cards", "--audio", "--report", "--grid", "--reuse", "--listen", "--layouts", "--columns", "--cells", "--blank-lines", "--parts", "--graphic-layout", "--beside", "--question-alt", "--numbers", "--long-text", "--fit", "--bold")]
p.save(args[0] if args else ("deck-two.pptx" if TWO else "deck-bold.pptx" if BOLD else "deck-fit.pptx" if FIT else "deck-long-text.pptx" if LONG else "deck-numbers.pptx" if NUMS else "deck-question-alt.pptx" if QALT else "deck-more.pptx" if MORE else "deck-parts.pptx" if PARTS else "deck-beside.pptx" if BESIDE else "deck-update.pptx" if UPD else "deck-new.pptx" if NEW else "deck-graphic-layout.pptx" if GLAY else "deck-unknown.pptx" if UNK else "deck-cards.pptx" if CARDS else "deck-audio.pptx" if AUDIO else "deck-report.pptx" if REPORT else "deck-grid.pptx" if GRID else "deck-reuse.pptx" if REUSE else "deck-listen.pptx" if LISTEN else "deck-layouts.pptx" if LAYOUTS else "deck-blank-lines.pptx" if BLANKS else "deck-cells.pptx" if CELLS else "deck-columns.pptx" if COLUMNS else "deck.pptx"))
