import { Platform } from 'react-native';

import {
  isLegacyBlobProfileImageUri,
  parseWebEventMediaUri,
  sanitizePersistedProfileImageUri,
} from './media-uri';
import {
  getMediaPlatform,
  resolveExistingEventImageReference,
  resolveImportedEventImageReference,
  resolveWebProfileImageDisplayReference,
  revokeAllCachedDisplayReferences,
  revokeCachedDisplayReference,
} from './media-resolver';
import { getWebProfileImage } from './media-web-storage';

const webDisplayUriCache = new Map<string, string>();

function isWebRuntime() {
  return Platform.OS === 'web' && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function';
}

export function revokeWebProfileImageDisplayUri(persistedUri: string) {
  if (!isWebRuntime()) {
    return;
  }

  revokeCachedDisplayReference(persistedUri, webDisplayUriCache, URL.revokeObjectURL.bind(URL));
}

export function revokeAllWebProfileImageDisplayUris() {
  if (!isWebRuntime()) {
    return;
  }

  revokeAllCachedDisplayReferences(webDisplayUriCache, URL.revokeObjectURL.bind(URL));
}

export async function resolveProfileImageDisplayUri(uri: string | null | undefined) {
  const sanitizedUri = sanitizePersistedProfileImageUri(uri);
  if (!sanitizedUri) {
    return null;
  }

  if (!isWebRuntime()) {
    return sanitizedUri;
  }

  const eventId = parseWebEventMediaUri(sanitizedUri);
  if (!eventId) {
    if (isLegacyBlobProfileImageUri(sanitizedUri)) {
      return null;
    }

    return sanitizedUri;
  }

  return resolveWebProfileImageDisplayReference(
    sanitizedUri,
    async (storedEventId) => {
      const stored = await getWebProfileImage(storedEventId);
      if (!stored) {
        return null;
      }

      return {
        bytes: stored.bytes,
        mimeType: stored.mimeType,
      };
    },
    webDisplayUriCache,
    URL.createObjectURL.bind(URL)
  );
}
