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

  const destination = new File(eventDirectory, `profile${extension}`);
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
    if (entry instanceof File && entry.name.startsWith('profile.')) {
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
    if (entry instanceof File && entry.name.startsWith('profile.')) {
      return entry;
    }
  }

  return null;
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
