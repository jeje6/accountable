# Plan: build the Accountable MVP

Build what `docs/spec.md` describes, on the `mvp` branch. This file adds what the spec leaves open; where it repeats the spec, the spec wins. IDs such as R-PIPE-4 refer to the spec. The look follows `docs/mockups/mockup-3-journee.html` and the brand skill in `.claude/skills/brand/`. Each phase ends with its tests passing, so work can stop and resume between phases.

## Files that change

Everything is new except the last group.

**Root**
- `package.json`, `package-lock.json`: npm workspace `frontend`, Node `>=24`, `concurrently`, `wait-on`, `@playwright/test`
- `pyproject.toml`, `uv.lock`: Python 3.12, FastAPI, Uvicorn, SQLAlchemy, tzdata; pytest and httpx for tests. pytest looks in `backend/tests` with `backend` on its path
- `playwright.config.ts`: installed Google Chrome, one worker, starts both servers on test ports

**Backend, `backend/app/`**
- `db.py`: engine, four tables, `PRAGMA foreign_keys = ON` and a 5-second busy timeout on every connection. The default path is worked out from the file's own location, not the current folder
- `rules.py`: stages, usual probabilities, lateness, totals, funnel, 12-month window. Pure functions that take "today" as an argument
- `schemas.py`: request and response models, French validation messages
- `services.py`: every write that touches several rows, each in one transaction. An addition to the spec's file list, so the routers share one version of each rule
- `routers/`: `organizations`, `contacts`, `deals`, `activities`, `pipeline`, `dashboard`
- `seed.py`: sample data relative to today; also the `npm run seed` command
- `main.py`: app, `/api/health`, error handlers, first-start seeding
- `backend/tests/`: listed in Proof

**Frontend, `frontend/`**
- `vite.config.ts` (proxies `/api`), `tsconfig.json`, `index.html` with `lang="fr"`
- `src/styles/tokens.css`: colors, type and spacing from section 6 of the spec
- `src/lib/`: `api.ts` (typed client), `format.ts` (every formatter and French label), `parse.ts` (French dates and amounts typed in forms), `search.ts`, `board.ts` (optimistic move and totals)
- `src/components/`: sidebar, page header, data table, side sheet, confirm dialog, toast, badges, timeline, date input, money input, record pickers
- `src/features/`: `dashboard`, `organizations`, `contacts`, `deals`, `pipeline`, `activities`, each with its pages, forms and queries

**Tests across the app:** `e2e/*.spec.ts`, `e2e/helpers.ts`

**Changed:** `docs/STATUS.md` (how to run, what is done), `AGENTS.md` (test command). `README.md` stays as it is.

## Order of work

**Phase 0. Prepare the computer**
1. Install Node 24 or later. This computer has Node 20, and React Router, Vitest and `concurrently` refuse it.
2. Install Google Chrome with `npx playwright install chrome`. It asks for the sudo password, so the user runs it. Phases 1 to 3 can go ahead without it.

**Phase 1. Skeleton**
1. Install current versions and keep the lock files. Checked on npm on 22/12/2026, they accept each other: React 19.3, React Router 8, Vite 8, Vitest 5, TanStack Query 5, TanStack Table 9, Recharts 3, dnd-kit core 6 with sortable 10, Zod 4. Several are recent major versions: read their current documentation before using them.
2. `npm run dev`: `concurrently` starts the backend on 127.0.0.1:8000 and, once `wait-on` sees `/api/health`, the frontend on localhost:5173. Fixed ports, a clear failure if one is taken, both stop on Ctrl+C.
3. `npm run seed`: `uv run --directory backend python -m app.seed`.
4. `npm test`: backend, then frontend, then end-to-end, chained with `&&` so any failure fails the command. Also `test:backend`, `test:frontend` and `test:e2e`.
5. An empty French page with the sidebar and the bundled fonts, and one trivial test per suite.
- Done when: after `npm install`, all three commands work from a fresh clone. `uv` installs Python packages by itself on first use.

