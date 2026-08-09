import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  resolveExistingEventImageReference,
  resolveImportedEventImageReference,
  resolveWebProfileImageDisplayReference,
  revokeAllCachedDisplayReferences,
  sanitizeEventProfileImageUriForExport,
} from './media-resolver';
import { buildWebEventMediaUri } from './media-uri';

const blobUri = 'blob:http://localhost:8081/11111111-2222-3333-4444-555555555555';
const webUri = buildWebEventMediaUri('event_123');
const nativeUri = 'file:///data/user/0/com.example/event-media/event_123/profile.jpg';

describe('media-resolver profile image persistence', () => {
  it('never treats blob URIs as valid persisted profile image references', () => {
    assert.equal(resolveExistingEventImageReference(blobUri, 'web', () => true), null);
    assert.equal(sanitizeEventProfileImageUriForExport(blobUri), null);
    assert.equal(
      resolveImportedEventImageReference('event_123', blobUri, 'web', () => true, () => null),
      null
    );
  });

  it('keeps durable web references while rejecting blob URIs for import/export', () => {
    assert.equal(sanitizeEventProfileImageUriForExport(webUri), webUri);
    assert.equal(resolveExistingEventImageReference(webUri, 'web', () => true), webUri);
    assert.equal(
      resolveImportedEventImageReference('event_123', webUri, 'web', () => true, () => null),
      webUri
    );
    assert.equal(
      resolveImportedEventImageReference('event_123', blobUri, 'web', () => true, () => null),
      null
    );
  });

  it('leaves native profile image resolution unchanged on native platforms', () => {
    assert.equal(resolveExistingEventImageReference(nativeUri, 'native', () => true), nativeUri);
    assert.equal(resolveExistingEventImageReference(blobUri, 'native', () => true), null);
    assert.equal(
      resolveImportedEventImageReference('event_123', blobUri, 'native', () => true, () => null),
      null
    );
    assert.equal(
      resolveImportedEventImageReference(
        'event_123',
        nativeUri,
        'native',
        () => false,
        () => nativeUri
      ),
      nativeUri
    );
  });

  it('resolves durable web references after display cache reset', async () => {
    const cache = new Map<string, string>();
    const createdBlobUrls: string[] = [];
    const loader = async () => ({
      bytes: new Uint8Array([137, 80, 78, 71]),
      mimeType: 'image/png',
    });

    const firstDisplayUri = await resolveWebProfileImageDisplayReference(
      webUri,
      loader,
      cache,
      () => {
        const uri = `blob:mock/${createdBlobUrls.length}`;
        createdBlobUrls.push(uri);
        return uri;
      }
    );

    assert.ok(firstDisplayUri?.startsWith('blob:mock/'));

    revokeAllCachedDisplayReferences(cache, () => undefined);

    const reloadedDisplayUri = await resolveWebProfileImageDisplayReference(
      webUri,
      loader,
      cache,
      () => {
        const uri = `blob:mock/${createdBlobUrls.length}`;
        createdBlobUrls.push(uri);
        return uri;
      }
    );

    assert.ok(reloadedDisplayUri?.startsWith('blob:mock/'));
    assert.notEqual(firstDisplayUri, reloadedDisplayUri);
  });
});
