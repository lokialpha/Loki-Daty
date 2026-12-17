import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { z } from 'zod';

import { isValidDateOnly, isValidTimeLocal } from '../../lib/dates/date-only';
import { capsuleMediaPath, capsuleSchema, isCapsuleMediaEntry, MAX_CAPSULE_FILE_BYTES } from '../capsules/model';

const manifest = 'backup.json';
export const MAX_BACKUP_BYTES = 64 * 1024 * 1024;

const eventSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]+$/),
  type: z.enum(['birthday', 'anniversary', 'custom']),
  title: z.string().min(1),
  relation: z.string().nullable().optional(),
  profileImageUri: z.string().nullable().optional(),
  anchorDate: z.string().refine(isValidDateOnly),
  recurrence: z.enum(['yearly', 'monthly']),
  notes: z.string().nullable(),
  isArchived: z.boolean(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

const time = z.string().refine(isValidTimeLocal);
const preset = z.object({
  daysBefore: z.number().int().min(0).max(365),
  timeLocal: time,
  sortOrder: z.number().int().min(0),
});
const reminderSchema = preset.extend({
  id: z.string().min(1),
  eventId: z.string().min(1),
  enabled: z.boolean(),
  notificationId: z.string().nullable(),
  updatedAt: z.string().min(1),
});
const settingsSchema = z.object({
  id: z.string().min(1),
  defaultReminderTime: time,
  defaultRemindersEnabled: z.boolean(),
  defaultReminderPresets: z.array(preset),
  leapDayPolicy: z.enum(['march_1', 'feb_28']),
  notificationPermissionStatus: z.enum(['undetermined', 'granted', 'denied']),
  appearancePreference: z.enum(['system', 'light', 'dark']).default('system'),
});
const notificationHistorySchema = z.object({
  id: z.string().min(1),
  eventId: z.string().min(1),
  notificationId: z.string().min(1),
  title: z.string().min(1),
  message: z.string(),
  scheduledAt: z.string().min(1),
  triggeredAt: z.string().min(1).nullable(),
  isRead: z.boolean(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});
const backupPayloadSchema = z.object({
  version: z.literal(1),
  exportedAt: z.string().min(1),
  app: z.literal('loki-daty'),
  settings: settingsSchema,
  events: z.array(eventSchema),
  reminders: z.array(reminderSchema),
  notificationHistory: z.array(notificationHistorySchema).default([]),
  capsules: z.array(capsuleSchema).optional(),
});

export type BackupPayload = z.infer<typeof backupPayloadSchema>;
export type BackupContents = {
  payload: BackupPayload;
  media: Map<string, Uint8Array>;
};

export const isProfileImageName = (name: string) =>
  /^profile(?:-[a-z0-9_-]+)?\.(jpg|jpeg|png|webp|heic|heif|gif|avif)$/i.test(name);

function isProfileEntry(path: string) {
  const match = /^event-media\/([A-Za-z0-9_-]+)\/([^/]+)$/.exec(path);
  return match !== null && isProfileImageName(match[2]);
}

function parsePayload(raw: string): BackupPayload {
  let input: unknown;
  try {
    input = JSON.parse(raw.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('The backup contains invalid JSON.');
  }
  const parsed = backupPayloadSchema.safeParse(input);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path.join('.') || 'format';
    throw new Error('Invalid Loki - Daty backup field: ' + field);
  }
  const payload = parsed.data;
  const groups = [payload.events, payload.reminders, payload.notificationHistory, payload.capsules ?? []];
  if (groups.some((entries) => new Set(entries.map((entry) => entry.id)).size !== entries.length) ||
      new Set(payload.notificationHistory.map((entry) => entry.notificationId)).size !== payload.notificationHistory.length) {
    throw new Error('The backup contains duplicate record IDs.');
  }
  return payload;
}

function validateCapsuleMedia(payload: BackupPayload, media: Map<string, Uint8Array>) {
  for (const capsule of payload.capsules ?? []) {
    for (const name of [capsule.photo, capsule.audio]) {
      if (!name) continue;
      const bytes = media.get(capsuleMediaPath(capsule.id, name));
      if (!bytes?.length || bytes.length > MAX_CAPSULE_FILE_BYTES) {
        throw new Error('A capsule attachment is missing or invalid.');
      }
    }
  }
}

export function readBackup(bytes: Uint8Array): BackupContents {
  if (bytes.length > MAX_BACKUP_BYTES) throw new Error('The backup is larger than 64 MB.');
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (!isZip) {
    const payload = parsePayload(strFromU8(bytes));
    const media = new Map<string, Uint8Array>();
    validateCapsuleMedia(payload, media);
    return { payload, media };
  }

  let total = 0;
  const paths = new Set<string>();
  const entries = unzipSync(bytes, { filter: ({ name, originalSize }) => {
    if (name !== manifest && !isProfileEntry(name) && !isCapsuleMediaEntry(name)) return false;
    if (isCapsuleMediaEntry(name) && originalSize > MAX_CAPSULE_FILE_BYTES) throw new Error('A capsule attachment is larger than 8 MB.');
    if (paths.has(name)) throw new Error('The backup archive contains duplicate files.');
    paths.add(name);
    total += originalSize;
    if (total > MAX_BACKUP_BYTES) throw new Error('The unpacked backup is larger than 64 MB.');
    return true;
  } });
  if (!entries[manifest]) throw new Error('The backup archive is missing backup.json.');
  const payload = parsePayload(strFromU8(entries[manifest]));
  const media = new Map(Object.entries(entries).filter(([path]) => path !== manifest));
  validateCapsuleMedia(payload, media);
  return { payload, media };
}

export function writeBackup(payload: BackupPayload, media: Map<string, Uint8Array>) {
  validateCapsuleMedia(payload, media);
  const json = strToU8(JSON.stringify(payload));
  let total = json.length;
  for (const [path, bytes] of media) {
    if (!isProfileEntry(path) && !isCapsuleMediaEntry(path)) throw new Error('Invalid backup attachment path.');
    total += bytes.length;
  }
  if (total > MAX_BACKUP_BYTES) throw new Error('The backup is larger than 64 MB.');
  const result = zipSync({ ...Object.fromEntries(media), [manifest]: json }, { level: 0 });
  if (result.length > MAX_BACKUP_BYTES) throw new Error('The backup is larger than 64 MB.');
  return result;
}

export function findArchivedProfile(media: BackupContents['media'], eventId: string, reference: string | null | undefined) {
  if (!reference) return undefined;
  const prefix = 'event-media/' + eventId + '/';
  const name = reference.split('/').pop() ?? '';
  if (isProfileImageName(name) && media.has(prefix + name)) {
    return [prefix + name, media.get(prefix + name)!] as const;
  }
  const matches = [...media].filter(([path]) => path.startsWith(prefix));
  return matches.length === 1 ? matches[0] : undefined;
}
