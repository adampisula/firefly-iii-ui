# Plan 07: Phone app (QA-02-d)

The status is in the [plan 05 table](05-validation-delivery.md).

## Brief

The user asked for the phone app from [the design](../docs/mobile/README.md) to be built. Official, unchanged Firefly III 6.7.9; same money rules as the web app.

## Handoff

**Built.** `mobile/` is an Expo (React Native) app with every page from the design: Today, Activity, Add, Plan, Accounts, statement check, insights, rules, recurring, categories and tags, files, settings. How to run, build and test it is in [mobile/README.md](../mobile/README.md); the decisions are in [docs/mobile](../docs/mobile/README.md).

**Shared with the web app.** The phone imports money, dates and everything that reads or writes Firefly from `src/`. For that, these moved out of server-only files: `src/lib/api/errors.ts`, `src/features/entry/{options,writes,last}.ts`, `src/features/recurrences/lookup.ts`. A change there needs both type checks; `npm run check` runs both.

**Faults found in the web app and fixed there:**

- Attaching a file never worked: Firefly wants the bare file as the request body, not a form.
- Searching by payee or note found nothing, because Firefly's plain search only looks at descriptions. Words are now also looked for in payees and notes (`searchQueries`, `mergeSearches`). Until everything is fetched, the total can count a payment twice.
- Adding a payment again after deleting it was refused as a duplicate, because Firefly also compares with deleted ones (`storeEntry`).

**Checked.** Unit tests in `mobile/tests`; the walks in `mobile/scripts/device-test.mjs` against the release build on an Android 17 emulator and the official 6.7.9 image; by hand: lock, reminders, an expired sign-in, light and dark, large text.

**Not done:** building or trying it on an iPhone (needs a Mac), a real phone, a camera photo. The assistant and a home screen widget are left out on purpose.

**Watch out:** `mobile/.signing/` holds the Android signing key and is not in Git. Without it, installed apps cannot be updated. Raising `targetSdk` to 37 brings a permission question for addresses on the home network.
