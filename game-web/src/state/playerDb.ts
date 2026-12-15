import { GameMode, MountainSectorId, SessionState } from '../types/game';

export const DB_NAME = 'alpen_player_db';
export const DB_VERSION = 1;
export const STORE_PROFILE = 'profile';
export const STORE_RUNS = 'runs';
const MAX_RUN_HISTORY = 50;

export interface StoredProfileRecord {
  id: 'active';
  updatedAt: number;
  data: SessionState;
}

export interface RunHistoryRecord {
  id?: number;
  timestamp: number;
  mode: GameMode;
  sector: MountainSectorId;
  equipmentId: string;
  apparelId: string;
  score: number;
  honorEarned: number;
  elapsedSec: number;
  crashed: boolean;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;
let writeChain: Promise<void> = Promise.resolve();

function openPlayerDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window) || !window.indexedDB) {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_PROFILE)) {
          db.createObjectStore(STORE_PROFILE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_RUNS)) {
          db.createObjectStore(STORE_RUNS, { keyPath: 'id', autoIncrement: true });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

function enqueueWrite(task: () => Promise<void>): Promise<void> {
  const next = writeChain.then(task, task).catch(() => undefined);
  writeChain = next;
  return next;
}

export async function readProfileFromDb(): Promise<StoredProfileRecord | null> {
  const db = await openPlayerDb();
  if (!db) return null;

  return new Promise<StoredProfileRecord | null>((resolve) => {
    try {
      const tx = db.transaction(STORE_PROFILE, 'readonly');
      const store = tx.objectStore(STORE_PROFILE);
      const req = store.get('active');
      req.onsuccess = () => {
        const val = req.result as StoredProfileRecord | undefined;
        resolve(val && val.id === 'active' && val.data ? val : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function writeProfileToDb(data: SessionState, updatedAt: number): Promise<void> {
  return enqueueWrite(async () => {
    const db = await openPlayerDb();
    if (!db) return;

    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_PROFILE, 'readwrite');
        tx.objectStore(STORE_PROFILE).put({
          id: 'active',
          updatedAt,
          data,
        } satisfies StoredProfileRecord);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  });
}

export function recordRunInDb(entry: Omit<RunHistoryRecord, 'id'>): Promise<void> {
  return enqueueWrite(async () => {
    const db = await openPlayerDb();
    if (!db) return;

    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_RUNS, 'readwrite');
        const store = tx.objectStore(STORE_RUNS);
        store.add(entry);

        const keysReq = store.getAllKeys();
        keysReq.onsuccess = () => {
          const keys = keysReq.result;
          if (Array.isArray(keys) && keys.length > MAX_RUN_HISTORY) {
            const excess = keys.length - MAX_RUN_HISTORY;
            for (let i = 0; i < excess; i++) {
              store.delete(keys[i]);
            }
          }
        };

        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  });
}

export function resetPlayerDb(fresh: SessionState, updatedAt: number): Promise<void> {
  return enqueueWrite(async () => {
    const db = await openPlayerDb();
    if (!db) return;

    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction([STORE_PROFILE, STORE_RUNS], 'readwrite');
        tx.objectStore(STORE_RUNS).clear();
        tx.objectStore(STORE_PROFILE).put({
          id: 'active',
          updatedAt,
          data: fresh,
        } satisfies StoredProfileRecord);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  });
}
