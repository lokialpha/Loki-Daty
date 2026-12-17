const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const ts = require('typescript');

// Compile only the imported pure utilities in memory, without loading the Expo runtime.
require.extensions['.ts'] = (module, filename) => {
  const { outputText } = ts.transpileModule(readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  module._compile(outputText, filename);
};
const { monthAgenda } = require('../src/lib/dates/calendar');
const { formatDateOnly } = require('../src/lib/dates/date-only');
const { resolveReminderSchedule } = require('../src/lib/notifications/schedule');
const { opensCelebrationCard } = require('../src/lib/notifications/reminder-destination');

test('same-day reminder taps open celebrations only for active events occurring today', () => {
  const now = new Date(2027, 0, 7, 20);
  const sameDay = new Date(2027, 0, 7, 9).toISOString();
  const early = new Date(2027, 0, 6, 9).toISOString();
  assert.equal(opensCelebrationCard(sameDay, '2027-01-07', false, now), true);
  assert.equal(opensCelebrationCard(early, '2027-01-07', false, now), false);
  assert.equal(opensCelebrationCard(sameDay, '2027-01-08', false, now), false);
  assert.equal(opensCelebrationCard(sameDay, '2027-01-07', true, now), false);
  assert.equal(opensCelebrationCard(sameDay, '2028-01-07', false, new Date(2028, 0, 7, 10)), false);
  assert.equal(opensCelebrationCard('invalid', '2027-01-07', false, now), false);
});
const { dayOffset, eventLabel, countdown, localDay } = require('../src/i18n/format');
const { strToU8, zipSync } = require('fflate');
const { findArchivedProfile, readBackup, writeBackup } = require('../src/features/backup/format');
const { capsuleIsReady, capsuleUnlockAt } = require('../src/features/capsules/model');
const { cardFrame, centered, formats, moveCrop, photoSlots, suggestedCaptions, celebrationLabel } = require('../src/features/events/lib/card-studio');

test('celebration copy only appears on the event date and reflects the event milestone', () => {
  const today = { daysUntil: 0 };
  assert.equal(celebrationLabel({ daysUntil: 1, anniversaryYearCount: 5 }, 'anniversary', 'en'), null);
  assert.equal(celebrationLabel({ ...today, anniversaryYearCount: 1 }, 'anniversary', 'en'), '1 year together');
  assert.equal(celebrationLabel({ ...today, anniversaryMonthCount: 6 }, 'anniversary', 'my'), '6 လပြည့်');
  assert.equal(celebrationLabel({ ...today, turningAge: 30 }, 'birthday', 'en'), 'Happy birthday · Age 30');
  assert.equal(celebrationLabel(today, 'custom', 'en'), 'The day is here!');
});

test('photo layouts stay within every export format on small and large screens', () => {
  assert.deepEqual(Object.values(formats).map(({ width, height }) => [width, height]),
    [[1080, 1080], [1080, 1350], [1080, 1920]]);
  for (const format of Object.keys(formats)) {
    for (const width of [226, 312, 410]) {
      const frame = cardFrame(width, format);
      assert.ok(Math.abs(frame.height / width - formats[format].height / 1080) < 0.0001);
      for (const type of ['birthday', 'anniversary', 'custom']) {
        for (const layout of ['framed', 'cover', 'collage']) {
          const slots = photoSlots(type, layout, frame);
          assert.equal(slots.length, layout === 'collage' ? 3 : 1);
          for (const slot of slots) {
            assert.ok(slot.width > 0 && slot.height > 0 && slot.left >= 0 && slot.top >= 0);
            assert.ok(slot.left + slot.width <= frame.width && slot.top + slot.height <= frame.height);
            if (slot.round) assert.equal(slot.width, slot.height);
          }
        }
      }
    }
  }
});

test('photo crop pans only along overflow and clamps at both edges', () => {
  const frame = cardFrame(300, 'square');
  const wide = { ratio: 2, crop: centered };
  assert.deepEqual(moveCrop(wide, frame, 75, 80), { x: 0.25, y: 0.5, zoom: 1 });
  assert.deepEqual(moveCrop({ ratio: 0.5, crop: centered }, frame, 80, -75), { x: 0.5, y: 0.75, zoom: 1 });
  assert.deepEqual(moveCrop({ ratio: 1, crop: { ...centered, zoom: 2 } }, frame, 500, -500),
    { x: 0, y: 1, zoom: 2 });
});

test('each event has two distinct offline captions in each language', () => {
  for (const language of ['my', 'en']) {
    const lines = ['birthday', 'anniversary', 'custom'].flatMap(type => suggestedCaptions(type, language));
    assert.equal(new Set(lines).size, 6);
    for (const line of lines) {
      assert.ok(line.length <= 90);
      assert.equal(/[\u1000-\u109f]/.test(line), language === 'my');
    }
  }
});

const timestamp = '2026-12-17T10:00:00.000Z';
const v1Backup = {
  version: 1, exportedAt: timestamp, app: 'loki-daty',
  settings: {
    id: 'app_settings', defaultReminderTime: '09:00', defaultRemindersEnabled: true,
    defaultReminderPresets: [{ timeLocal: '09:00', daysBefore: 0, sortOrder: 0 }],
    leapDayPolicy: 'feb_28', notificationPermissionStatus: 'granted',
  },
  events: [{
    id: 'event_1', title: 'မေမေ', type: 'birthday', recurrence: 'yearly', anchorDate: '2000-02-29',
    notes: null, isArchived: false, createdAt: timestamp, updatedAt: timestamp,
    profileImageUri: 'file:///v1/event-media/event_1/profile-17310000.png', counterStyle: 'total_days',
  }],
  reminders: [{
    id: 'reminder_1', eventId: 'event_1', enabled: true, daysBefore: 0, timeLocal: '09:00',
    sortOrder: 0, notificationId: 'v1-notification', updatedAt: timestamp,
  }],
};

test('capsules unlock exactly at the chosen local midnight', () => {
  const expected = new Date(2027, 0, 7, 0, 0).getTime();
  const unlockAt = capsuleUnlockAt('2027-01-07');
  assert.equal(Date.parse(unlockAt), expected);
  assert.equal(capsuleIsReady(unlockAt, expected - 1), false);
  assert.equal(capsuleIsReady(unlockAt, expected), true);
  assert.equal(capsuleIsReady(unlockAt, expected + 1), true);
});

test('capsules and attachments round-trip, while legacy backups omit capsules', () => {
  const legacy = readBackup(strToU8(JSON.stringify(v1Backup))).payload;
  assert.equal(legacy.capsules, undefined);
  const capsule = { id: 'capsule_1', title: 'A memory', letter: 'အမှတ်တရ', unlockAt: timestamp,
    notify: true, photo: 'photo-memory.png', audio: 'audio-memory.m4a' };
  const payload = { ...legacy, capsules: [capsule] };
  const media = new Map([
    ['capsule-media/capsule_1/photo-memory.png', Uint8Array.of(1, 2, 3)],
    ['capsule-media/capsule_1/audio-memory.m4a', Uint8Array.of(4, 5, 6)],
  ]);
  assert.deepEqual(readBackup(writeBackup(payload, media)), { payload, media });
  assert.deepEqual(readBackup(writeBackup({ ...legacy, capsules: [] }, new Map())).payload.capsules, []);
  assert.throws(() => readBackup(strToU8(JSON.stringify(payload))), /attachment is missing/);
  const invalid = { ...payload, capsules: [{ ...capsule, photo: '../photo-memory.png' }] };
  assert.throws(() => readBackup(strToU8(JSON.stringify(invalid))), /capsules\.0\.photo/);
  const duplicate = { ...payload, capsules: [capsule, capsule] };
  assert.throws(() => readBackup(strToU8(JSON.stringify(duplicate))), /duplicate record/);
});

test('reads legacy JSON and compressed stable V1 ZIP with its photo', () => {
  const json = strToU8(JSON.stringify(v1Backup));
  const legacy = readBackup(json);
  const photo = 'event-media/event_1/profile-17310000.png';
  const bytes = new Uint8Array([137, 80, 78, 71]);
  const restored = readBackup(zipSync({ 'backup.json': json, [photo]: bytes }, { level: 6 }));
  assert.deepEqual(legacy.payload, restored.payload);
  assert.equal(restored.payload.events[0].title, 'မေမေ');
  assert.equal(restored.payload.settings.appearancePreference, 'system');
  assert.deepEqual(findArchivedProfile(restored.media, 'event_1', v1Backup.events[0].profileImageUri), [photo, bytes]);
  assert.deepEqual(readBackup(writeBackup(restored.payload, restored.media)), restored);
});

test('rejects malformed dates, malformed times and duplicate IDs before restore', () => {
  for (const [field, change] of [
    [/events\.0\.anchorDate/, (payload) => { payload.events[0].anchorDate = '2026-02-29'; }],
    [/reminders\.0\.timeLocal/, (payload) => { payload.reminders[0].timeLocal = '29:99'; }],
    [/duplicate record/, (payload) => { payload.events.push(payload.events[0]); }],
  ]) {
    const corrupt = structuredClone(v1Backup);
    change(corrupt);
    assert.throws(() => readBackup(strToU8(JSON.stringify(corrupt))), field);
  }
});

test('missing ZIP manifest is rejected and unrelated entries are skipped', () => {
  const photo = new Uint8Array([1, 2, 3]);
  assert.throws(() => readBackup(zipSync({ 'data.json': photo })), /missing backup.json/);
  const parsed = readBackup(zipSync({
    'backup.json': strToU8(JSON.stringify(v1Backup)),
    'event-media/../profile.png': photo,
    'event-media/event_1/unrelated.png': photo,
  }));
  assert.equal(parsed.media.size, 0);
});

const monthly = { anchorDate: '2020-01-31', recurrence: 'monthly' };
const leapDay = { anchorDate: '2020-02-29', recurrence: 'yearly' };

test('the calendar respects the original day, start date and archived state', () => {
  const items = [monthly, { ...monthly, isArchived: true }, { ...monthly, anchorDate: '2026-04-30' }];
  assert.deepEqual(monthAgenda(items, new Date(2026, 1, 10), 'march_1').get('2026-02-28'), [monthly]);
  assert.deepEqual(monthAgenda(items, new Date(2026, 2, 1), 'march_1').get('2026-03-31'), [monthly]);
});

test('leap anniversaries move according to the selected policy and can share a day', () => {
  const feb = new Date(2026, 1, 1);
  assert.deepEqual(monthAgenda([monthly, leapDay], feb, 'feb_28').get('2026-02-28'), [monthly, leapDay]);
  assert.equal(monthAgenda([leapDay], feb, 'march_1').size, 0);
  assert.ok(monthAgenda([leapDay], new Date(2026, 2, 1), 'march_1').has('2026-03-01'));
  assert.ok(monthAgenda([leapDay], new Date(2028, 1, 1), 'march_1').has('2028-02-29'));
});

test('monthly lead times can span several months or a year', () => {
  for (const [daysBefore, occurrence, trigger] of [
    [90, '2026-04-30', '2026-01-30'],
    [365, '2027-01-31', '2026-01-31'],
  ]) {
    const result = resolveReminderSchedule(monthly, { daysBefore, timeLocal: '09:15' },
      'march_1', new Date(2026, 0, 15, 12));
    assert.equal(result.occurrenceDate, occurrence);
    assert.equal(formatDateOnly(result.triggerDate), trigger);
    assert.equal(result.triggerDate.getHours(), 9);
    assert.equal(result.triggerDate.getMinutes(), 15);
  }
});

test('keep today before the trigger, advance at or after it', () => {
  for (const [minute, occurrence] of [[59, '2026-02-28'], [60, '2026-03-31'], [61, '2026-03-31']]) {
    const result = resolveReminderSchedule(monthly, { daysBefore: 0, timeLocal: '09:00' },
      'feb_28', new Date(2026, 1, 28, 8, minute));
    assert.equal(result.occurrenceDate, occurrence);
  }
});

test('recurring leap day reminders cross the year at the right local time', () => {
  const result = resolveReminderSchedule(leapDay, { daysBefore: 60, timeLocal: '22:00' },
    'march_1', new Date(2025, 11, 1));
  assert.equal(result.occurrenceDate, '2026-03-01');
  assert.equal(formatDateOnly(result.triggerDate), '2025-12-31');
  assert.equal(result.triggerDate.getHours(), 22);
});

test('English and Burmese labels use the same local day', () => {
  assert.equal(eventLabel('birthday', 'my'), 'မွေးနေ့');
  assert.equal(dayOffset(0, 'en'), 'Same day');
  assert.equal(countdown(1, 'my'), 'မနက်ဖြန်');
  assert.equal(localDay(new Date(2026, 11, 31), 'my'), 'ဒီဇင်ဘာ 31၊ 2026');
});

test('Burmese validation flags invalid input without changing stored values', () => {
  const { validateEventFormValues } = require('../src/features/events/forms/schema');
  const { parseReminderPresetDrafts } = require('../src/lib/notifications/presets');
  const values = {
    title: 'မေမေ', type: 'birthday', anchorDate: '2026-02-29', notes: '', relation: '',
    repeatMonthly: false, remindersEnabled: false, reminderPresets: [],
  };
  const result = validateEventFormValues(values, 'my');
  assert.equal(result.success, false);
  assert.match(result.error.issues[0].message, /ရက်စွဲ/);
  const valid = { ...values, anchorDate: '2024-02-29' };
  assert.deepEqual(validateEventFormValues(valid, 'my').data, validateEventFormValues(valid, 'en').data);
  const presets = parseReminderPresetDrafts([{ daysBefore: '366', timeLocal: '09:00' }], { language: 'my' });
  assert.equal(presets.success, false);
  assert.match(presets.error, /သတိပေးချိန်/);
});

test('the offline greeting respects the selected language', () => {
  const { createOfflineGreetingDraft } = require('../src/features/events/lib/greetings');
  const event = { type: 'birthday', id: 'test', title: 'Alex', computed: { turningAge: 20 } };
  assert.match(createOfflineGreetingDraft(event, 'my').message, /Alex.*မွေးနေ့/);
  assert.match(createOfflineGreetingDraft(event, 'en').message, /20th Birthday, Alex/);
});

test('language selection is reactive and survives reload with simulated Android storage', () => {
  const storage = new Map();
  class MemoryFile {
    constructor(directory, key) { this.key = key; }
    get exists() { return storage.has(this.key); }
    textSync() { return storage.get(this.key); }
    write(value) { storage.set(this.key, value); }
  }
  function loadPreference() {
    const { outputText } = ts.transpileModule(readFileSync(require.resolve('../src/i18n/provider.tsx'), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    const exports = {};
    const dependencies = {
      'expo-file-system': { File: MemoryFile, Paths: { document: 'memory' } },
      'react-native': { Platform: { OS: 'android' } },
      react: { useSyncExternalStore: (subscribe, get) => {
        subscribe(() => { changes += 1; });
        return get();
      } },
      './format': require('../src/i18n/format'),
    };
    require('node:vm').runInNewContext(outputText, { exports, require: (name) => dependencies[name] });
    return exports;
  }

  let changes = 0;
  const first = loadPreference().useLanguage();
  assert.equal(first.language, 'en');
  first.setLanguage('my');
  first.setLanguage('my');
  assert.equal(changes, 1);
  const second = loadPreference().useLanguage();
  assert.equal(second.t('Today', 'ယနေ့'), 'ယနေ့');
  second.setLanguage('en');
  assert.equal(loadPreference().getLanguage(), 'en');
});
