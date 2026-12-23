# Edit questions from the preview: design

Date: 2026-12-23. Asked by Mohamed. Status: **waiting for Mohamed's approval**. Nothing is built.

## Why

Mohamed looks through "Preview all slides" before Export and notices a typo, a wrong word or a wrong question type. Today the fix means editing the deck or leaving for another tool. He wants to fix the question where he sees it. He also asked to add questions and to delete a question fully from a section.

## Goals

1. Change a published question's wording from the preview or from Check & edit slides, in single and batch runs. Same ID; pictures and audio untouched.
2. Change its type, same ID.
3. Remove a question from the session; open it in QMS for full deletion.
4. Add a question to the session.
5. Export never runs with a fix that is unsent, unpublished or not yet in the session.

**Not goals:** writing into the deck by itself; changing pictures or audio; Arabic sessions (the Session tool doesn't offer the edit there); deleting from QMS ourselves.
**Must never happen:** Export with the old text after the tool said "fixed"; another person's waiting edit sent along with ours; a session losing data because we refreshed it.

## What was tested live (2026-12-23, question 412107193280, session 715147432592, original put back)

| Fact | Consequence |
|---|---|
| The Session tool's calls work: `GET / PUT / DELETE /new-session/{sid}/question-updates/{qid}`, `POST …/send {questionIds}`, `POST …/jobs/{job}/poll` | Use them; no JSON zip of our own |
| `poll` says `completed` while QMS still has the job **Unpublished**; `GET question-updates` then already returns the unpublished text | Neither proves a fix is live |
| After Publish in QMS the question's package (`/questions-update-clone-convert-tool/api/questions/package/{id}`) changed after a few seconds up to about 70 s | The package is the proof; wait for it, up to 3 minutes |
| MCQ → STRING with the same ID was accepted and published, and back | Type change works for this pair; the other five types are tried live before release |
| The draft keeps the old type until `sections/refresh-from-qms` (`apply: true`) | Refresh after the package is live |
| Export readiness compares with a copy renewed only by that refresh. Refreshing too early leaves a “type mismatch” that doesn't clear | Order: publish → package live → refresh |
| The refresh **removed the section's `worksheet.worksheetId`** (in `sections` and `meta.sections`) | Save it before, put it back after, check |
| The refresh also corrects part types in that section and adds `changedInQmsAtUtc` markers | Expected; not an error |

## Approaches

1. **Edit in our tool, on the Session tool's own calls (picked by Mohamed as "1").** One place to work, small build, their stale check. Depends on calls that can change with a release.
2. **Edit the deck, then "Update from deck".** Deck and QMS stay the same, but every typo means leaving the preview, and the full question text must be in the deck.
3. **Only point people to the Session tool's Edit question.** No build, but it says "completed" before publishing, keeps the old type in the session, and can't be reached from the preview or a batch.

## What the person sees

- **The question as it really is.** Today the preview shows the deck's text whenever the package has no PDF, and the test question's package holds only JSON, so after a fix it would still show the old word. Question pages will use the Session tool's own preview (`/api/questions/{id}/preview`, which showed the new text in the test), marked "not published yet" until the package matches; the deck's text only if that fails.
- **Preview all slides:** an **Edit** button on each question page. It opens the question in Check & edit slides in the main tab.
- **Check & edit slides:** questions appear in the list between the slides, in session order.

```
 Question 12 · Practice · 412107193280
 Type  [Multiple choice ▾]
 Text  [Choose the correct answer. / I drink ___ milk every day.]
  ( ) an    ( ) a    (•) some
 [Save changes]  [Discard]  [Remove from session]  [Open in QMS]
```

- After saving: "Edited, not sent". A bar shows **Send 2 fixes to QMS**.
- Then: Sent → Waiting for you to publish → Checking QMS → In the session. Only the last one counts as done.
- At the end, a list with a Copy button: slide number, question ID, old text → new text, so the deck can be corrected. A rebuild from an uncorrected deck brings back a removed question, misses an added one, and sends the old text again where the slide says `question_status: update`; the list says so.

## How it works

**Wording.** The form edits only the text between tags; markup, blanks, pictures, audio and explanations it doesn't show stay as they are. Texts stored twice change together: MCQ / MRQ choices and `correct_answer`; short answers' `acceptable_answers` and `guidelines`; gap keys, ordering items and matching pairs and their `correct_answer`. The explanation is shown, so it can be corrected too. If the question has audio or a voice-over, a warning says the sound is not changed and may no longer match. A question it can't show safely (formulas, tables, unknown types) opens with "Edit this one in the Session tool" instead. Its ID is remembered, and before Export its text there is compared with the package: the Session tool's waiting list is empty again once it says "completed", published or not.

**Type.** Any of the seven types we use can become any other (Mohamed, 2026-12-23: all the types). These seven are all that the exported packages on Mohamed's computer hold:

| Type | What the person fills in | Checked before saving |
|---|---|---|
| Multiple choice (`mcq`) | Choices, the correct one | Exactly one correct |
| Choose two (`mrq`) | Choices, the correct ones | Exactly two correct |
| Short written answer (`string`) | Accepted answers | At least one |
| Open written answer (`frq`) | Model answer(s) | At least one |
| Gap fill (`gap`) | The text with `___` for each gap, the words in order, extra words | As many words as gaps |
| Ordering (`ordering`) | The items in the right order, one per line; the tool shuffles them | At least three; the shuffled order is not the right one |
| Matching (`matching`) | Pairs, left and right; the tool shuffles the right side | At least two pairs |

  The question text can be rewritten while changing the type (an ordering question needs another instruction than a multiple choice), with `___` for a blank. Its pictures and audio stay in it. Answers already there are carried over where they fit (the correct choice becomes the accepted answer). Empty or repeated items are refused. New answers are text only: matching a word to a new picture still goes through the Session tool. Input, counting, opinion, group choice and puzzle questions are not used in our packages and open in the Session tool's editor. In a multi-part question only the chosen part changes; the number of parts stays. The section rules run again on the result (the share of multiple choice changes). A line says that every session using this question gets the change, and that another draft may then need its section refreshed.

**Send.** Save with the question's `baseSha`; if QMS changed meanwhile, show it and ask. Send only the IDs edited here. One checkpoint before sending, as for all live steps.

**Publish.** As updates work today: Tampermonkey publishes after the person's OK; the extension opens the job and waits.

**Finish, in this order, per section:**
1. Wait until the package's whole content equals what was sent.
2. Read the draft; keep each section's worksheet ID.
3. Refresh the section; put the worksheet ID back; read again and compare: item order, question IDs, roles, slides, sections and worksheet IDs must be the same, otherwise stop and say what changed.
4. Ask export readiness; no "type mismatch" may name the question.

**Before Export** (single and batch): if a fix is not "In the session", Export stops and names the question. The state is kept in this browser per session, so a reload doesn't lose it. Fixes waiting in the Session tool from someone else are named, not sent.

**Remove from session.** Takes the question (all its parts) out of the draft after showing it in full. First shows what the section rules would say (15–25 practice questions, two examples). Undo until the window closes. QMS is not changed. The removal is recorded for the session, so **Continue** doesn't add the question again (today it would). **Open in QMS** is for deleting it fully, by a person whose account has the delete role; the text says it can't be undone and that other sessions may use the question (we can't check that).

**Add a question.** "Add after this one": section, role, type and content in the same form. Goes through the existing new-question path (Questions tool → QMS → publish → section check → add to the session after the chosen item). It is recorded for the session too: today Continue would refuse a draft with a question the deck doesn't have.

## Fixed on the way

- The existing check for `question_status: update` compares only the question text and section. A change of type, choices or answer looks published at once. It will compare the whole content, ignoring the order of choices (the Questions tool shuffles them). When such a question is then fixed in the preview, the fix becomes the expected content, and the older update job is never published again over it.
- Continue already refreshes sections, so it can drop the worksheet ID too. Same protection there. The ID is written into the exported package (`worksheet_id`, seen in three packages); whether Export makes a new one when it is missing is not known. S05, S06 and S07 all have theirs.

## Build order

1. **v1.41.0**: wording and type, Export stop, the two fixes above.
2. **v1.42.0**: remove from session, open in QMS.
3. **v1.43.0**: add a question.

Each is usable alone. v1.40.0 can be committed and pushed before any of them.

## Tests

- The simulated Session tool gets the behaviour in the table above: "completed" before publishing, slow package, refresh that drops the worksheet ID, readiness copy.
- Must fail without the feature: Export after an unsent, unpublished or not yet refreshed fix; refreshing too early; the preview still showing the old text; an older update job published over a fix; another person's edit sent; worksheet ID lost; correct answer out of step with its choice.
- Normal builds unchanged against the previous version (`compare-old.sh`).
- Live, each with Mohamed's OK: one wording fix from the preview in a waiting batch, **then the exported MT package is opened and must hold the new wording** (not tested yet: which text Export writes); one question taken through all seven types and back to the original; remove and undo.

## My calls, to correct if wrong

- The seven types we use are in the type menu; the types never seen in our packages are not.
- Deck corrections are listed, not written into the deck.
- Removing only affects the session; full deletion happens in QMS.