**Phase 2. Data and rules**
1. Tables, then `rules.py` with its unit tests.
2. `services.py`, with these choices:
   - A stage change from the edit form or stage selector puts the deal at the top of its new column. A drag uses the index given, counted after the card is taken out of its old place. Columns are renumbered after every move, stage change and delete.
   - Saving a deal without a probability means "usual if the stage changed, otherwise unchanged". A probability that is sent always wins.
   - A deal's contact must belong to its organization when either one changes. An unchanged contact who has since moved is accepted (Concern 7).
   - Changing a deal's main contact does not relink past activities.
   - Deleting an organization follows R-DEL-1 to the letter, including activities its contacts have on another organization's deal. That other deal stays, with no contact. The counts include all of this.
   - Organization names are compared in Python, because SQLite ignores case only for unaccented letters.
   - Sums are made in whole cents times percent and rounded once at the end, in the backend and in `board.ts`, so both show the same total.
3. Seed: 12 organizations, 40 contacts, 50 deals (about 25 won), about 220 activities. It empties and refills the tables in one transaction and never deletes the file, so it works while the app runs. The app seeds only when the tables do not exist yet, so a user who deletes everything keeps an empty app.
- Done when: rule, service and seed tests pass, and `npm run seed` resets the data.

**Phase 3. API**
1. Organizations, contacts and deals, with their delete-impact endpoints; then activities and follow-ups; then move and pipeline; then dashboard.
2. Shared conventions:
   - JSON names in `snake_case`; amounts in dollars; dates `YYYY-MM-DD`; timestamps in UTC ending in `Z`.
   - Errors: `{message, fields}`, where `fields` maps a field name to its French message and is empty when it does not apply.
   - Create and update return the saved record; delete returns 204.
   - A deal always carries `organization` and `contact` as `{id, name}`, `expected_revenue` and `is_late`. A follow-up carries `follow_up_status`: `overdue`, `today`, `upcoming` or `done`. The browser never works these out itself.
   - Table rows carry their counts: an organization has `contact_count`, `open_deal_count` and `open_value`.
   - `delete-impact` returns `contacts`, `deals`, `activities` and `unlinked_deals`, with 0 where a count does not apply.
   - `/pipeline` returns `stages` (each with `stage`, `count`, `value`, `expected_revenue`, `deals`) and `open` (`count`, `value`, `expected_revenue`). `move` returns the same thing.
   - `/dashboard` returns `today`, `open`, `won_this_month` (`count`, `value`), `late_deals` (`count`, `value`), `overdue_follow_ups`, `months` (12 of `month`, `count`, `value`), `funnel` (5 of `stage`, `count`, `value`), `by_stage` (4 of `stage`, `value`, `expected_revenue`), `follow_ups` (`overdue`, `today`, `week`, `later`) and `recent_activity` (10).
   - "This week" means tomorrow to seven days from today, both included.
- Done when: every endpoint in section 4 of the spec has tests, including its errors.

**Phase 4. Tables, forms and record pages**
1. Shared parts first: `format.ts`, `parse.ts`, data table, side sheet, confirm dialog, toasts.
2. Organizations from end to end, as the pattern for the rest; then contacts with the status filter; then deals.
   - Text columns sort in French order, so « Épicerie » sits with E. Empty values go last.
   - In the deal form, choosing a stage shows its usual probability. The form sends a probability only if the user typed one after choosing the stage.
   - Changing the organization in the deal form clears a contact who does not work there.
3. Record pages, timeline, activity form and follow-ups. After any write, refresh every query except the pipeline during a drag: the data is small, and nothing can be forgotten.
- Done when: every record can be added, found, sorted, edited and deleted in the browser.

**Phase 5. Pipeline**
1. Columns, cards and totals at the mockup's sizes, without dragging.
2. Dragging between columns, within a column and into an empty one, by mouse.
3. The optimistic update: cancel running pipeline requests, keep a copy, apply `board.ts`, then use the server's reply. On refusal, restore the copy and show a message. Moves are sent one at a time, in order.
4. Dragging by keyboard, with dnd-kit's instructions and announcements translated into French. Then the « + » button in each column.
- Done when: a dropped card is in the same place after a refresh, including after several quick moves.

