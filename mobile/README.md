# Firefly for the phone

A phone app for Firefly III 6.7.9, for Android and iPhone. It talks straight to your Firefly; there is no server of its own. What it looks like and why is in [docs/mobile](../docs/mobile/README.md).

## Install it on an Android phone

```sh
npm ci
npm run build:apk        # makes dist/firefly-0.1.0.apk
adb install dist/firefly-0.1.0.apk
```

Or copy the file to the phone and open it there. You need Java 17 or newer and the Android SDK.

The first build makes a signing key in `.signing/`, which stays out of Git. **Keep a copy of that folder.** Android only installs an update with the same key; without it you have to remove the app first.

In the app, enter the address of Firefly itself (not of the web app) and one of these:

- **An access token**: in Firefly under Options → Profile → OAuth → Personal Access Tokens.
- **The browser**: in Firefly, make an OAuth client that is _not_ confidential, with `fireflyphone://signed-in` as the redirect address, and enter its client ID.

## iPhone

The code is shared, but an iPhone app can only be built on a Mac with Xcode (`npm run ios`) or with Expo's build service, and needs an Apple developer account to stay installed. **It has not been built or tried on an iPhone yet.**

## Work on it

| Command                              | What it does                                                             |
| ------------------------------------ | ------------------------------------------------------------------------ |
| `npm start`, then `npm run android`  | Runs the app and reloads it when a file changes                          |
| `npm test`                           | Checks the calculations and that no page opens without a sign-in         |
| `npm run typecheck`                  | Checks the types                                                         |
| `npm run build:apk -- --emulator`    | Builds an app that also runs on an emulator                              |
| `npm run test:device`                | Walks through the installed app on an emulator, against the demo Firefly |
| `npm run test:device -- add offline` | Only these walks                                                         |

The device test needs `npm run stack:up` in the web project and an emulator; set `ANDROID_SERIAL` when it is not `emulator-5580`. It clears the app on that device, so do not point it at your own phone.

## How it is put together

- `src/app` holds the pages, by address. `src/screens` holds what is not a page of its own, `src/ui` the building blocks, `src/lib` everything without a look.
- Amounts, dates, and everything that reads or writes Firefly comes from the web app in `../src`. A fix there counts for both.
- The sign-in is kept in the phone's own safe storage (Keystore or Keychain). Saved figures are on the phone too, and go when you disconnect.
- Nothing is sent twice by itself. A payment without a connection waits under Today until you send it.
