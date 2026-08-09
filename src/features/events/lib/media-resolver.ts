import {
  parseWebEventMediaUri,
  sanitizePersistedProfileImageUri,
} from './media-uri';

export type MediaPlatform = 'web' | 'native';

export function getMediaPlatform(platformOs: string): MediaPlatform {
  return platformOs === 'web' ? 'web' : 'native';
}

export function resolveExistingEventImageReference(
  uri: string | null | undefined,
  platform: MediaPlatform,
  nativeFileExists: (uri: string) => boolean
) {
  const sanitizedUri = sanitizePersistedProfileImageUri(uri);
  if (!sanitizedUri) {
    return null;
  }

  if (platform === 'web') {
    if (parseWebEventMediaUri(sanitizedUri)) {
      return sanitizedUri;
    }

    if (sanitizedUri.startsWith('file:')) {
      return null;
    }

    return sanitizedUri;
  }

  return nativeFileExists(sanitizedUri) ? sanitizedUri : null;
}

export function resolveImportedEventImageReference(
  eventId: string,
  profileImageUri: string | null | undefined,
  platform: MediaPlatform,
  nativeFileExists: (uri: string) => boolean,
  getStoredNativeProfileImageUri: (eventId: string) => string | null
) {
  const sanitizedUri = sanitizePersistedProfileImageUri(profileImageUri);
  if (!sanitizedUri) {
    return null;
  }

  const existingUri = resolveExistingEventImageReference(
    sanitizedUri,
    platform,
    nativeFileExists
  );

  if (platform === 'web') {
    return parseWebEventMediaUri(existingUri ?? sanitizedUri) ? sanitizedUri : null;
  }

  if (existingUri) {
    return existingUri;
  }

  return getStoredNativeProfileImageUri(eventId);
}

export function sanitizeEventProfileImageUriForExport(
  profileImageUri: string | null | undefined
) {
  return sanitizePersistedProfileImageUri(profileImageUri);
}

export type StoredWebProfileImage = {
  bytes: Uint8Array;
  mimeType: string;
};

export async function resolveWebProfileImageDisplayReference(
  persistedUri: string,
  loadStoredImage: (eventId: string) => Promise<StoredWebProfileImage | null>,
  cache: Map<string, string>,
  createObjectURL: (blob: Blob) => string
) {
  const cached = cache.get(persistedUri);
  if (cached) {
    return cached;
  }

  const eventId = parseWebEventMediaUri(persistedUri);
  if (!eventId) {
    return null;
  }

  const stored = await loadStoredImage(eventId);
  if (!stored) {
    return null;
  }

  const blob = new Blob([Uint8Array.from(stored.bytes)], {
    type: stored.mimeType || 'image/jpeg',
  });
  const displayUri = createObjectURL(blob);
  cache.set(persistedUri, displayUri);
  return displayUri;
}

export function revokeCachedDisplayReference(
  persistedUri: string,
  cache: Map<string, string>,
  revokeObjectURL: (uri: string) => void
) {
  const cached = cache.get(persistedUri);
  if (cached?.startsWith('blob:')) {
    revokeObjectURL(cached);
  }

  cache.delete(persistedUri);
}

export function revokeAllCachedDisplayReferences(
  cache: Map<string, string>,
  revokeObjectURL: (uri: string) => void
) {
  for (const persistedUri of cache.keys()) {
    revokeCachedDisplayReference(persistedUri, cache, revokeObjectURL);
  }
}
