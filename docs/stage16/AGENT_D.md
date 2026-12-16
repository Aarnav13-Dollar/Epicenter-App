# Stage 16, Agent D: Ask Epicenter (item 9)

Branch `stage-16-d`. Migrations 0070 and 0071. Dev/demo database only.

## What was built
- **Student tab "Ask Epicenter"** at `/student/ask`, second in the student sidebar. It has starter prompts, answers that stream in, source chips (each one a link), suggested next steps (links only), History (a side panel at 1280 px and wider, a centred dialog below that), "New chat", and a live region. It works at 390 px: the composer is pinned with safe-area padding and nothing scrolls sideways.
- **Route handler** `POST /api/ask` streams NDJSON (`meta`, then `delta` chunks, then `done`). It is a route, not a server action. Every read and write uses `createClient()`, the student's own RLS-scoped client. Data comes from `buildStudentContext(db, id, "student")` plus `student_grades`, `tasks`, `applications`, shared notes, `university_profiles` (through `loadUniversities`) and approved `opportunities`.
- **Order of checks:** (1) safety detection, (2) `isGhostwritingRequest`, (3) rules-based intent routing, then records, then a templated answer. Gemini runs only after that, only when `aiEnabled("student_chat")` is true, and only to reword an answer that already has records. Safety, refusal and "not found" replies are never sent to the model.
- **Grounding:** every number and month in the model's text must appear in the records or the templated answer. The text is also dropped if it looks like an essay, is written in the first person, or runs too long (`rejectWording`). If any check fails, the templated answer is used. Each Gemini call is logged with `logAiAction` (feature `student_chat`), including rejected ones. AI-reworded answers carry `AiBadge`.
- **Streaming with Gemini on:** the whole answer is checked first and then streamed out. A grounding check can't run on half an answer, so the model's own token stream is never shown.
- **Help knowledge base:** 19 short Markdown articles in `packages/ai/help/`. 13 cover the app's real pages and labels; 6 are general application guides (reach/target/safety, personal statement coaching, references, predicted grades, UCAS and Common App, early decision). `node packages/ai/scripts/build-help.mjs` builds `packages/ai/src/chat-help.generated.ts`, so nothing is read from disk at runtime. A unit test fails if the generated file is out of date.
- **Code:** pure logic is in `packages/ai/src/chat-*.ts` (flat files, because a shared test reads `src/` without recursing) and `student-chat.ts`. App code is in `apps/web/lib/ask/`. The UI is `components/ask/ask-chat.tsx`, and the counsellor view is `components/counsellor/safety-chats.tsx`.

## Safety (the students are minors)
- Detection is rules only (`chat-safety.ts`) and conservative. It has two levels: `urgent` (self-harm, suicide, abuse, feeling unsafe) and `concern` (stress, anxiety, low mood, bullying and similar). **Negation is deliberately not handled**, so "I'm not suicidal" still counts as a safety case. A stressed student will sometimes be flagged; I chose that over missing a real case.
- When a message is a safety case, the student gets a fixed supportive reply. It points them to their counsellor (by name, when RLS allows reading it) and a trusted adult, and shows the support card. It tells the student that their counsellor can see this conversation. No AI is called. The message never counts towards the daily limit and is never refused.
- **The conversation is flagged in the database.** A trigger on the `kind = 'safety'` message sets the flag. No update or delete policies exist, so nobody can unflag, edit or delete a conversation. A trigger in 0071 notifies the assigned counsellor once when a conversation is first flagged, and again if it later turns urgent. The notification contains no message text.
- **Counsellor view:** a card on the student's Overview, "Ask Epicenter: safety conversations", lists flagged conversations with a level pill and the full transcript (collapsed). RLS lets staff (own caseload, or the head) read flagged conversations only. Unflagged chats stay private to the student. The card does not render when nothing is flagged.
- **Private notes:** the assistant reads notes only through the student's client (RLS), and the student bundle also filters notes to shared and family explicitly. Tests prove that a private note never appears.
- **Essays:** `isGhostwritingRequest` runs before any routing. The refusal explains what the assistant can do instead and links to the roadmap.
- **Actions:** the assistant can't change anything. Suggestions ("Add it to your list?", "Add one to your plan?", "Open your roadmap") are links into the existing flows.

