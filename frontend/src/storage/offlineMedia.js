const DATABASE_NAME = 'ownmedia-library';
const DATABASE_VERSION = 1;
const MEDIA_STORE = 'media';

let databasePromise;

const openDatabase = () => {
  if (!('indexedDB' in window)) {
    return Promise.reject(new Error('Offline media storage is not supported in this browser.'));
  }

  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = window.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(MEDIA_STORE)) {
          database.createObjectStore(MEDIA_STORE, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => {
        const database = request.result;
        database.onversionchange = () => {
          database.close();
          databasePromise = undefined;
        };
        resolve(database);
      };

      request.onerror = () => {
        databasePromise = undefined;
        reject(request.error || new Error('Could not open offline media storage.'));
      };

      request.onblocked = () => {
        databasePromise = undefined;
        reject(new Error('Offline media storage is blocked by another open app tab.'));
      };
    });
  }

  return databasePromise;
};

const withMediaStore = async (mode, action) => {
  const database = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(MEDIA_STORE, mode);
    let result;

    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () => reject(transaction.error || new Error('Offline media storage failed.'));
    transaction.onabort = () => reject(transaction.error || new Error('Offline media storage was interrupted.'));

    action(transaction.objectStore(MEDIA_STORE), (value) => {
      result = value;
    });
  });
};

export const saveOfflineMedia = (id, blob) =>
  withMediaStore('readwrite', (store) => {
    store.put({ id, blob });
  });

export const getOfflineMedia = (id) =>
  withMediaStore('readonly', (store, setResult) => {
    const request = store.get(id);
    request.onsuccess = () => setResult(request.result?.blob || null);
  });

export const deleteOfflineMedia = (id) =>
  withMediaStore('readwrite', (store) => {
    store.delete(id);
  });
