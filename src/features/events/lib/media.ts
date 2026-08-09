import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

const EVENT_MEDIA_DIRECTORY_NAME = 'event-media';
const webEventImageUris = new Map<string, string>();

function isNativeFileStorageAvailable() {
  return Platform.OS !== 'web';
}

export async function pickAndStoreProfileImageAsync(
  eventId: string
): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['image/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets?.[0]) {
    return null;
  }

  const asset = result.assets[0];

  if (!isNativeFileStorageAvailable()) {
    webEventImageUris.set(eventId, asset.uri);
    return asset.uri;
  }

  const extension = resolveImageExtension(asset.name, asset.mimeType);
  const eventDirectory = ensureEventMediaDirectory(eventId);

  clearStoredProfileImage(eventId);

  const destination = new File(eventDirectory, `profile-${Date.now()}${extension}`);
  const source = new File(asset.uri);
  source.copy(destination);

  return destination.uri;
}

export function clearStoredProfileImage(eventId: string) {
  if (!isNativeFileStorageAvailable()) {
    webEventImageUris.delete(eventId);
    return;
  }

  const eventDirectory = new Directory(Paths.document, EVENT_MEDIA_DIRECTORY_NAME, eventId);

  if (!eventDirectory.exists) {
    return;
  }

  for (const entry of eventDirectory.list()) {
    if (entry instanceof File && isStoredProfileImageFile(entry.name)) {
      entry.delete();
    }
  }
}

export function moveStoredProfileImageToEvent(
  sourceEventId: string,
  targetEventId: string
) {
  if (!isNativeFileStorageAvailable()) {
    const profileImageUri = webEventImageUris.get(sourceEventId);
    if (!profileImageUri) {
      return null;
    }

    webEventImageUris.set(targetEventId, profileImageUri);
    webEventImageUris.delete(sourceEventId);
    return profileImageUri;
  }

  const profileImage = getStoredProfileImageFile(sourceEventId);
  if (!profileImage) {
    return null;
  }

  const targetDirectory = ensureEventMediaDirectory(targetEventId);
  const extension = resolveImageExtension(profileImage.name);

  clearStoredProfileImage(targetEventId);

  const destination = new File(targetDirectory, `profile${extension}`);
  const source = new File(profileImage.uri);
  source.copy(destination);
  clearAllStoredEventImages(sourceEventId);

  return destination.uri;
}

export function clearAllStoredEventImages(eventId: string) {
  if (Platform.OS === 'web') {
    webEventImageUris.delete(eventId);
    return;
  }

  try {
    const eventDirectory = new Directory(Paths.document, EVENT_MEDIA_DIRECTORY_NAME, eventId);

    if (!eventDirectory.exists) {
      return;
    }

    eventDirectory.delete();
  } catch (error) {
    console.error(error);
  }
}

export function resolveExistingEventImageUri(uri: string | null | undefined) {
  if (!uri) {
    return null;
  }

  if (!isNativeFileStorageAvailable()) {
    return uri;
  }

  try {
    const file = new File(uri);
    return file.exists ? file.uri : null;
  } catch {
    return null;
  }
}

function getStoredProfileImageFile(eventId: string) {
  const eventDirectory = new Directory(Paths.document, EVENT_MEDIA_DIRECTORY_NAME, eventId);

  if (!eventDirectory.exists) {
    return null;
  }

  for (const entry of eventDirectory.list()) {
    if (entry instanceof File && isStoredProfileImageFile(entry.name)) {
      return entry;
    }
  }

  return null;
}

function isStoredProfileImageFile(fileName: string) {
  return fileName.startsWith('profile-') || fileName.startsWith('profile.');
}

const SUPPORTED_PROFILE_IMAGE_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
]);

