# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught, including a check that failed and then passed when run again. If a review finding isn't fixed yet, tell the person.
2. Compare with what went wrong before: « Seen once » below, and `git log` on main, where the « CI fix » and « review fixes » commits say what broke.
3. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Then take it off « Seen once ».
4. Add a mistake that is new to « Seen once », in one line with the name of the change.
5. Remove anything out of date.
6. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Seen once

- dark-mode: an end-to-end test that opens nine pages came close to the 30 s limit, and went over it on a busy computer (`e2e/theme.spec.ts`).
- dark-mode: a new file in `frontend/src/lib/` was missing from the code layout in `docs/spec.md`.
