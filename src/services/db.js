/**
 * KaryaLink v5 — Built-in IndexedDB Database & Binary File Storage Engine (MIT)
 * Automatically persists storefront state, e-wallet configs, orders, rollback snapshots,
 * and large uploaded binary files (Blob) with zero external server required.
 */

const DB_NAME = 'KaryaLinkDB_v5';
const DB_VERSION = 1;

function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB tidak tersedia di browser ini.'));
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('files')) db.createObjectStore('files', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('snapshots')) db.createObjectStore('snapshots', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function dbSaveState(stateObj) {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put({ key: 'app_state', value: stateObj, updatedAt: Date.now() });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    return false;
  }
}

export async function dbLoadState() {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('kv', 'readonly');
      const req = tx.objectStore('kv').get('app_state');
      req.onsuccess = () => resolve(req.result ? req.result.value : null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function dbSaveFileBlob(fileMeta, blob) {
  const db = await openDB();
  const id = fileMeta.id || ('file-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7));
  const record = {
    id,
    name: fileMeta.name,
    size: fileMeta.size || blob.size || 0,
    mime: fileMeta.mime || blob.type || 'application/octet-stream',
    assetType: fileMeta.type || 'zip',
    uploadedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    blob
  };
  await new Promise((resolve, reject) => {
    const tx = db.transaction('files', 'readwrite');
    tx.objectStore('files').put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return { id: record.id, name: record.name, size: record.size, mime: record.mime, assetType: record.assetType, uploadedAt: record.uploadedAt };
}

export async function dbGetFileBlob(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', 'readonly');
    const req = tx.objectStore('files').get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function dbListFiles() {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('files', 'readonly');
      const req = tx.objectStore('files').getAll();
      req.onsuccess = () => {
        const list = (req.result || []).map(({ id, name, size, mime, assetType, uploadedAt }) => ({ id, name, size, mime, assetType, uploadedAt }));
        resolve(list.sort((a, b) => (b.uploadedAt || '').localeCompare(a.uploadedAt || '')));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function dbDeleteFile(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', 'readwrite');
    tx.objectStore('files').delete(id);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbCreateSnapshot(label, stateObj) {
  try {
    const db = await openDB();
    const id = 'snap-' + Date.now();
    const snap = {
      id,
      label,
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      data: JSON.parse(JSON.stringify(stateObj))
    };
    await new Promise((resolve, reject) => {
      const tx = db.transaction('snapshots', 'readwrite');
      tx.objectStore('snapshots').put(snap);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return { id: snap.id, label: snap.label, createdAt: snap.createdAt };
  } catch {
    return null;
  }
}

export async function dbListSnapshots() {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('snapshots', 'readonly');
      const req = tx.objectStore('snapshots').getAll();
      req.onsuccess = () => {
        const items = (req.result || []).map(({ id, label, createdAt }) => ({ id, label, createdAt }));
        resolve(items.sort((a, b) => b.id.localeCompare(a.id)).slice(0, 8));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function dbGetSnapshot(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('snapshots', 'readonly');
    const req = tx.objectStore('snapshots').get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function dbEstimateQuota() {
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      return { used: est.usage || 0, quota: est.quota || 0 };
    }
  } catch {}
  return { used: 0, quota: 0 };
}
