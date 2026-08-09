export const WEB_EVENT_MEDIA_URI_PREFIX = 'web-event-media://';

export function buildWebEventMediaUri(eventId: string) {
  return `${WEB_EVENT_MEDIA_URI_PREFIX}${eventId}`;
}

export function parseWebEventMediaUri(uri: string) {
  if (!uri.startsWith(WEB_EVENT_MEDIA_URI_PREFIX)) {
    return null;
  }

  const eventId = uri.slice(WEB_EVENT_MEDIA_URI_PREFIX.length);
  return eventId.length > 0 ? eventId : null;
}

export function isLegacyBlobProfileImageUri(uri: string) {
  return uri.startsWith('blob:');
}

export function isWebEventMediaUri(uri: string) {
  return parseWebEventMediaUri(uri) !== null;
}

export function sanitizePersistedProfileImageUri(uri: string | null | undefined) {
  if (!uri) {
    return null;
  }

  if (isLegacyBlobProfileImageUri(uri)) {
    return null;
  }

  return uri;
}
