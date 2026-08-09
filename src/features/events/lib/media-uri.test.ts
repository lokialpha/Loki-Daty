import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildWebEventMediaUri,
  isLegacyBlobProfileImageUri,
  isWebEventMediaUri,
  parseWebEventMediaUri,
  sanitizePersistedProfileImageUri,
} from './media-uri';

describe('media-uri', () => {
  it('treats legacy blob URIs as invalid persisted references', () => {
    const blobUri = 'blob:http://localhost:8081/11111111-2222-3333-4444-555555555555';

    assert.equal(isLegacyBlobProfileImageUri(blobUri), true);
    assert.equal(sanitizePersistedProfileImageUri(blobUri), null);
  });

  it('builds and parses durable web event media URIs', () => {
    const persistedUri = buildWebEventMediaUri('event_abc123');

    assert.equal(persistedUri, 'web-event-media://event_abc123');
    assert.equal(isWebEventMediaUri(persistedUri), true);
    assert.equal(parseWebEventMediaUri(persistedUri), 'event_abc123');
    assert.equal(sanitizePersistedProfileImageUri(persistedUri), persistedUri);
  });
});
