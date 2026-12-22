# Status

The MVP in `docs/spec.md` is built, following `docs/plan.md`: dashboard, organizations, contacts, deals, pipeline, timelines and follow-ups, all in French.

## Run it

You need Node.js 24 or later (`node -v`) and [uv](https://docs.astral.sh/uv/). With nvm: `nvm install 24`, then `nvm use 24` in each new terminal.

1. `npm install`, the first time only.
2. `npm run dev`, then open http://localhost:5173. The first start creates the database with the sample data. Ctrl+C stops everything.

- **`npm run seed` erases everything you entered**, without asking, and puts the sample data back. It works while the app is running: reload the page afterwards.
- Your data is in `data/accountable.db`, which git ignores. Copy that file to back it up, with the app stopped.
- The app uses ports 8000 and 5173, and stops with an error if one is taken.

## Test it

`npm test` runs the three suites and fails if any test fails. Each also runs alone: `npm run test:backend`, `npm run test:frontend`, `npm run test:e2e`.

The end-to-end tests need Google Chrome: `npx playwright install chrome` (asks for the sudo password on Linux). They use ports 8001, 8002 and 5174 and their own database in the system's temporary folder, never yours.

## Good to know

- The layout adapts from 360 px wide up. The breakpoints are 1 279, 1 139, 1 023 and 767 px, at the end of `base.css`, `dashboard.css` and `pipeline.css`.
- The monthly charts use the close date, and winning a deal does not change it. A deal won today with a close date next month shows in the charts next month.
- There is no migration tool: a change to the tables means reseeding, which loses what was entered. Add migrations before anyone keeps real data.
- `--sea-green-text` is `#048563`, slightly darker than the spec's `#048A67`, and muted text is Midnight at 72 % instead of 65 %, so that small text passes WCAG AA.
