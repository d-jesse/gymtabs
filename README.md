# GymTabs

An iPhone workout tracker with **a tab for every gym you train at**. Each gym has its own
equipment list and its own workout templates, so your garage setup and your commercial gym
never get mixed up. Tap a template, tap **Start workout**, and log sets.

Built with Expo (React Native) + TypeScript. Accounts and sync run on Supabase.

## Features

- **Gym tabs** — one tab per gym, each with its own color, equipment and templates.
- **370+ built-in lifts** across 12 muscle groups, searchable and filterable by muscle and by
  what the selected gym actually has. Add your own custom exercises.
- **Templates** — target sets, reps and an optional timed break per exercise. One tap to start.
- **Live workout logging** — weight × reps per set, pre-filled from the last time you did that
  lift (preferring the same gym). Add/remove sets and exercises on the fly.
- **Optional rest timer** between sets, with ±15s, skip, and a notification when the break ends
  while the phone is locked.
- **History and stats** — every session, per-exercise history, heaviest set, estimated 1RM.
- **Accounts** — email + password or Sign in with Apple. Offline-first: everything works without
  a connection (or without an account at all) and syncs when it can.
- lb / kg, light / dark mode, data export, in-app account deletion.

## Run it

```bash
npm install
npx expo start
```

Scan the QR code with the iPhone camera to open it in [Expo Go](https://expo.dev/go). With no
backend configured the app runs in local-only mode, which is enough to try every tracking
feature. Sign in with Apple and lock-screen rest alerts need a development or TestFlight build
(see below).

```bash
npm test           # unit tests (workout logic, sync merge, exercise library)
npm run typecheck
npm run lint
```

## Turn on accounts and sync

1. Create a project at [supabase.com](https://supabase.com).
2. SQL Editor → paste [`supabase/schema.sql`](supabase/schema.sql) → Run.
3. Authentication → Emails → edit the **Confirm signup** and **Reset password** templates so
   they show the code instead of a link, e.g. `Your GymTabs code is {{ .Token }}`.
   (The app verifies 6-digit codes in-app, so no deep links are needed.)
4. Authentication → Providers → **Apple** → enable, and add the bundle ID
   `com.djesse.gymtabs` under *Client IDs*.
5. `cp .env.example .env.local` and fill in the project URL and anon key.

## Build and ship

No Xcode required — builds run on EAS.

```bash
npm i -g eas-cli && eas login
eas build --profile development --platform ios   # dev build for your own phone
eas build --profile production --platform ios    # App Store build
eas submit --platform ios                        # upload to App Store Connect
```

Set the two `EXPO_PUBLIC_SUPABASE_*` values as EAS environment variables for the production
profile. See [`docs/APP_STORE.md`](docs/APP_STORE.md) for the full submission checklist.

## Project layout

```
src/app/            screens (Expo Router)
  (tabs)/           Workout · History · Exercises · Settings
  workout.tsx       live workout + rest timer
  template/[id]     template editor
  gym.tsx           gym editor
  auth.tsx          sign in / sign up / reset
src/store/          zustand store (persisted) and auth
src/lib/            workout logic, sync engine, rest timer, theme
src/data/           exercise library, legal text
supabase/schema.sql database, row-level security, account deletion
docs/               privacy policy, terms, App Store checklist
tests/              unit tests
```

### How sync works

Every gym, template, workout and custom exercise is a row in one `records` table
(`user_id, id, kind, data jsonb`). The client keeps a `dirty` flag per record, pulls rows
changed since its last cursor, merges last-write-wins, then pushes its dirty rows. Deletes are
tombstones so they propagate. Row-level security restricts every row to its owner, and a
trigger stops a stale device from overwriting a newer edit.

## License

Copyright © 2026 d-jesse. All rights reserved. The source is published for reference; it is not
licensed for reuse, redistribution or republication.