**Phase 6. Dashboard**
1. The three-column grid, key figures and follow-ups panel, refreshed each time the page opens.
2. Line, bar and stacked bar charts with Recharts, animation off. The funnel is five plain bars with widths in percent, as in the mockup. Every chart also has a text version for screen readers.
3. Recent activity.
- Done when: figures match the API, and all panel edges line up at 1 280, 1 440 and 1 920 px.

**Phase 7. Finish**
1. Complete the end-to-end tests and run them all.
2. Compare each screen with the mockup and the brand at 1 280 × 800 and 1 440 × 900, and fix differences. The mockup shows 10 won deals and the seed has about 25, so the figures will differ.
3. Go through the nine success criteria by hand, then update `docs/STATUS.md` and `AGENTS.md`.

## Risks

**What this could break**
- **The user's own data.** There is no app to break yet, so this is the main thing at stake. `npm run seed` erases everything by design and asks nothing; `docs/STATUS.md` must say so. Tests refuse to start if their database path is `data/accountable.db`.
- **A table change after first use.** With no migration tool, a later change to the tables means reseeding, which loses entries. Settle the tables in phase 2; add migrations before anyone keeps real data.
- **The course repo.** New root files sit beside the course material. Nothing in `course/`, `community_contributions/` or `README.md` is touched.

**The riskiest step: phase 5, step 3**
- Exact drop positions, scrolling columns, the optimistic update and the server's reply can fight each other. A card that jumps back, or a wrong place after a refresh, breaks success criterion 4.
- To limit it: the board works without dragging first, the move maths is a pure tested function, the server's order is final, and moves are queued.
- If sortable columns prove unreliable, keep dnd-kit and show an insertion line instead of moving the other cards during the drag. The requirements still hold.

**Other risks**
- **A won deal can be missing from the charts.** Charts use the close date, and winning a deal does not change it (R-DEAL-7). A deal won today with a close date in January counts nowhere until January. This follows the intent, but will look like a bug. Built as specified: the user chose to keep the rule, with no reminder to check the close date.
- **The edit form can undo the probability rule.** A form that always sends the old probability would stop the usual one from applying. Hence the "send only if typed" rule in phase 4, tested in both suites.
- **Three ways to change a stage.** Drag, selector and edit form all go through one function in `services.py`, and each has a test.
- **Deletes can lose history.** Deletes run in one transaction, and the counts shown come from the same queries as the delete.
- **Dates break at the edges.** "Today" is always passed in. Tests cover 31 January, 1 January, 29 February, and a late-evening activity whose UTC date is the next day. The seed never dates a won deal after today, even on the 1st.
- **French numbers.** `Intl` uses special no-break spaces, and users type « 1 234,56 ». One module formats, one parses, and tests normalise spaces.
- **English text from libraries.** Validation messages, drag announcements and screen-reader labels are in English by default. Each is translated and checked.
- **Console warnings.** Charts drawn before their panel has a size, and requests sent before the backend is ready, both log messages and break R-QA-1. Hence `wait-on`, and charts drawn only once they have a width.
- **Alignment with real data.** Long names, long lists and visible scrollbars caused the mockup's defects. Fixed card height, reserved scrollbar space, and a size check with scrollbars shown.
- **Three operating systems.** No shell-specific scripts; variables for tests are set in `playwright.config.ts`. Only Linux (WSL) can be tested here; Mac and Windows stay unverified until someone runs them.
- **Limited memory.** This computer has about 3 GB, so end-to-end tests use one worker.

**Decided against**
- Reusing the mockup's code: its charts and dragging are hand-made, and the stack asks for libraries.
- Search and sorting on the server: a few hundred rows at most.
- A migration tool: no released data yet.
- Refreshing only the affected queries after each write: faster, but one forgotten query shows old figures.
- Letting the browser work out lateness or totals: two versions of a rule drift apart. The optimistic board total is the one exception.
- Fractional card positions, which avoid renumbering: harder to check, and columns are short.
- Building the dashboard first: it depends on every other part, so its figures could not be checked.
- Running end-to-end tests in parallel: each worker needs its own servers and database. Worth doing later if the tests are slow.

