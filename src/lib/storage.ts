import type { AppPersistedState } from '../types/schema';

const DB_NAME = 'sk_english_smart_v3';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const STATE_KEY = 'primary';
const LS_BACKUP_KEY = 'sk_english_smart_v3_snapshot';

export const DEFAULT_STATE: AppPersistedState = {
  version: 3,
  updatedAt: 0,
  srsCards: {},
  annotations: [],
  sentences: [],
  shadowLoops: [],
  customUnits: [],
  studyLogs: {},
  completedUnitSteps: {},
  settings: {
    theme: 'paper',
    ttsLang: 'en-US',
    ttsRate: 1.0,
    preferredInput: 'voice',
    dailyGoalDrills: 10,
    syncEnabled: false,
  },
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function hydrateState(raw: Partial<AppPersistedState> | null | undefined): AppPersistedState {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_STATE };
  return {
    ...DEFAULT_STATE,
    ...raw,
    settings: {
      ...DEFAULT_STATE.settings,
      ...(raw.settings ?? {}),
    },
    srsCards: raw.srsCards ?? {},
    annotations: Array.isArray(raw.annotations) ? raw.annotations : [],
    sentences: Array.isArray(raw.sentences) ? raw.sentences : [],
    shadowLoops: Array.isArray(raw.shadowLoops) ? raw.shadowLoops : [],
    customUnits: Array.isArray(raw.customUnits) ? raw.customUnits : [],
    studyLogs: raw.studyLogs ?? {},
    completedUnitSteps: raw.completedUnitSteps ?? {},
  };
}

export async function loadPersistedState(): Promise<AppPersistedState> {
  try {
    const db = await openDb();
    const idbData = await new Promise<AppPersistedState | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(STATE_KEY);
      req.onsuccess = () => resolve(req.result as AppPersistedState | undefined);
      req.onerror = () => reject(req.error);
    });
    if (idbData) {
      return hydrateState(idbData);
    }
  } catch {
    // Fall back to localStorage below
  }

  try {
    const lsRaw = localStorage.getItem(LS_BACKUP_KEY);
    if (lsRaw) {
      return hydrateState(JSON.parse(lsRaw));
    }
  } catch {
    // Ignore corrupt localStorage
  }

  return { ...DEFAULT_STATE };
}

export async function savePersistedState(state: AppPersistedState): Promise<void> {
  // Fast localStorage write for instant cold-boot / fallback
  try {
    localStorage.setItem(LS_BACKUP_KEY, JSON.stringify(state));
  } catch {
    // Quota exceeded on localStorage is fine since IndexedDB holds full payload
  }

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(state, STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Offline fallback already saved to localStorage
  }
}
