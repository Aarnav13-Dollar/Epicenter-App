# University import

`import.mjs` reads a CSV, fetches each official page, keeps a fact only when its
evidence text is on that page, and writes idempotent SQL plus a JSON report. The
Stage 12 rule holds: **a null beats a guess.** Nothing is ever filled in by hand
or by AI.

```
node packages/db/seed/universities/import.mjs list.csv --sql list.sql --report list.report.json
```

Apply `list.sql` with the Supabase MCP `execute_sql` (in chunks if long) or psql.
Running it twice changes nothing.

## Template for counsellors

`template.csv` is for the list of universities Indus students applied to. For the
list itself only `university` and `country` are needed, one line each. Use the
name as it appears in Epicenter's university search if it is already there (the
match ignores case), so it is not added twice. Lines starting `#` are ignored.

## Columns

| Column | Meaning |
|---|---|
| `university` | Full name. Required. Natural key (case-insensitive). |
| `country` | Country, as in the search (e.g. `United Kingdom`, `United States`, `India`). Required. Used only for a new university. |
| `field` | Empty for "this university exists", or one fact (list below). |
| `value` | The fact. Numbers without commas or symbols. |
| `source_url` | Official `https://` page that states it. Not used for `website` (the value is the URL). |
| `evidence` | Text copied from that page, exactly. Several snippets: separate with ` \| `. Every snippet must be on the page. |
| `year` | Year the figure applies to (e.g. 2026). Required for every fact. |
| `note` | Optional qualifier shown with the source, e.g. `Economics BSc` or `Undergraduates only`. A note starting `Computed` marks a figure worked out from the page (e.g. admitted / applicants). |

## Fields

| `field` | `value` | Extra check |
|---|---|---|
| `website` | official home page URL | page loads (HTTP 200) |
| `city` | city name | the city is in the evidence |
| `school_type` | `public` or `private` | |
| `setting` | `urban`, `suburban` or `rural` | |
| `founded_year` | e.g. `1900` | the number is in the evidence |
| `enrolment` | total students, e.g. `28500` | the number is in the evidence |
| `acceptance_rate` | percent, e.g. `11.4` | the number is in the evidence (unless the note says Computed) |
| `international_pct` | percent | the number is in the evidence |
| `tuition_international` | currency and amount, e.g. `GBP 41900` | the amount is in the evidence |
| `student_faculty_ratio` | e.g. `10:1` | the number is in the evidence |
| `application_system` | e.g. `UCAS`, `Common App` | |
| `deadlines` | short text, e.g. `Regular Decision: 1 January` | |
| `typical_ib_requirement` | short text | |
| `typical_ib_points` | 24 to 45 | the number is in the evidence |
| `courses` | names separated by `;` | each name is on the page |

## What gets rejected

A fact is left null, with the reason in the report, when: the field is unknown,
the value is malformed, there is no year, the link is not `https://`, the page
does not return HTTP 200 (dead link, or the site refuses automated fetches:
these are never worked around), any evidence snippet is missing from the page,
or the figure is not in its own evidence. PDFs are not read, so a fact sourced
only from a PDF stays null.

## Output

- **SQL.** `universities` upsert on `lower(name)` (index from migration 0075;
  an existing row is never changed), then `university_profiles` upsert on
  `university_id` that sets only the verified columns, merges `sources`
  (`{column: {url, year, note}}`), and skips rows that would not change. A
  university with no verified fact gets only its name row: it appears in the
  search, without a profile.
- **Report.** For each university: every field either verified (value, url,
  year) or null with the reason (`not supplied` if the CSV had no line for it).

Fetching is polite: one request at a time, a pause between requests, a 30 s
timeout and an honest User-Agent that names no person.
