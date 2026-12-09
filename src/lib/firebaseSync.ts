import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  doc,
  getFirestore,
  onSnapshot,
  setDoc,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import type { AppPersistedState } from '../types/schema';

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

export type SyncStatus = 'offline' | 'connecting' | 'synced' | 'error';

export function getEnvFirebaseConfig(): FirebaseWebConfig | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  const appId = import.meta.env.VITE_FIREBASE_APP_ID;
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;
  if (!apiKey || !projectId || !appId || !authDomain) return null;
  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId,
  };
}

export function parseFirebaseConfig(jsonText?: string): FirebaseWebConfig | null {
  if (!jsonText?.trim()) return getEnvFirebaseConfig();
  try {
    const parsed = JSON.parse(jsonText);
    if (parsed && parsed.apiKey && parsed.projectId && parsed.appId) {
      return parsed as FirebaseWebConfig;
    }
  } catch {
    return null;
  }
  return null;
}

async function hashPassphrase(passphrase: string): Promise<string> {
  const clean = passphrase.trim();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clean));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 32);
  }
  // Simple fallback hash for non-secure dev context
  let h = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    h ^= clean.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `room_${(h >>> 0).toString(16).padStart(16, '0')}`;
}

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;
let cachedProjectId: string | null = null;

function ensureFirestore(config: FirebaseWebConfig): Firestore {
  if (cachedDb && cachedProjectId === config.projectId) {
    return cachedDb;
  }
  const existing = getApps().find((a) => a.name === 'sk-english-sync');
  cachedApp = existing ?? initializeApp(config, 'sk-english-sync');
  cachedDb = getFirestore(cachedApp);
  cachedProjectId = config.projectId;
  return cachedDb;
}

export interface SyncSession {
  push: (state: AppPersistedState) => Promise<void>;
  disconnect: () => void;
}

/**
 * Connects to Firebase Spark (Free Plan) Firestore for real-time Fold 7 <-> PC sync.
 * Strips sensitive firebaseConfigJson & passphrase before uploading to Firestore.
 */
export async function connectFirebaseSync(
  config: FirebaseWebConfig,
  passphrase: string,
  onRemoteState: (remote: AppPersistedState) => void,
  onStatus: (status: SyncStatus, message?: string) => void,
): Promise<SyncSession> {
  if (passphrase.trim().length < 8) {
    onStatus('error', '동기화 패스프레이즈는 8자 이상 입력해 주세요.');
    throw new Error('Passphrase too short');
  }

  onStatus('connecting');
  const db = ensureFirestore(config);
  const roomId = await hashPassphrase(passphrase);
  const docRef = doc(db, 'sk_english_rooms', roomId);

  let unsubscribe: Unsubscribe | null = null;
  unsubscribe = onSnapshot(
    docRef,
    (snap) => {
      onStatus('synced');
      if (snap.exists()) {
        const data = snap.data() as AppPersistedState;
        if (data && typeof data.updatedAt === 'number') {
          onRemoteState(data);
        }
      }
    },
    (err) => {
      onStatus('error', err.message || 'Firestore 연결 오류');
    },
  );

  return {
    push: async (state: AppPersistedState) => {
      const sanitized: AppPersistedState = {
        ...state,
        settings: {
          ...state.settings,
          firebaseConfigJson: undefined,
          syncPassphrase: undefined,
        },
      };
      await setDoc(docRef, sanitized, { merge: true });
    },
    disconnect: () => {
      unsubscribe?.();
      unsubscribe = null;
      onStatus('offline');
    },
  };
}