## Database
- **0070 `student_chat`:** adds `chat_conversations` and `chat_messages`. Messages have a role (`student`/`assistant`), a kind, `safety_level`, sources and suggestions as JSON, and `ai_used`. CHECKs tie kind to role and safety level to kind. RLS policies `cc_*`/`cm_*`: students insert and select only their own rows, and only a user with the student role can insert. Staff can select flagged conversations only (`my_caseload_ids()`, `is_head()`). Admins and parents can see none.
- **Daily limit:** 30 questions per student per IST day, defined once in `chat_daily_limit()`. A BEFORE INSERT trigger enforces it, with a per-student advisory lock so two parallel requests can't both pass. `chat_requests_left()` (SECURITY INVOKER) drives the "N questions left today" line. The route also checks the limit up front so it doesn't open an empty conversation, but the trigger is what enforces it.
- **0071 `chat_safety_notify`:** the trigger that sends the counsellor notification.
- Trigger functions have EXECUTE revoked. The security advisor shows no new findings from 0070 or 0071.
- Students can't delete their own chats. If they could, they could also hide a flagged case. This is recorded as a question below.

## With Gemini off (the default in this run)
Every answer is the templated one. The page shows "AI answers are temporarily limited. I'm answering from your own records and Epicenter's help guides." No live Gemini call was made in development or in any test.

## Fixtures
`packages/db/tests/seed_stage16d_fixtures.sql` is idempotent and was applied with `execute_sql`. Password: `Test-Passw0rd!`.
- `s16d-student1` (`16d…01`, Grade 12): grades, roadmap tasks, a Warwick and LSE shortlist, one shared note, and one private canary note (`PRIVATE-16D-CANARY`).
- `s16d-student2` (`…02`): another student's private note and shortlist entry.
- `s16d-limit` (`…05`): used only for the limit tests. It ends each test day at the limit.
- Counsellors `s16d-counsellor1` (`…03`, student1) and `s16d-counsellor2` (`…04`).
- Chat rows can't be deleted by users. Between development runs I cleared student1's conversations with SQL (my fixtures only).
- No demo account was touched. No demo data was added.

## Tests
- Unit, `apps/web/lib/ask/ask.test.ts` (65 tests): safety detection (urgent, concern, ordinary messages including "safety school" and "I'm down to 3"), intent routing, university aliases, help search, help KB sync, grounding (invented number or month), `rejectWording`, Gemini wording with `generate` mocked (kept and rejected), composed answers (safety, essay refusal, missing SAT score, unknown university, university facts with a missing field, help), templates, and NDJSON chunking and reading. Full suite: **447 of 447**.
- Integration, `tests/integration/test/stage16d.test.ts`: **7 of 7**. Covers other students' data, the private note, the flag, counsellor visibility (flagged only, own caseload, the head), the notification and its content, no unflagging or deleting, write rules, and the daily limit with the safety exemption.
- E2E, `tests/e2e/tests/ask-epicenter.spec.ts`, port 3114: **5 of 5**. Covers streaming (the answer is seen part-written), source chips, focus and the live region, "not in my data", essay refusal, no private note, the unknown university, university facts, history, the safety path with the counsellor card (flagged only), the limit, and 390 px (composer pinned, no sideways scroll, History dialog centred).
- Screenshots in `/private/tmp/claude-501/s16-d/` at 1440 and 390 px.
- `tsc`, `next lint` and the production build are clean.

## Shared files edited
- `components/student/student-sidebar.tsx`: one nav item and one icon import.
- `app/counsellor/students/[id]/page.tsx`: one import and one `<Suspense>` slot.
- `packages/ai/src/index.ts`: one `export * from "./student-chat"` line.
- `apps/web/tsconfig.json` was rewritten by `next build` (`.next-e2e` types). I reverted it and did not commit it.

## Limits
- Routing is keyword rules. Unusual phrasings fall through to "I couldn't find that…", which is safe but sometimes unhelpful. There is no follow-up context: each message is routed on its own.
- University answers cover the fields Epicenter holds. A missing field is stated, never guessed.
- Opportunity matching is simple word overlap on approved, unexpired rows.
- The student layout has no mobile navigation (this was already the case), so on a phone the tab is reachable by URL only.
- The grounding check covers digits and month names. It does not catch a model changing a non-numeric fact, such as a different university name. The prompt forbids that, and the templated answer is shown whenever the model is off.

## Open questions
1. **Support contact (Indus to fill):** `apps/web/lib/ask/support-contact.ts`, `SUPPORT_CONTACT`, has placeholders for the school's wellbeing contact. Until `confirmed` is set to true, the card says the school's contact will appear and asks the student to speak to their counsellor or a teacher. It also shows 112 (India emergency) and Tele-MANAS 14416. Indus should confirm both numbers.
2. Should counsellors acknowledge or close a flagged case? Today a flag is permanent, and there is no follow-up state.
3. Should the head or a designated safeguarding lead also be notified for `urgent` cases? Today only the assigned counsellor is notified, though the head can read the cases.
4. Is the 30-a-day limit right? It is one constant in `chat_daily_limit()`, plus `DAILY_LIMIT` in `lib/ask/answers.ts`.
5. Should students be able to delete chats? Today they can't, so a flagged case can't be hidden.
6. Safety detection is a heuristic and English only. The school's safeguarding lead should review the patterns.
