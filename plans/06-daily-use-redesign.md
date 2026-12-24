# Plan 06: Redesign for daily use (QA-02-c)

The status is in the [plan 05 table](05-validation-delivery.md). This file holds the brief, the decisions and the handoff.

## Brief

The user asked for a web app that is good enough to use every day, with a free hand to add and remove features, plus the design of a phone app and scripts to test everything. The unchanged official backend and the money rules in `AGENTS.md` still apply.

Three jobs come first: add a transaction in seconds, see how the month is going, and sort what is still open.

## What was wrong

- Pages followed the API, not the work: raw field names, "journal", "group ID", "residual" and long explanations on screen.
- Adding a transaction took a full page and many fields. Nothing was remembered, and nothing could be undone.
- Reports, analysis and search were separate pages for one question. The chosen month was lost between pages.
- Several looks side by side, and most forms always open under the lists.

## Decisions

| Decision | Reason |
| --- | --- |
| One set of parts (`src/components/kit`, `src/styles/kit.css`) on every page | One look, less code |
| Add from anywhere (`N`), last account and category filled in, undo after saving | The most frequent task |
| One transactions page with search, filters, categories in the list and changes to many at once | Replaces search and the bulk pages |
| One month switch that moves along between pages | Same question, next page |
| Insights replaces reports and analysis | One place for "where did it go" |
| Statement check on each account | Covers GAP-02 with the API: it marks transactions as checked. It does **not** post a correcting transaction; a missing one is added by hand |
| Two-factor, passwords, tokens and notification channels link to Firefly | The backend owns them |
| Preferences reduced to the accounts shown on the overview | The rest did nothing in this app |
| Forms open in a dialog, or from the bottom on a phone | The list stays in sight |
| No automatic retry of a change | A request that seemed to fail may have arrived |

Removed: the component showcase, `/api/search`, `/api/autocomplete`, the separate reports and search pages (old links lead to the new ones) and unused helpers.

## Handoff

Owner/session: Claude Code (Opus 5.6) | claimed UTC: 2026-12-23 | updated UTC: 2026-12-23 23:39:00 UTC

Status and scope: all pages, dev scripts, tests and the phone design are complete. In review until the user has used it with their own data.

Changed: `src/**`, `tests/**`, `scripts/dev/**`, `docs/TESTING.md`, `docs/mobile/**`, `README.md`, `package.json` scripts, `.dockerignore`.

Checks, on Linux with Node 26.13 and Docker, all with `npm run check`:

- versions, plans, types, lint, formatting, build, production smoke and browser tests pass;
- 105 unit tests pass;
- 20 end-to-end tests pass against the official `fireflyiii/core:version-6.7.9` with demo data. They include accessibility checks of 14 pages in light and dark.
- Every page was looked at in screenshots, desktop and phone.

Tests: the old browser specs described the removed interface. They were replaced by `tests/connect.spec.ts` and `tests/e2e/`. `tests/integration/` is unchanged and was not run again.

Inventory: no states changed. The rows still describe API coverage; UI rows that name removed pages need a review against the new pages.

Image: built for amd64, started against the demo backend, and pushed to the private registry as `registry.resources.lan/adampisula/firefly-iii-ui` with the tags `6.7.9-frontend.0.1.0` and `latest`. The registry held no image of this app before. Replaced on 2026-12-24 by a build with working attachments, search by payee and note, and re-adding after a delete (`sha256:504f127e…`); all 22 end-to-end tests passed against that image.

Not checked: a real installation with a large history, Safari and Firefox, physical phones, a screen reader, OAuth sign-in, the assistant with a real provider, and webhooks being delivered.

Next action: the user connects the new image to their own Firefly and reports what gets in the way. After that, decide on the open questions in [the phone design](../docs/mobile/README.md).
