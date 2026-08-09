import { Platform } from 'react-native';

const DB_NAME = 'loki-daty-event-media';
const DB_VERSION = 1;
const STORE_NAME = 'profile-images';

export type WebStoredProfileImage = {
  eventId: string;
  bytes: Uint8Array;
  mimeType: string;
  fileName: string;
  updatedAt: string;
};

let dbPromise: Promise<IDBDatabase> | null = null;

function isWebRuntime() {
  return Platform.OS === 'web' && typeof indexedDB !== 'undefined';
}

function openDatabase(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'eventId' });
        }
      };

      request.onerror = () => {
        reject(request.error ?? new Error('Unable to open event media database.'));
      };

      request.onsuccess = () => {
        resolve(request.result);
      };
    });
  }

  return dbPromise;
}

function runStoreRequest<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  return openDatabase().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, mode);
        const store = transaction.objectStore(STORE_NAME);
        const request = run(store);

        request.onerror = () => {
          reject(request.error ?? new Error('Event media storage request failed.'));
        };

        request.onsuccess = () => {
          resolve(request.result as T);
        };
      })
  );
}

export async function storeWebProfileImage(
  eventId: string,
  bytes: Uint8Array,
  mimeType: string,
  fileName: string
) {
  if (!isWebRuntime()) {
    return;
  }

  const record: WebStoredProfileImage = {
    eventId,
    bytes,
    mimeType,
    fileName,
    updatedAt: new Date().toISOString(),
  };

  await runStoreRequest('readwrite', (store) => store.put(record));
}

export async function getWebProfileImage(eventId: string) {
  if (!isWebRuntime()) {
    return null;
  }

  const record = await runStoreRequest<WebStoredProfileImage | undefined>('readonly', (store) =>
    store.get(eventId)
  );

  if (!record) {
    return null;
  }

  return {
    ...record,
    bytes: record.bytes instanceof Uint8Array ? record.bytes : new Uint8Array(record.bytes),
  };
}

export async function hasWebProfileImage(eventId: string) {
  return (await getWebProfileImage(eventId)) !== null;
}

export async function deleteWebProfileImage(eventId: string) {
  if (!isWebRuntime()) {
    return;
  }

  await runStoreRequest('readwrite', (store) => store.delete(eventId));
}

export async function moveWebProfileImage(sourceEventId: string, targetEventId: string) {
  if (!isWebRuntime()) {
    return false;
  }

  const existing = await getWebProfileImage(sourceEventId);
  if (!existing) {
    return false;
  }

  await storeWebProfileImage(
    targetEventId,
    existing.bytes,
    existing.mimeType,
    existing.fileName
  );

  if (sourceEventId !== targetEventId) {
    await deleteWebProfileImage(sourceEventId);
  }

  return true;
}

export async function readFileLikeBytes(
  file: File | Blob,
  fallbackMimeType = 'image/jpeg',
  fallbackFileName = 'profile.jpg'
) {
  const buffer = await file.arrayBuffer();

  return {
    bytes: new Uint8Array(buffer),
    mimeType: file.type || fallbackMimeType,
    fileName: file instanceof File && file.name ? file.name : fallbackFileName,
  };
}
