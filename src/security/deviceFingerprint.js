// Persistent Device Binding Identifier
// Prevents multi-account buddy punching (checking in 2 students from the same phone in one session).

const DEVICE_LS_KEY = 'bbt_device_binding_v1';
const IDB_NAME = 'bbt_english_device_db';
const IDB_STORE = 'meta';

function randomToken() {
  const arr = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

function readIdbToken() {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const tx = req.result.transaction(IDB_STORE, 'readonly');
          const getReq = tx.objectStore(IDB_STORE).get('token');
          getReq.onsuccess = () => resolve(getReq.result || null);
          getReq.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function writeIdbToken(token) {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve();
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const tx = req.result.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put(token, 'token');
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      };
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function sha256Hex(str) {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
    }
  } catch {
    // fallback
  }
  return str.slice(0, 24);
}

let cachedDeviceHash = null;

export async function getDeviceHash() {
  if (cachedDeviceHash) return cachedDeviceHash;

  let token = null;
  try {
    token = localStorage.getItem(DEVICE_LS_KEY);
  } catch {
    // ignore
  }
  if (!token) {
    token = await readIdbToken();
  }
  if (!token) {
    token = randomToken();
  }
  try {
    localStorage.setItem(DEVICE_LS_KEY, token);
  } catch {
    // ignore
  }
  await writeIdbToken(token);

  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  const screenSig = typeof screen !== 'undefined' ? `${screen.width}x${screen.height}` : '';
  const platform = typeof navigator !== 'undefined' ? navigator.platform || '' : '';
  cachedDeviceHash = await sha256Hex(`${token}::${tz}::${screenSig}::${platform}`);
  return cachedDeviceHash;
}
