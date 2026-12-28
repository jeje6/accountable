# Plan: dark mode

Build what `docs/changes/dark-mode/intent.md` asks for, as `docs/spec.md` describes it (R-MODE-1 to R-MODE-6, and section 6 for the colors). Where this file repeats the spec, the spec wins. No new dependencies: React, Lucide, Vitest and Playwright cover everything. The backend doesn't change.

## Files that change

All paths are in `frontend/` unless they start with `docs/` or `e2e/`.

**New**

| File | What it does |
|---|---|
| `src/lib/theme.ts` | The current mode, `toggleTheme()` and a `useTheme()` hook, built on `useSyncExternalStore` like `toast.tsx`. It reads the starting mode from `<html data-theme>`, and saves a change under the key `accountable-theme` (`light` or `dark`). A failed save is ignored |
| `src/components/ThemeToggle.tsx` | The button: moon and « Mode sombre », or sun and « Mode clair », with a tooltip and a label for screen readers |
| `src/lib/theme.test.ts`, `src/components/theme-toggle.test.tsx`, `src/styles/tokens.test.ts` | Unit tests, listed in Proof |
| `e2e/theme.spec.ts` | End-to-end tests, listed in Proof |
| `docs/changes/dark-mode/*.png` | `dashboard-light`, `dashboard-dark`, `pipeline-light`, `pipeline-dark` |

**Changed: colors**

| File | What changes |
|---|---|
| `src/styles/tokens.css` | The new tokens of the spec, the dark values under `:root[data-theme='dark']`, `color-scheme` for each mode, and the page background on `:root` |
| `src/styles/base.css`, `src/features/dashboard/dashboard.css`, `src/features/pipeline/pipeline.css` | Every written-out color becomes a token. Text on a bright block takes `--on-bright` instead of inheriting `--ink` |
| `src/features/dashboard/charts.tsx` | Grid lines, tooltip cursors and the white outline of the dots become tokens |

**Changed: the button and startup**

| File | What changes |
|---|---|
| `index.html` | A short inline script in `<head>` sets `data-theme` from `localStorage`, and a `<link>` loads `tokens.css` before the first paint |
| `src/main.tsx` | No longer imports `tokens.css`, which `index.html` now loads |
| `src/components/Sidebar.tsx`, `src/styles/base.css` | One button for every width: at the bottom of the sidebar, and at the right of the « Accountable » line below 768 px. The sidebar is on every page, whatever the page is doing, so no page needs to change |

**Changed: documents**

- `docs/spec.md`: two corrections found while planning, made in phase 1 (see there).
- `docs/STATUS.md`: dark mode in the summary, and where the choice is kept.

## Order of work

Each phase ends with its tests and `npm run check:quick` passing, so work can stop between phases.

**Phase 1. Move every color into tokens, with light mode unchanged**

1. Before touching anything, seed a test database and take reference screenshots in light mode, at 1440, 1024 and 390 px: the eight kinds of page, plus an open form with an open menu, a delete dialog, a message and a chart tooltip. They stay in a temporary folder, outside the project.
2. Correct two points in `docs/spec.md`:
   - `--ink-faint` in dark mode goes from 20 % to 18 %. It is also the hover background of table cards on narrow screens, where secondary text falls just under 4.5:1 at 20 %.
   - Add `--card-raised`, for a pipeline card on hover or being dragged: `#F0F4F5` in light mode (no change) and Midnight in dark mode, because shadows don't show there. The phone's tab bar uses `--raised` for the same reason.
3. Add the tokens to `tokens.css` with their light values only, then replace the written-out colors in the CSS files and `charts.tsx`.
4. Give `--on-bright` to everything that sits on a bright block and inherits `--ink` today: primary buttons, the active section, key figure tiles, the chosen status filter, the Qualifié and Client badges, stage-change icons and the tick of a checked box. Quiet buttons keep `--ink`. Négociation uses `--negotiation`; messages and chart tooltips use `--message`. The « + » button's hover on column headers stays the same in both modes.
5. Write `tokens.test.ts` for the light values and the "no color outside `tokens.css`" rule.

Done when: new screenshots match the references pixel for pixel, and the unit tests pass.

**Phase 2. Dark values**

1. Add the dark values, `color-scheme` and the 60 % overlay.
2. Extend `tokens.test.ts` with the dark contrast checks.
3. Set `data-theme="dark"` by hand in the browser and look at every page, form, menu, dialog, message and chart.

