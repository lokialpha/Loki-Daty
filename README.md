# Loki - Daty

Offline-first life event tracker for birthdays, anniversaries, and custom important dates.

This repository is scaffolded for the MVP plan. It sets up the mobile stack, routes, project structure, and source boundaries without building the event logic yet.

## Stack

- Expo
- React Native
- TypeScript
- Expo Router
- Expo SQLite
- Expo Notifications
- React Hook Form
- Zod
- date-fns

## Status

- Project scaffold is ready.
- Routing structure is in place.
- SQLite bootstrap, repositories, date calculations, and CRUD screens are implemented.
- Default reminder planning assumes two local one-off notifications per enabled event.
- Local notification scheduling is wired for create, edit, and delete flows.
- Home and all-events screens read live data from SQLite.
- App startup now repairs missing reminder schedules and the settings screen exposes leap-day handling and reminder sync tools.

## Scripts

- `npm start`
- `npm run ios`
- `npm run android`
- `npm run web`
- `npm run typecheck`

## Demo Seed Data

Sample events are off by default so the app can stay truly empty after all user data is deleted.

If you want demo content during development, set `expo.extra.seedSampleData` to `true` in `app.json`. The seed path is still gated to development builds only.

## Structure

- `app/` route entrypoints and screens
- `src/components/` shared UI shell components
- `src/constants/` app constants and screen copy
- `src/db/` database config, schema, and repository contracts
- `src/features/events/` event domain types and form config
- `src/lib/dates/` date storage and recurrence rules
- `src/lib/notifications/` reminder defaults and notification planning
- `src/theme/` design tokens

## Product Decisions

1. Leap-day policy for Feb 29 birthdays and anniversaries
   Use March 1 in non-leap years
2. Reminder default behavior for new events
   Off by default until the user enables reminders
3. Reminder defaults when reminders are enabled
   Two local one-off notifications for the next occurrence
4. Reminder preset 1
   3 days before at 09:00 local time
5. Reminder preset 2
   1 day before at 22:00 local time

The `3 days before` time is currently scaffolded as `09:00 local` as a working assumption. If you want a different time, it is a small change before feature implementation starts.

## Next Build Step

Add export/import, richer reminder customization, and broader QA around time-zone changes and notification permission changes.
