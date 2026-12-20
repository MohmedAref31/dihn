export const SW_AUTH_DB_NAME = 'dihn-sw-bridge';
export const SW_AUTH_STORE = 'config';
export const SW_AUTH_KEY = 'auth';

export interface SwAuthConfig {
  token: string;
  apiBase: string;
  timezone: string;
}

function getIndexedDb(): IDBFactory | null {
  if (typeof globalThis === 'undefined') return null;
  const candidate = (globalThis as { indexedDB?: IDBFactory }).indexedDB;
  return candidate ?? null;
}

function openAuthDb(): Promise<IDBDatabase | null> {
  const idb = getIndexedDb();
  if (!idb) return Promise.resolve(null);

  return new Promise((resolve) => {
    try {
      const req = idb.open(SW_AUTH_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SW_AUTH_STORE)) {
          db.createObjectStore(SW_AUTH_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

let writeChain: Promise<void> = Promise.resolve();

function enqueueWrite(task: () => Promise<void>): Promise<void> {
  const next = writeChain.then(task, task);
  writeChain = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

export function syncSwAuthConfig(config: SwAuthConfig): Promise<void> {
  return enqueueWrite(async () => {
    const cleanToken = config.token.trim();
    if (!cleanToken) {
      await clearSwAuthConfigRaw();
      return;
    }
    const db = await openAuthDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(SW_AUTH_STORE, 'readwrite');
        tx.objectStore(SW_AUTH_STORE).put(
          {
            token: cleanToken,
            apiBase: config.apiBase.replace(/\/$/, ''),
            timezone: config.timezone || 'Africa/Cairo',
          },
          SW_AUTH_KEY,
        );
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      } catch {
        try {
          db.close();
        } catch {
          // ignore
        }
        resolve();
      }
    });
  });
}

async function clearSwAuthConfigRaw(): Promise<void> {
  const db = await openAuthDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(SW_AUTH_STORE, 'readwrite');
      tx.objectStore(SW_AUTH_STORE).delete(SW_AUTH_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      try {
        db.close();
      } catch {
        // ignore
      }
      resolve();
    }
  });
}

export function clearSwAuthConfig(): Promise<void> {
  return enqueueWrite(clearSwAuthConfigRaw);
}

export async function readSwAuthConfig(): Promise<SwAuthConfig | null> {
  const db = await openAuthDb();
  if (!db) return null;
  return new Promise<SwAuthConfig | null>((resolve) => {
    try {
      const tx = db.transaction(SW_AUTH_STORE, 'readonly');
      const req = tx.objectStore(SW_AUTH_STORE).get(SW_AUTH_KEY);
      req.onsuccess = () => {
        db.close();
        const val = req.result as Partial<SwAuthConfig> | undefined;
        if (val && typeof val.token === 'string' && typeof val.apiBase === 'string') {
          resolve({
            token: val.token,
            apiBase: val.apiBase,
            timezone: typeof val.timezone === 'string' ? val.timezone : 'Africa/Cairo',
          });
          return;
        }
        resolve(null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      try {
        db.close();
      } catch {
        // ignore
      }
      resolve(null);
    }
  });
}