Done when: everything is readable by eye in dark mode, and the light screenshots still match.

**Phase 3. The button and the saved choice**

1. `theme.ts` and its tests, then `ThemeToggle.tsx` and its tests.
2. The inline script and the `tokens.css` link in `index.html`. Check the order of the styles in `npm run dev` and in `npm run build`: the breakpoints in `base.css` must still override `--sidebar`.
3. The button in the sidebar: icon and label, then icon alone at 1 279 px and below.
4. Below 768 px, the icon at the right of the « Accountable » line. That line keeps its height of 42 px, which the pipeline's height counts on.

Done when: the button works at 1440, 1024 and 360 px, on every page.

**Phase 4. End-to-end tests, screenshots and documents**

1. Write `e2e/theme.spec.ts`.
2. Save the four screenshots at 1440 px wide, with the sample data freshly seeded in a test database.
3. Update `docs/STATUS.md`, and read `docs/spec.md` once more against what was built.
4. Run `npm run check`.

Done when: every item in Proof passes.

## Risks

| Risk | What we do about it |
|---|---|
| **Light mode changes by accident.** Phase 1 touches most of the CSS | It adds no feature, and its screenshots must match the references. Both sets are taken on the same day, because the sample data follows the date |
| **Pale text on a bright block.** Many elements inherit `--ink`, which becomes Sea Mist in dark mode. One forgotten element is unreadable | The list in phase 1, step 4, and an end-to-end test that measures the contrast of the text really shown |
| **A white flash at startup.** In `npm run dev`, Vite adds the styles from JavaScript, so the first paint has none | `index.html` sets the mode and loads `tokens.css` itself, before the app |
| **The button on phones.** A button large enough for a finger (40 px) could make the « Accountable » line taller and push the pipeline down | The button is placed without adding to the line's height. An end-to-end test checks this at 360 px |
| **Black surfaces merge.** Shadows don't show on black | `--raised` for menus and the tab bar, `--card-raised` for cards, and a lighter overlay than the panels |
| **White text on Cerulean and Raspberry stays under 4.5:1** (3.96 and 3.62), as in light mode today | Accepted: these blocks keep their colors. The contrast tests name these two exceptions, so no others can slip in |
| **`docs/STANDARDS.md` is empty**, though every change must follow it | To fill in or restore before the review. Until then, follow the existing code: comments in French, small files, the ESLint and Prettier rules |

## Proof

**Unit tests (Vitest)**

`src/styles/tokens.test.ts`
- The light values are the ones in the spec.
- Every color token that changes with the mode has a dark value.
- In dark mode, `--ink`, `--ink-muted` and the `-text` tokens reach 4.5:1 on each background they are used on, hover included.
- `--on-bright` and `--on-deep` reach 4.5:1 on their blocks, except white on Cerulean and on Raspberry, hover included.
- No CSS or TypeScript file in `src/` other than `tokens.css` contains a written-out color.

`src/lib/theme.test.ts`
- The mode is light with no `data-theme`, and dark when it says so.
- Switching updates `data-theme` and `localStorage`, there and back.
- If `localStorage` refuses to save, switching still works.

`src/components/theme-toggle.test.tsx`
- The name goes from « Mode sombre » to « Mode clair » after a click, and also with the keyboard.
- The button is there on the dashboard, on « Page introuvable », and on a record page that is loading or has failed.

**End-to-end tests (Playwright, `e2e/theme.spec.ts`)**

- The app opens in light mode, even when the device asks for dark.
- The button switches to dark mode, and the choice is still there after a reload and on each of the five sections. Switching back to light is remembered too.
- The saved mode is on `<html>`, with the dark background, before the app's own script runs.
- With `localStorage` blocked, the app opens in light mode and the button works.
- The button is visible at 1440, 1024, 768 and 360 px on every page. At 360 px, it is on the « Accountable » line, which is still 42 px high, and in dark mode nothing leaves the screen.
- In dark mode, all visible text on every page, in an open form with its menu, in a delete dialog and in a message reaches 4.5:1 against what is behind it, with the two exceptions above.
- In dark mode, the chart grid, axis labels and tooltip use the dark tokens.

The existing end-to-end tests pass unchanged. They run in light mode and already check some exact colors.

**By hand**

- Light mode matches the reference screenshots, apart from the button.
- Every page is looked at in both modes in a real browser (R-QA-5), with a card dragged on the board.
- The four screenshots are in `docs/changes/dark-mode/`.
- `npm run check` passes.
