# Firefly for the phone: design

Status: built in [`mobile/`](../../mobile/README.md) and tried on Android; not yet built for iPhone. It has the same limits as the web app: the official Firefly III 6.7.9 API and no changes to the backend. This page says what it should be like and why.

- `design/build.mjs` writes the 15 screens in `design/project/` (390 × 844). Change that file, then run `node docs/mobile/design/build.mjs`.
- The amounts and names in the screens are samples.

## What the phone is for

1. **Add a payment within a few seconds**, standing at the till.
2. **See what is left to spend** without opening anything else.
3. **Sort what is still open**: no category, over a limit, bill coming up.

Everything else is there, one level deeper. Rare settings (currencies, export, webhooks, users) open the web app.

## Navigation

Four tabs and one button: **Today, Activity, + , Plan, Accounts**.

| Screen                               | Holds                                                                          | Web page                              |
| ------------------------------------ | ------------------------------------------------------------------------------ | ------------------------------------- |
| Today                                | Left to spend, per day, what needs you, latest                                 | Overview                              |
| Activity                             | Search, filters, transactions by day                                           | Transactions                          |
| Add                                  | Keypad first, then payee, account, date, category                              | Add transaction                       |
| Plan                                 | Budgets, Bills, Goals                                                          | Budgets, Subscriptions, Savings goals |
| Accounts                             | Net worth, balances, statement check                                           | Accounts, Check statement             |
| Settings and tools (from the avatar) | Insights, rules, recurring, categories and tags, files, this phone, connection | Insights, Organise, Settings          |

## Behaviour

- **Add** opens with the keypad ready. Choosing a payee fills in the account and category used last time. Saving shows "Saved" with Undo for a few seconds.
- **Activity**: tap a row to open it, swipe left to delete (with Undo), swipe right to choose a category, hold to select several. Each swipe is also a button on the transaction itself.
- **Statement check** can only be finished when the difference is zero, as on the web.
- **Hide amounts**: tap the total. Amounts are always hidden in the app switcher.
- **No connection**: the last figures stay readable, with their time. A new payment waits on the phone as a draft. It is never sent automatically, because a request that seemed to fail may have arrived. "Review and send" first looks for the same payment in Firefly.
- **Reminders** for bills are made on the phone from the due dates; no server is needed.

## Look

|                   | Dark                  | Light                 |
| ----------------- | --------------------- | --------------------- |
| Background        | `#0b110e`             | `#f3f6f4`             |
| Card / raised     | `#151d19` / `#1e2923` | `#ffffff` / `#e9efec` |
| Text / quiet text | `#f3f7f5` / `#a3b5ac` | `#0a0f0d` / `#53635b` |
| Accent            | `#6ee0a1`             | `#137a50`             |
| Watch / over      | `#f0c062` / `#ff9b85` | `#855600` / `#b3402b` |

- Urbanist, with figures of equal width. Titles 30, amounts 34 to 60, rows 16, small text 13. Text follows the phone's text size.
- Cards have radius 20 and no blur: cheap to draw and calm to read. Buttons are at least 44 high, list rows at least 52.
- Green means "good" or "this is the button". Amber and coral always come with words.
- Every icon button has a name for screen readers. An amount is read as one phrase, for example "minus 38 euros 20, Fresh Market".

## Decisions made while building

- **Expo (React Native) with TypeScript**, one code base for Android and iPhone. Money, dates and everything that reads or writes Firefly comes from the web app's `src`.
- The phone talks straight to Firefly's `/api/v1`, with OAuth (public client, PKCE) in the system browser or a personal access token. The sign-in is in Keychain or Keystore. The lock with face, finger or phone code can be turned on in the settings.
- The same rules as the web app: amounts as decimal text, never add up different currencies, send all parts of a split when editing, check for Firefly 6.7.9 before showing anything.
- Home servers often have no certificate, so a plain `http://` address is allowed, with a warning first.
- Bill reminders carry no amounts, because they show on a locked screen.

Not on the phone: the assistant, a home screen widget, and the rare settings, which open the web app.