## Proof

`npm test` runs the three suites below and fails if any test fails. pytest uses a temporary database per test. End-to-end tests use their own file, reseeded before each spec file, with the backend on port 8001 and the frontend on 5174.

**Backend unit tests (pytest)**
- `test_rules.py`: usual probabilities; late deals (yesterday, today, closed stages); expected revenue and rounding; funnel leaves out Lost; 12-month window with empty months at 0; follow-up status
- `test_organizations.py`: create, read, update; unique name ignoring case, with « Épicerie » and « épicerie »; delete takes contacts, deals and activities, and frees another organization's deal from a deleted contact; impact counts equal what is deleted
- `test_contacts.py`: create, read, update; e-mail format; delete keeps deals and deal activities, removes the rest; impact counts
- `test_deals.py`: default and entered probability; stage change resets it, by edit and by move; a probability entered with the new stage wins; none sent and same stage leaves it alone; close date unchanged on Won or Lost; stage-change entry and its contact link; contact must match the organization, except one who has moved; delete takes activities and renumbers
- `test_move.py`: top, middle, bottom, up and down in the same column, empty column; positions renumbered 0 to n; same-column move keeps the probability and adds no entry; a failure halfway changes nothing
- `test_activities.py`: link to the main contact at that moment; a contact's activity linked to one of their deals; edit, delete, follow-up done and undone; 409 on stage-change entries, follow-up included
- `test_pipeline.py`: column totals; board totals count open deals only
- `test_dashboard.py`: each figure against a small known data set; follow-up groups, their limits and order; the 10 newest activities; a deal won with a close date this month appears, one closing next month does not
- `test_seed.py`: counts from the spec; same result for the same date; valid on the 1st, the 31st and 1 January; reseeding leaves no old rows; an emptied database is not reseeded at start
- `test_errors.py`: 404, 422 with French field messages, no stack trace in a response

**Frontend unit tests (Vitest)**
- `format.test.ts`: `1 234,56 $US`, `12,5 k$US`, `22/12/2026 14:30`, `75 %`, « déc. 26 », every label
- `parse.test.ts`: « 1 234,56 », « 1234.56 », `JJ/MM/AAAA`, impossible dates refused
- `search.test.ts`: ignores case and accents
- `board.test.ts`: the same moves as `test_move.py`, totals and rounding, and return to the previous state on refusal
- `data-table.test.tsx`: three-step sort, French order, default order, empty state
- `deal-form.test.tsx`: sends a probability only when typed after the stage; clears a contact from another organization

**End-to-end tests (Playwright, Google Chrome)**
- `start.spec.ts`: opens on the dashboard with sample data; the five sections load; no request leaves the computer
- `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts`: search, sort, add, edit, refresh, delete with the exact confirmation text; contact status filter; late deals marked; search and sort kept after a refresh
- `timeline.spec.ts`: log an activity on a deal, see it on the deal and its contact, edit it, delete it; stage-change entries have no edit or delete
- `pipeline.spec.ts`: drag to another column, within a column and into an empty one, then refresh; several quick moves; keyboard drag; totals change before the server replies; a refused move goes back with a message; add a deal from a column
- `dashboard.spec.ts`: a new follow-up appears and goes once done; a deal closing this month, marked won, changes the figures and both charts
- `layout.spec.ts`: at 1 280, 1 440 and 1 920 px with scrollbars shown, equal columns and cards, aligned panels, no cut-off text in key figures
- `persistence.spec.ts`: starts its own backend and database; changes survive a restart; reseeding restores the sample data
- Every end-to-end test also fails on any browser console error or warning, except the one expected from the refused move.

**Checked by hand**
- Each success criterion in `docs/intent.md`, in a real browser
- Each screen by eye against the mockup and the brand, with screenshots
- The app with the network off
