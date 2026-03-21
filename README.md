# Loki - Daty

Loki - Daty is an offline-first life event tracker built with Expo and React Native. It helps users save birthdays, anniversaries, and custom important dates, keep reminder presets on-device, and manage their data without relying on a backend service.

## Highlights

- Offline-first local storage with SQLite
- Event types for birthdays, anniversaries, and custom dates
- Yearly and monthly recurrence support
- Home dashboard with Today, This Week, This Month, and Upcoming buckets
- Event list with search, filter, sort, archive, and restore flows
- Local reminder presets with notification scheduling
- Reminder repair tools in Settings
- JSON backup export and import
- Light, dark, and system appearance modes

## Tech Stack

- Expo SDK 55
- React Native
- TypeScript
- Expo Router
- Expo SQLite
- Expo Notifications
- React Hook Form
- Zod
- date-fns

## Current Status

This project is already beyond scaffold stage. The main event, reminder, settings, archive, restore, and backup flows are implemented.

Primary target:

- Android
- iOS

Secondary target:

- Web exists in the Expo setup, but the app is currently optimized for mobile-first SQLite usage.

## Feature Overview

### Events

- Create, edit, view, delete, archive, and restore events
- Track birthdays, anniversaries, and custom milestones
- Support yearly recurrence for all event types
- Support monthly recurrence for anniversaries and custom events

### Dashboard

- Surface upcoming events in short time buckets
- Show counts for saved events, reminders, and due-soon items
- Highlight the next upcoming event directly from the home screen

### Reminders

- Save reminder presets per event
- Configure default reminder behavior in Settings
- Repair missing reminder schedules from Settings or app startup
- Store reminder metadata locally in SQLite

### Data Management

- Export all local data to JSON
- Import from a previous Loki - Daty backup
- Keep the app usable even without network access

### Personalization

- System / Light / Dark theme preference
- Leap-day policy for February 29 recurring events

## Project Structure

- `app/`
  Expo Router route entrypoints and screens
- `src/components/`
  Shared UI building blocks
- `src/constants/`
  App-level screen copy and constants
- `src/db/`
  SQLite bootstrap, schema, repositories, and sample data
- `src/features/app/`
  Runtime sync behavior
- `src/features/backup/`
  Backup export/import logic
- `src/features/events/`
  Event domain types, forms, components, and data services
- `src/lib/dates/`
  Date parsing, recurrence, and milestone calculations
- `src/lib/notifications/`
  Reminder defaults, parsing, and scheduling logic
- `src/theme/`
  Theme tokens and provider
- `scripts/`
  Development helper scripts

## Getting Started

### Prerequisites

- Node.js LTS
- npm
- Expo-compatible Android or iOS tooling if you want to run on device or emulator

### Install

```bash
npm install
```

### Run

```bash
npm start
```

Useful scripts:

- `npm run android`
- `npm run android:check`
- `npm run ios`
- `npm run web`
- `npm run typecheck`

## Development Notes

### Android helper

`npm run android` uses `scripts/run-expo-android.mjs`, which helps with:

- Android SDK detection
- port selection
- emulator localhost mode
- ADB reverse setup when needed

### Sample seed data

Sample events are disabled by default so the app can remain truly empty after all local data is removed.

To enable sample data during development, update `app.json`:

```json
{
  "expo": {
    "extra": {
      "seedSampleData": true
    }
  }
}
```

The seed flow is still gated to development builds only.

### Notifications

- Notification permission is required for local reminder scheduling
- Reminder scheduling is designed for mobile usage
- Local reminders can be tested with `expo-notifications` on a physical device, including Expo Go for local notification flows
- Push notifications still require a development build or production build

## Scripts

```json
{
  "start": "expo start",
  "android": "node ./scripts/run-expo-android.mjs",
  "android:check": "node ./scripts/run-expo-android.mjs --check",
  "ios": "expo start --ios",
  "web": "expo start --web",
  "typecheck": "tsc --noEmit"
}
```

## Roadmap

Potential next improvements:

- richer reminder customization
- more automated tests around recurrence and notifications
- stronger web support for SQLite-backed usage
- broader QA for time-zone and permission-change behavior

## Author

**Aung Aung**

- GitHub: https://github.com/lokialpha
- Portfolio: https://lokialpha.site/
- Facebook: https://www.facebook.com/accofadam
