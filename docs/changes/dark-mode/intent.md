# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

- **On wider screens (768 px and up):** the toggle is at the bottom of the sidebar, with an icon and a label, or the icon alone when the sidebar shrinks to 88 px.
- **Below 768 px:** the toggle is an icon at the right of the « Accountable » line at the top of the screen, since the menu is a tab bar there.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- Large blocks of color (key figure tiles, pipeline column headers) keep the same brand colors and the same text color in dark mode.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A new layout for phones. The current one stays as it is, apart from the toggle, and works in dark mode.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