export function isSupportedProfileImageExtension(fileName: string) {
  const normalizedFileName = fileName.trim().toLowerCase();
  const extensionIndex = normalizedFileName.lastIndexOf('.');

  if (extensionIndex < 0) {
    return false;
  }

  return SUPPORTED_PROFILE_IMAGE_EXTENSIONS.has(
    normalizedFileName.slice(extensionIndex)
  );
}

export function isRestorableEventMediaZipPath(zipPath: string) {
  const match = zipPath.match(/^event-media\/([^/]+)\/([^/]+)$/);
  if (!match) {
    return false;
  }

  const fileName = match[2];
  return (
    isStoredProfileImageFile(fileName) &&
    isSupportedProfileImageExtension(fileName)
  );
}

export async function collectStoredEventMediaForBackup() {
  const entries: Record<string, Uint8Array> = {};

  if (!isNativeFileStorageAvailable()) {
    return entries;
  }

  const rootDirectory = new Directory(Paths.document, EVENT_MEDIA_DIRECTORY_NAME);
  if (!rootDirectory.exists) {
    return entries;
  }

  for (const eventEntry of rootDirectory.list()) {
    if (!(eventEntry instanceof Directory)) {
      continue;
    }

    const eventId = eventEntry.name;
    for (const fileEntry of eventEntry.list()) {
      if (!(fileEntry instanceof File)) {
        continue;
      }

      if (
        !isStoredProfileImageFile(fileEntry.name) ||
        !isSupportedProfileImageExtension(fileEntry.name)
      ) {
        continue;
      }

      const zipPath = `${EVENT_MEDIA_DIRECTORY_NAME}/${eventId}/${fileEntry.name}`;
      entries[zipPath] = await fileEntry.bytes();
    }
  }

  return entries;
}

export async function restoreEventMediaFromBackup(
  mediaEntries: Record<string, Uint8Array>
) {
  if (!isNativeFileStorageAvailable()) {
    return;
  }

  clearEventMediaRoot();

  for (const [zipPath, bytes] of Object.entries(mediaEntries)) {
    if (!isRestorableEventMediaZipPath(zipPath)) {
      continue;
    }

    const match = zipPath.match(/^event-media\/([^/]+)\/([^/]+)$/);
    if (!match) {
      continue;
    }

    const eventId = match[1];
    const fileName = match[2];
    const eventDirectory = ensureEventMediaDirectory(eventId);
    const destination = new File(eventDirectory, fileName);
    destination.create({ intermediates: true, overwrite: true });
    destination.write(bytes);
  }
}

export function resolveImportedEventImageUri(
  eventId: string,
  profileImageUri: string | null | undefined
) {
  const existingUri = resolveExistingEventImageUri(profileImageUri);
  if (existingUri) {
    return existingUri;
  }

  if (!isNativeFileStorageAvailable()) {
    return profileImageUri ?? null;
  }

  return getStoredProfileImageFile(eventId)?.uri ?? null;
}

function clearEventMediaRoot() {
  const rootDirectory = new Directory(Paths.document, EVENT_MEDIA_DIRECTORY_NAME);

  if (!rootDirectory.exists) {
    return;
  }

  rootDirectory.delete();
}

function ensureEventMediaDirectory(eventId: string) {
  const rootDirectory = new Directory(Paths.document, EVENT_MEDIA_DIRECTORY_NAME);
  rootDirectory.create({
    idempotent: true,
    intermediates: true,
  });

  const eventDirectory = new Directory(rootDirectory, eventId);
  eventDirectory.create({
    idempotent: true,
    intermediates: true,
  });

  return eventDirectory;
}

function resolveImageExtension(fileName: string, mimeType?: string) {
  const normalizedFileName = fileName.trim().toLowerCase();
  const fileExtensionIndex = normalizedFileName.lastIndexOf('.');

  if (fileExtensionIndex >= 0) {
    return normalizedFileName.slice(fileExtensionIndex);
  }

  if (mimeType === 'image/png') {
    return '.png';
  }

  if (mimeType === 'image/webp') {
    return '.webp';
  }

  return '.jpg';
}
