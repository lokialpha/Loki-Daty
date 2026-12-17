import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

const EVENT_MEDIA_DIRECTORY_NAME = 'event-media';

function isEventMediaStorageAvailable(): boolean {
  return Platform.OS !== 'web';
}

function warnEventMediaFailure(operation: string, error: unknown): void {
  console.warn(`[event-media] ${operation} failed:`, error);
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
  const extension = resolveImageExtension(asset.name, asset.mimeType);
  const eventDirectory = ensureEventMediaDirectory(eventId);

  clearStoredProfileImage(eventId);

  const destination = new File(eventDirectory, `profile${extension}`);
  const source = new File(asset.uri);
  source.copy(destination);

  return destination.uri;
}

export function clearStoredProfileImage(eventId: string) {
  const eventDirectory = new Directory(Paths.document, EVENT_MEDIA_DIRECTORY_NAME, eventId);

  if (!eventDirectory.exists) {
    return;
  }

  for (const entry of eventDirectory.list()) {
    if (entry instanceof File && isProfileFile(entry.name)) {
      entry.delete();
    }
  }
}

export function moveStoredProfileImageToEvent(
  sourceEventId: string,
  targetEventId: string
) {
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
  if (!isEventMediaStorageAvailable()) {
    return;
  }

  try {
    const eventDirectory = new Directory(Paths.document, EVENT_MEDIA_DIRECTORY_NAME, eventId);

    if (!eventDirectory.exists) {
      return;
    }

    eventDirectory.delete();
  } catch (error) {
    warnEventMediaFailure('clearAllStoredEventImages', error);
  }
}

export function resolveExistingEventImageUri(uri: string | null | undefined) {
  if (!uri) {
    return null;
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
    if (entry instanceof File && isProfileFile(entry.name)) {
      return entry;
    }
  }

  return null;
}

function isProfileFile(name: string) {
  return name.startsWith('profile.') || name.startsWith('profile-');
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
