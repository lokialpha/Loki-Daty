import { z } from 'zod';

import { combineDateAndTime } from '../../lib/dates/date-only';

export const MAX_CAPSULE_FILE_BYTES = 8 * 1024 * 1024;
export const CAPSULE_TITLE_LIMIT = 80;
export const CAPSULE_LETTER_LIMIT = 4000;
export const capsuleIdPattern = /^[A-Za-z0-9_-]+$/;

const extensions = { photo: ['jpg', 'jpeg', 'png', 'webp'], audio: ['m4a', 'mp3', 'wav', 'aac', 'ogg'] };
export type MediaKind = keyof typeof extensions;

export function capsuleExtension(name: string, kind: MediaKind) {
  const extension = /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase();
  return extension && extensions[kind].includes(extension) ? extension : null;
}

export function isCapsuleMediaName(name: string, kind: MediaKind) {
  return new RegExp('^' + kind + '-[a-z0-9_]+\\.[a-z0-9]+$').test(name) && capsuleExtension(name, kind) !== null;
}

export function capsuleMediaPath(id: string, name: string) {
  return 'capsule-media/' + id + '/' + name;
}

export function isCapsuleMediaEntry(path: string) {
  const match = /^capsule-media\/([A-Za-z0-9_-]+)\/([^/]+)$/.exec(path);
  return Boolean(match && (isCapsuleMediaName(match[2], 'photo') || isCapsuleMediaName(match[2], 'audio')));
}

export const capsuleSchema = z.object({
  id: z.string().regex(capsuleIdPattern),
  title: z.string().trim().min(1).max(CAPSULE_TITLE_LIMIT),
  letter: z.string().trim().min(1).max(CAPSULE_LETTER_LIMIT),
  unlockAt: z.iso.datetime({ precision: 3 }),
  notify: z.boolean(),
  photo: z.string().refine((name) => isCapsuleMediaName(name, 'photo')).nullable(),
  audio: z.string().refine((name) => isCapsuleMediaName(name, 'audio')).nullable(),
});

export type Capsule = z.infer<typeof capsuleSchema>;

export function capsuleUnlockAt(date: string) {
  return combineDateAndTime(date, '00:00').toISOString();
}

export function capsuleIsReady(unlockAt: string, now = Date.now()) {
  return Date.parse(unlockAt) <= now;
}
