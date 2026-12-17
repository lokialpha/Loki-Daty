import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { createId } from '../../lib/ids';
import { capsuleExtension, capsuleIdPattern, capsuleIsReady, capsuleSchema,
  isCapsuleMediaName, MAX_CAPSULE_FILE_BYTES, type Capsule, type MediaKind } from './model';

type CapsuleRow = Omit<Capsule, 'notify'> & { notify: number };
export type CapsuleSummary = Omit<Capsule, 'letter' | 'photo' | 'audio'> & { hasPhoto: boolean; hasAudio: boolean };
type SummaryRow = Omit<CapsuleSummary, 'notify' | 'hasPhoto' | 'hasAudio'> & {
  notify: number; hasPhoto: number; hasAudio: number;
};
const columns = 'id, title, letter, unlock_at AS unlockAt, notify, photo, audio';

export async function listCapsuleSummaries(db: SQLiteDatabase) {
  const rows = await db.getAllAsync<SummaryRow>(`SELECT id, title, unlock_at AS unlockAt, notify,
    photo IS NOT NULL AS hasPhoto, audio IS NOT NULL AS hasAudio
    FROM time_capsules ORDER BY unlock_at, id`);
  return rows.map((row) => ({
    ...row, notify: Boolean(row.notify), hasPhoto: Boolean(row.hasPhoto), hasAudio: Boolean(row.hasAudio),
  }));
}

export async function listCapsulesForBackup(db: SQLiteDatabase) {
  const rows = await db.getAllAsync<CapsuleRow>(`SELECT ${columns} FROM time_capsules`);
  return rows.map((row) => ({ ...row, notify: Boolean(row.notify) }));
}

export async function openCapsule(db: SQLiteDatabase, id: string) {
  const row = await db.getFirstAsync<CapsuleRow>(
    `SELECT ${columns} FROM time_capsules WHERE id = ? AND unlock_at <= ?`,
    [id, new Date().toISOString()]
  );
  return row && capsuleIsReady(row.unlockAt) ? { ...row, notify: Boolean(row.notify) } : null;
}

export async function insertCapsule(db: SQLiteDatabase, input: Capsule) {
  const { id, title, letter, unlockAt, notify, photo, audio } = capsuleSchema.parse(input);
  await db.runAsync(
    'INSERT INTO time_capsules (id, title, letter, unlock_at, notify, photo, audio) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, title, letter, unlockAt, Number(notify), photo, audio]
  );
}

export function capsuleFile(id: string, name: string | null, kind: MediaKind) {
  if (Platform.OS === 'web' || !name || !capsuleIdPattern.test(id) || !isCapsuleMediaName(name, kind)) return null;
  return new File(Paths.document, 'capsule-media', id, name);
}

export function deleteCapsuleFile(file: File) {
  try {
    if (file.exists) file.delete();
  } catch (error) {
    console.warn('Could not remove capsule attachment', error);
  }
}

export async function deleteCapsule(db: SQLiteDatabase, id: string) {
  const row = await db.getFirstAsync<Pick<Capsule, 'photo' | 'audio'>>(
    'SELECT photo, audio FROM time_capsules WHERE id = ?', [id]
  );
  await db.runAsync('DELETE FROM time_capsules WHERE id = ?', [id]);
  for (const kind of ['photo', 'audio'] as const) {
    const file = capsuleFile(id, row?.[kind] ?? null, kind);
    if (file) deleteCapsuleFile(file);
  }
}

export async function pickCapsuleAsset(kind: MediaKind) {
  const result = await DocumentPicker.getDocumentAsync({
    type: kind === 'photo' ? 'image/*' : 'audio/*', copyToCacheDirectory: true, multiple: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const extension = capsuleExtension(asset.name, kind);
  const source = new File(asset.uri);
  if (!extension || !source.exists || source.size === 0 || source.size > MAX_CAPSULE_FILE_BYTES) {
    throw new Error('Invalid capsule attachment');
  }
  return { name: asset.name, source, extension };
}

export function allocateCapsuleFile(id: string, kind: MediaKind, extension: string) {
  const name = kind + '-' + createId('media') + '.' + extension;
  const file = capsuleFile(id, name, kind);
  if (!file) throw new Error('Capsule media is not available on this device');
  new Directory(Paths.document, 'capsule-media', id).create({ idempotent: true, intermediates: true });
  return file;
}
