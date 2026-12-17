# Loki - Daty 2.1

Loki - Daty is an offline-first life event tracker built with Expo and React Native. It helps users save birthdays, anniversaries, and custom important dates, keep reminder presets on-device, and manage their data without relying on a backend service.

## Version 2.1: Card Studio

Use **Save to Gallery** to save the illustrated PNG or final photo preview directly into **Gallery > Albums > Loki-Daty** on Android. Existing images are not moved. On iOS, the image is saved to Photos. Photo cards use the selected export size. Older Android devices may prompt for write access.

Home has shortcuts to Time Capsule and Card Studio. Events occurring today also get a Celebration Card shortcut with birthday age or anniversary milestones when applicable. Cards are only saved or shared when the user chooses to do so.
Tapping an event-day system reminder on the event date opens the Celebration Card. Early reminders and reminders opened after the event day lead to Event Details.
The Home calendar marks event dates with color-coded sketches: birthday cake, anniversary heart, and a hand-drawn circle for other events. Dates with multiple event types show each mark below the number.

Open Event Details > Share Countdown Card. Illustration remains the default. On Android, switch to Photo and explicitly choose a gallery image or the event photo. Each event type offers a framed layout, a full cover and a three-photo collage. Tap a photo to drag, zoom or reset its crop. Edit the display title, caption, type, palette and logo without modifying the event. Suggested captions are generated offline in English or Burmese.

Photo drafts are not saved to the app database or backups. Only the visible frames are included. Review the photo card before sharing a PNG: square (1080 x 1080), portrait (1080 x 1350) or story (1080 x 1920). The picker and share sheet can leave temporary files in the device cache.

## Version 2

- Choose English (default) or Burmese in Settings. The preference stays on this device. Existing notifications keep their original text. Newly scheduled notifications use the selected language.
- Browse the Home calendar by month, tap a date to see its events, and use Add event to start with that date. Birthdays, anniversaries, and custom events have distinct colors and symbols.
- Event Details shows the next pending reminder reported by the device. Local notifications are still one-shot. Opening or resuming the app refreshes missing schedules. Lead times up to 365 days can span several monthly repeats.
- Filter the notification inbox to unread items.
- Open Time Capsule from Home to seal a letter with one optional photo and one optional existing audio file (8 MB each). The chosen date is saved as a fixed instant at local midnight, so travel does not move the unlock time. A local notification is optional; opening in the app does not require notification permission. The seal is an app-level date gate, not encryption.
- Illustration mode offers three designs per event type: Wish, Party and Surprise for birthdays; Love Letter, Moonlight and Forever for anniversaries; Summit, Orbit and Sunrise for custom events. Illustrated cards show the event title, type, date and countdown without photos, notes or reminders. PNG sharing is available on native devices.
- ZIP backups now include Time Capsules and their attachments in readable form. Export only to trusted destinations. Importing a backup with a capsule section replaces the capsule collection after confirmation; V1 and older V2 backups without that section leave current capsules intact.

## Highlights

- Offline-first local storage with SQLite
- Event types for birthdays, anniversaries, and custom dates
- Yearly and monthly recurrence support
- Home dashboard with Today, This Week, This Month, and Upcoming buckets
- Event list with search, filter, sort, archive, and restore flows
- Local reminder presets with notification scheduling
- Reminder repair tools in Settings
- ZIP backup export with profile photos, plus ZIP and legacy JSON import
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

- Export events, reminders, settings, notification history and supported device profile photos in a ZIP.
- Restore V1 ZIP or JSON backups up to 64 MB. The app validates the file, then asks before replacing the current events and settings. JSON backups only contain photo references.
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
- `npm test` (Node.js, in-memory TypeScript tests without SQLite or notification delivery)

## Development Notes

### Android helper

`npm run android` uses `scripts/run-expo-android.mjs`, which helps with:

- Android SDK detection
- port selection
- emulator localhost mode
- ADB reverse setup when needed

### Android preview APK

Set `LOKI_ANDROID_PREVIEW=1` for both `expo prebuild --platform android --no-install`
and `./gradlew :app:assembleRelease` (run Gradle from `android/`). This uses
the local test signing key and a separate Android application ID. The APK installs
alongside V1. Export a backup from V1 and choose it under Settings > Import backup
in Preview. Preview has a separate data store. Regenerate the ignored native Android
project with the appropriate app ID before building a production APK.

### Sample seed data

Sample events are enabled for development in this checkout. Startup refreshes sample records. Use an isolated development database. To disable sample data, update `app.json`:

```json
{
  "expo": {
    "extra": {
      "seedSampleData": false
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
  "typecheck": "tsc --noEmit",
  "test": "node --test tests/*.test.cjs",
  "seed:sample-events": "node ./scripts/seed-sample-events.mjs"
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
- Portfolio: https://aungaung.org/
- Facebook: https://www.facebook.com/accofadam
