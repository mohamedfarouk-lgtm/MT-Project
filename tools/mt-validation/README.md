# MT Session Validation (standalone)

Validates finished MT session ZIP archives (`{session_id}_mt.zip`) against the MT Session XML Validation Rules, including **section API cross-checks** aligned with the Metasession Markup Tool.

## Requirements

- Python 3.10+
- `pip install -r requirements.txt` (see that file for the full package list)
- **Homebrew:** not required for this package (no `poppler` / `ffmpeg` / etc.)

## Setup

1. Install dependencies: `pip install -r requirements.txt`
2. Place MT ZIP files in `data/input/` as `{12-digit-session-id}_mt.zip`.

QMS and metasession API keys are **not** stored in this project. `qms_api.py` reads them from the environment variables `QMS_API_KEY` and `METASESSION_API_KEY`. Without them, use `--no-api`.

## Usage

```bash
# One session (compact output)
python validate_mt.py 204135473418

# One session (verbose, all steps)
python validate_mt.py 204135473418 -v

# All ZIPs in data/input/
python validate_mt.py all

# Offline XML/ZIP checks only (skip section + question API steps)
python validate_mt.py 204135473418 --no-api
```

## Validation steps

| Step | What it checks |
|------|----------------|
| 1–2 | `<metasession>` attributes and title. Season is validated from the Metasession API `course_type` (Full Curriculum / Final Revision / Foundation) + grade + term, not the XML `metasession_type`. |
| 3a | `<slide_group>` wrappers (`slide_group_id`, `pages`, child slides) |
| 3–4 | Slide structure (category/role, required attrs) |
| 5 | `<section>` XML structure |
| **5b** | **Section API validation** (see below) |
| **5c** | **Session content rules**: 1–4 sections; regular-section worksheet-count bounds (1=20–40, 2=15–25, 3=10–20, 4=10–15); ≥2 `example` and ≥2 `interactive_example` live slides per regular section; question_id uniqueness; Rule 40/60 MCQ share (regular, API on, with grade 10–12 / ICT exemptions) |
| 6–11 | Slide/question rules, worksheets, exams, thank-you |
| 12 | QMS question API (existence, metadata, types) |
| 13 | ZIP tex/pdf pairs + session PDF page count |

These match the Metasession Markup Tool (`mt_tool`) validations exactly; the shared logic lives in `validate_mt.py`, `section_validation.py`, and `session_content_rules.py`.

### Skipping-validations permissions

Approved skips are read from the `skipping_validations` Google Sheet (same as `mt_tool`). Supported tags: `questionless_section`, `free_worksheet_question_count`, `no_examples`, `no_interactive_examples`, `mcq_free_percentage`, `extra_regular_sections`. If the sheet cannot be read or contains an unknown tag, validation hard-fails.

This requires Google Sheets OAuth: `credentials.json` (and generated `token_sheet.json`) are read from `MT_SECRETS_DIR` (default `~/mt-secrets`), outside the project. Never put them beside `validate_mt.py`. Google client packages are included in `requirements.txt`.

### Triage CSV reports

Each `all` run writes lean filterable CSVs to `data/temp/reports/`:

- `issues.csv` — one row per validation issue (`auto_fixable`, suggested action; filter in Excel/Sheets for auto-fixable vs manual).
- `sessions.csv` — one row per session with status, type, grade, pages, and issue counts by category.

(No separate auto_fixable/manual/permissions/summary TXT files.)

### Step 5b — Section API validation (from MMT)

For each `<section>` in the XML:

1. **Coverage** — session has sections; live question slides have `section_id`.
2. **Section titles** — XML `<section_title>` must exactly match QMS `/sections/{id}` `section_title`.
3. **Metadata cross-check** — section API fields vs metasession admin API (subject, grade, term, country, language).
4. **Question membership** — live slide + worksheet question base IDs must match `section.question_ids` exactly.
   - Skipped when `section_type="revision"` or `section_type="foundation"`.

Detailed per-section results are written to:

`data/temp/reports/sections_validation_results.txt`

Batch runs also produce:

`data/temp/reports/validation_summary_YYYYMMDD_HHMMSS.txt`

## Files

| File | Role |
|------|------|
| `requirements.txt` | Python deps (`pip install -r`); no Homebrew packages required |
| `validate_mt.py` | Main CLI and XML/ZIP validation engine |
| `section_validation.py` | Section API validation (ported from MMT) |
| `session_content_rules.py` | Step 5c session content rules (ported from MMT) |
| `session_permissions.py` | skipping_validations permission loader |
| `qms_api.py` | QMS section + metasession API clients |
| `data/input/` | Input `{id}_mt.zip` archives |
| `data/temp/reports/` | Validation reports |

## Notes for the quality team

- This package is **self-contained** — no dependency on the Metasession Markup Tool repo.
- Step 5b requires network access to `qms-api.nagwa.com` and `admin.classes.nagwa.com`.
- `metasession_type="Full Curriculum"` is the Regular-equivalent produced XML value and is accepted in season/section rules (same as MMT).
