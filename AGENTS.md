# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first: it describes the whole product as it stands today, and it's the reference for what the product does.

- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far, and how to run and test the app
- `docs/REVIEW.md`: how changes are reviewed
- `docs/STANDARDS.md`: the standards every change must follow
- `docs/IMPROVE.md`: how to improve the harness. Follow it at Deploy, after the review fixes and before the merge
- `docs/changes/<branch name>/`: one folder for each change, with its `intent.md` (what we want and why) and `plan.md` (how to build it)

Only read the folder of the current change, the one named after the current git branch. The other folders are history, and may no longer match the product.

A change updates `docs/spec.md` on its own branch, so that the spec still describes the whole product once the change is merged.

## Commands

- `npm run dev`: start the app
- `npm run check`: run every check: formatting, lint, complexity, types, secrets, then `npm test`. It fails if any of them fails. Run it before calling a piece of work done, and fix what it finds without weakening a rule: if a rule doesn't suit the project, ask first. It needs gitleaks and Google Chrome (see `docs/STATUS.md`)
- `npm run check:quick`: the same without the end-to-end tests, to use while working
- `npm run format`: fix the formatting
- `npm test`: run all the unit tests (backend, frontend), with at least 80% coverage each, and the end-to-end tests. It stops and fails as soon as a suite fails
- `npm run seed`: erase the user's data and put the sample data back. Never run it without asking

Update `docs/STATUS.md` when you finish a piece of work

## Tests

A test waits for what it's about to read or click: a chart is drawn after the text around it, and a card slides after a drop. Use `findBy…`, `waitFor` or `expect.poll`, or wait until the element is still, never a fixed delay. A test that passes alone can still fail on a busy computer or in CI.
