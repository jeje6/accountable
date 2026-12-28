# Status

Everything in `docs/spec.md` is built: dashboard, organizations, contacts, deals, pipeline, timelines and follow-ups, all in French, with a light mode and a dark mode.

## Run it

You need Node.js 24 or later (`node -v`) and [uv](https://docs.astral.sh/uv/). With nvm: `nvm install 24`, then `nvm use 24` in each new terminal.

1. `npm install`, the first time only.
2. `npm run dev`, then open http://localhost:5173. The first start creates the database with the sample data. Ctrl+C stops everything.

- **`npm run seed` erases everything you entered**, without asking, and puts the sample data back. It works while the app is running: reload the page afterwards.
- Your data is in `data/accountable.db`, which git ignores. Copy that file to back it up, with the app stopped.
- The app uses ports 8000 and 5173, and stops with an error if one is taken.

## Test it

`npm test` runs the three suites and fails if any test fails, or if the unit tests cover less than 80% of the backend or of the frontend (statements, branches, functions and lines). The frontend's detailed report is in `frontend/coverage/index.html`. Each also runs alone: `npm run test:backend`, `npm run test:frontend`, `npm run test:e2e`.

The end-to-end tests need Google Chrome: `npx playwright install chrome` (asks for the sudo password on Linux). They use ports 8001, 8002 and 5174 and their own database in the system's temporary folder, never yours.

## Check it

`npm run check` runs every check, even when one fails, then `npm test`. `npm run check:quick` leaves out the end-to-end tests. `npm run format` fixes the formatting. Each check also runs alone, such as `npm run check:lint`: see `package.json`.

| Check | Tool | Settings |
| --- | --- | --- |
| Formatting | Prettier, ruff format | `.prettierrc.json`, `pyproject.toml` |
| Lint, complexity of 15 at most | ESLint, ruff | `eslint.config.js`, `pyproject.toml` |
| Types | tsc, ty | `frontend/tsconfig.json`, `pyproject.toml` |
| Secrets, in the files and in the git history | gitleaks | `gitleaks-files.toml` |

- On GitHub, `.github/workflows/ci.yml` looks for secrets, then runs `npm run check`, on every push to any branch. If the end-to-end tests fail, the run's page has the Playwright report to download.
- gitleaks is the only tool that npm and uv don't install: `sudo apt install gitleaks`, `brew install gitleaks` or `winget install gitleaks`.
- gitleaks allows `.env` on the disk, where git ignores it, but reports it if it's ever committed.
- One exception to the recommended rules: `eslint.config.js` allows `role="cell"` on `<td>`, which the tables need on small screens.
- ESLint stays on version 9 because `eslint-plugin-jsx-a11y` doesn't support 10 yet. The root has TypeScript 6 only because `typescript-eslint` doesn't support 7 yet; the frontend is checked with its own TypeScript 7.

## Good to know

- The layout adapts from 360 px wide up. The breakpoints are 1 279, 1 139, 1 023 and 767 px, at the end of `base.css`, `dashboard.css` and `pipeline.css`.
- The monthly charts use the close date, and winning a deal does not change it. A deal won today with a close date next month shows in the charts next month.
- The light or dark choice is kept in the browser, in `localStorage` under `accountable-theme`, not in the database: `npm run seed` leaves it alone, and each browser has its own.
- Every color is in `frontend/src/styles/tokens.css`, for both modes, and a unit test fails if one is written anywhere else. `index.html` loads that file itself, with a short script that sets the saved mode, so a page opened in dark mode never flashes white.
- There is no migration tool: a change to the tables means reseeding, which loses what was entered. Add migrations before anyone keeps real data.
