import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

import { isRestorableEventMediaZipPath } from '../events/lib/media';

export const BACKUP_JSON_ZIP_PATH = 'backup.json';

export function isSafeZipEntryPath(path: string) {
  return Boolean(path) && !path.startsWith('/') && !path.includes('..');
}

export function buildBackupZip(
  backupJson: string,
  mediaEntries: Record<string, Uint8Array>
) {
  return zipSync({
    [BACKUP_JSON_ZIP_PATH]: strToU8(backupJson),
    ...mediaEntries,
  });
}

export function extractBackupZip(bytes: Uint8Array) {
  const entries = unzipSync(bytes);
  let backupJson: string | null = null;
  const mediaEntries: Record<string, Uint8Array> = {};

  for (const [path, content] of Object.entries(entries)) {
    if (!isSafeZipEntryPath(path)) {
      throw new Error('The selected backup archive contains an unsafe file path.');
    }

    if (path === BACKUP_JSON_ZIP_PATH) {
      backupJson = strFromU8(content);
      continue;
    }

    if (isRestorableEventMediaZipPath(path)) {
      mediaEntries[path] = content;
    }
  }

  if (!backupJson) {
    throw new Error('The selected backup archive is missing backup.json.');
  }

  return {
    backupJson,
    mediaEntries,
  };
}
