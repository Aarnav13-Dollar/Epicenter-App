# Opportunities data

- `data.mjs`: every global row, with `ev` (text that must be on the official page).
- `check.mjs`: re-fetches each page and keeps rows whose evidence is found.
  `node check.mjs` checks everything (writes `verified.json`); `node check.mjs --stage 16`
  checks only the Stage 16 additions (writes `verified-stage16.json`).
- `load.mjs`: loads `verified.json` as the Epicenter admin through RLS.
- `to-sql.mjs`: turns a verified JSON file into idempotent SQL instead, for when no
  admin login is at hand (`node to-sql.mjs verified-stage16.json out.sql`).
- `school-import.mjs`: the school's own clubs, CAS options and competitions.

## School activities (`school-template.csv`)

```
node packages/db/seed/opportunities/school-import.mjs indus.csv --sql indus.sql --report indus.report.json
```

Each row becomes a school-scoped opportunity (`scope = 'school'`, the pilot school,
approved, visible only to that school). Apply the SQL with `execute_sql`; running it
twice changes nothing. Rejected rows are listed with the reason and never patched.

| Column | Meaning |
|---|---|
| `title` | Required, 3 to 160 characters. With `organiser`, the natural key. |
| `organiser` | Default `Indus International School`. |
| `type` | `club` (default), `competition`, `olympiad`, `community_project`, `event`, `course`, `research`, `summer_school`, `essay_contest`, `internship`, `publication`. |
| `subjects` | One or more of `economics`, `business`, `computer_science`, `ai_engineering`, `engineering`, `political_science_sociology`, `psychology`, `biology_medicine`, separated by `;`. Required. |
| `vertical` | `academic`, `co_curricular`, `super_curricular`, `extracurricular`, `community_impact`. Default from the type. |
| `grades` | e.g. `11;12`. Default all of 9 to 12. |
| `effort_hours` | Whole hours over the year. Default 20 (our estimate). |
| `format` | `in_person` (default), `online`, `hybrid`. |
| `location` | Optional. |
| `cas` | `y` if it counts towards CAS. |
| `cost_type`, `cost_note` | `free` (default) or `paid`, and a note. |
| `description` | What a student does and gains. Shown on the card. |
| `source_url`, `evidence` | Optional. If a public page exists, its `https://` URL and text copied from it (` \| ` between snippets). The row is rejected if the page does not load or the text is not on it. |
| `deadline`, `event_date` | `YYYY-MM-DD`. **Only with a `source_url` whose evidence shows that date.** A row with a date and no such page is rejected: dates are never invented. Counsellors can add an internal date later in the app. |
