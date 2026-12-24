# Checks

Use the pinned Node/npm versions from `.nvmrc` and `package.json`.

## Every day

A disposable, unmodified Firefly III 6.7.9 with a year of made-up data runs next to the app in Docker. It listens on `127.0.0.1:8099` only, and has nothing to do with a real installation.

| Command                                            | What it does                                                                                                                                            |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev:stack`                                | Starts the backend, fills it once, and runs the app on http://127.0.0.1:3000                                                                            |
| `npm run check`                                    | Everything that must be green: versions, plans, types, lint, formatting, unit, build, smoke, browser and end-to-end. Add `-- --fast` for the quick ones |
| `npm run test:e2e`                                 | Builds the app and drives it in a browser against the backend. Add `-- --no-build` or `-- -g "goal"`                                                    |
| `npm run shots`                                    | Screenshots of every page (desktop and phone) in `.data/dev/`, and reports errors and sideways scrolling                                                |
| `npm run stack:up`, `stack:down`, `stack:wipe`     | Start, stop, or delete the backend and its data                                                                                                         |
| `npm run stack:status`, `stack:logs`, `stack:seed` | State, log, and demo data                                                                                                                               |
| `npm run stack:token`                              | Prints the token to connect with by hand. Do not share or commit it                                                                                     |

`npm run check` also covers the phone app's types and unit tests once `npm ci` has run in `mobile/`. How to try it on an emulator is in [mobile/README.md](../mobile/README.md).

Tests make records that start with `E2E` and remove them again; a run that was cut off is cleaned up by the next one.

## One by one

```sh
npm ci
npm run check:version
npm run validate:plans
npm run lint
npm run format:check
npm run typecheck
npm run test:unit
npm run build
npm run test:smoke:production
npx playwright install chromium
npm run test:browser
```

- `validate:plans` checks the planning files and inventory, not the application.
- `test:unit` covers versions, money, dates, periods, forms, API payloads and the assistant's tools.
- `test:smoke:production` starts the built app and fetches the first page, all its files and `/api/health`.
- `test:browser` runs the built app without a backend: connecting, blocked pages, accessibility and narrow screens. Build first.
- `test:e2e` covers the real work: adding, editing, splitting, sorting and undoing transactions; budgets, subscriptions, goals, recurring, rules, accounts and the statement check; accessibility in light and dark.

CI runs all of these except `test:e2e`, which needs Docker.

A separate image-test runner is guarded by `FIREFLY_IMAGE_INTEGRATION=1` and accepts only a local HTTP `/api/v1` URL, for example `FIREFLY_IMAGE_INTEGRATION=1 FIREFLY_TEST_BASE_URL=http://127.0.0.1:8089/api/v1 FIREFLY_TEST_PAT=<disposable local PAT> npm run test:integration:firefly`. It never starts an image or provisions credentials. `tests/integration/` verifies the official-image version/user contract, the FND-06 onboarding API composition and the FND-08-b contract probes (safe GET surfaces, webhook feature state, the `currencies.cer` defect, split-preserving updates and search pager links) against the isolated container, cleaning up the accounts and transactions it creates. Do not treat fixture results as runtime verification. Do not run destructive operations or tests against production data.

To exercise the full Next handler path against the isolated container, start the app with `FRONTEND_PUBLIC_URL=http://127.0.0.1:3200 BACKEND_PUBLIC_URL=http://127.0.0.1:8089 BACKEND_INTERNAL_API_URL=http://127.0.0.1:8089/api/v1 SESSION_SECRET=<local-only> npm run dev -- --hostname 127.0.0.1 --port 3200`, connect a disposable PAT through `POST /api/auth/session`, then use `GET/POST /api/onboarding`. Delete the disposable accounts afterwards. The Compose example is separately syntax-checked with `docker compose --env-file .env.example -f compose.example.yml config --quiet`.
