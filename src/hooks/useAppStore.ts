import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { mergeUnits } from '../data/unitRegistry';
import {
  connectFirebaseSync,
  parseFirebaseConfig,
  type SyncSession,
  type SyncStatus,
} from '../lib/firebaseSync';
import {
  calculateStreakDays,
  getTodayDateKey,
  scheduleSrsCard,
} from '../lib/srs';
import { DEFAULT_STATE, loadPersistedState, savePersistedState } from '../lib/storage';
import type {
  AppPersistedState,
  SavedSentence,
  SavedShadowLoop,
  ScanAnnotation,
  SrsRating,
  UnitModule,
  UserSettings,
} from '../types/schema';

export function useAppStore() {
  const [state, setState] = useState<AppPersistedState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('offline');
  const [syncMessage, setSyncMessage] = useState<string>('');

  const syncSessionRef = useRef<SyncSession | null>(null);
  const applyingRemoteRef = useRef(false);

  // Initial load from IndexedDB / localStorage
  useEffect(() => {
    let mounted = true;
    loadPersistedState().then((loaded) => {
      if (!mounted) return;
      setState(loaded);
      setHydrated(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Apply theme class on document root
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'slate') {
      root.classList.add('theme-slate');
    } else {
      root.classList.remove('theme-slate');
    }
  }, [state.settings.theme]);

  // Persist locally & optionally push to Firebase Spark Firestore
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      savePersistedState(state);
      if (syncSessionRef.current && !applyingRemoteRef.current) {
        syncSessionRef.current.push(state).catch(() => {
          setSyncStatus('error');
          setSyncMessage('동기화 업로드 실패 (오프라인 저장됨)');
        });
      }
      applyingRemoteRef.current = false;
    }, 350);
    return () => window.clearTimeout(timer);
  }, [state, hydrated]);

  // Connect Firebase Spark Firestore when enabled
  useEffect(() => {
    if (!hydrated) return;
    syncSessionRef.current?.disconnect();
    syncSessionRef.current = null;

    if (!state.settings.syncEnabled) {
      setSyncStatus('offline');
      setSyncMessage('');
      return;
    }

    const cfg = parseFirebaseConfig(state.settings.firebaseConfigJson);
    const pass = state.settings.syncPassphrase ?? '';
    if (!cfg || pass.trim().length < 8) {
      setSyncStatus('offline');
      setSyncMessage('Firebase 설정 및 8자 이상 패스프레이즈 필요');
      return;
    }

    let cancelled = false;
    connectFirebaseSync(
      cfg,
      pass,
      (remote) => {
        if (cancelled) return;
        setState((prev) => {
          if (remote.updatedAt <= prev.updatedAt) return prev;
          applyingRemoteRef.current = true;
          return {
            ...prev,
            ...remote,
            settings: {
              ...prev.settings,
              ...(remote.settings ?? {}),
              firebaseConfigJson: prev.settings.firebaseConfigJson,
              syncPassphrase: prev.settings.syncPassphrase,
              syncEnabled: prev.settings.syncEnabled,
            },
          };
        });
      },
      (status, msg) => {
        if (cancelled) return;
        setSyncStatus(status);
        setSyncMessage(msg ?? '');
      },
    )
      .then((session) => {
        if (cancelled) {
          session.disconnect();
        } else {
          syncSessionRef.current = session;
        }
      })
      .catch(() => {
        // Error status already reported
      });

    return () => {
      cancelled = true;
      syncSessionRef.current?.disconnect();
      syncSessionRef.current = null;
    };
  }, [
    hydrated,
    state.settings.syncEnabled,
    state.settings.firebaseConfigJson,
    state.settings.syncPassphrase,
  ]);

  const units = useMemo(() => mergeUnits(state.customUnits), [state.customUnits]);

  const mutate = useCallback((updater: (prev: AppPersistedState) => AppPersistedState) => {
    setState((prev) => ({
      ...updater(prev),
      updatedAt: Date.now(),
    }));
  }, []);

  const recordSrsRating = useCallback(
    (cardId: string, unitId: string, rating: SrsRating, accuracyScore?: number) => {
      mutate((prev) => {
        const nextCard = scheduleSrsCard(
          prev.srsCards[cardId],
          cardId,
          unitId,
          rating,
          accuracyScore,
        );
        const today = getTodayDateKey();
        const prevLog = prev.studyLogs[today] ?? {
          dateKey: today,
          minutes: 0,
          drillsCompleted: 0,
          routineCompleted: false,
        };
        return {
          ...prev,
          srsCards: {
            ...prev.srsCards,
            [cardId]: nextCard,
          },
          studyLogs: {
            ...prev.studyLogs,
            [today]: {
              ...prevLog,
              drillsCompleted: prevLog.drillsCompleted + 1,
              minutes: Number((prevLog.minutes + 0.6).toFixed(1)),
            },
          },
        };
      });
    },
    [mutate],
  );

  const markRoutineCompleted = useCallback(() => {
    mutate((prev) => {
      const today = getTodayDateKey();
      const prevLog = prev.studyLogs[today] ?? {
        dateKey: today,
        minutes: 0,
        drillsCompleted: 0,
        routineCompleted: false,
      };
      return {
        ...prev,
        studyLogs: {
          ...prev.studyLogs,
          [today]: {
            ...prevLog,
            routineCompleted: true,
            minutes: Math.max(10, Math.round(prevLog.minutes + 3)),
          },
        },
      };
    });
  }, [mutate]);

  const markUnitStepDone = useCallback(
    (unitId: string, step: number) => {
      mutate((prev) => {
        const existing = prev.completedUnitSteps[unitId] ?? [];
        if (existing.includes(step)) return prev;
        return {
          ...prev,
          completedUnitSteps: {
            ...prev.completedUnitSteps,
            [unitId]: [...existing, step].sort((a, b) => a - b),
          },
        };
      });
    },
    [mutate],
  );

  const addAnnotation = useCallback(
    (ann: Omit<ScanAnnotation, 'id' | 'createdAt'>) => {
      mutate((prev) => ({
        ...prev,
        annotations: [
          ...prev.annotations,
          { ...ann, id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, createdAt: Date.now() },
        ],
      }));
    },
    [mutate],
  );

  const updateAnnotation = useCallback(
    (id: string, patch: Partial<Pick<ScanAnnotation, 'note' | 'expression' | 'color'>>) => {
      mutate((prev) => ({
        ...prev,
        annotations: prev.annotations.map((a) => (a.id === id ? { ...a, ...patch } : a)),
      }));
    },
    [mutate],
  );

  const deleteAnnotation = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        annotations: prev.annotations.filter((a) => a.id !== id),
      }));
    },
    [mutate],
  );

  const saveMySentence = useCallback(
    (entry: Omit<SavedSentence, 'id' | 'createdAt'>) => {
      mutate((prev) => {
        const today = getTodayDateKey();
        const prevLog = prev.studyLogs[today] ?? {
          dateKey: today,
          minutes: 0,
          drillsCompleted: 0,
          routineCompleted: false,
        };
        return {
          ...prev,
          sentences: [
            {
              ...entry,
              id: `sent-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              createdAt: Date.now(),
            },
            ...prev.sentences,
          ],
          studyLogs: {
            ...prev.studyLogs,
            [today]: {
              ...prevLog,
              drillsCompleted: prevLog.drillsCompleted + 1,
              minutes: Number((prevLog.minutes + 1).toFixed(1)),
            },
          },
        };
      });
    },
    [mutate],
  );

  const deleteMySentence = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        sentences: prev.sentences.filter((s) => s.id !== id),
      }));
    },
    [mutate],
  );

  const saveShadowLoop = useCallback(
    (loop: Omit<SavedShadowLoop, 'id' | 'createdAt'>) => {
      mutate((prev) => ({
        ...prev,
        shadowLoops: [
          {
            ...loop,
            id: `loop-${Date.now()}`,
            createdAt: Date.now(),
          },
          ...prev.shadowLoops,
        ],
      }));
    },
    [mutate],
  );

  const deleteShadowLoop = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        shadowLoops: prev.shadowLoops.filter((l) => l.id !== id),
      }));
    },
    [mutate],
  );

  const updateSettings = useCallback(
    (patch: Partial<UserSettings>) => {
      mutate((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          ...patch,
        },
      }));
    },
    [mutate],
  );

  const importUnits = useCallback(
    (incoming: UnitModule[]) => {
      mutate((prev) => {
        const map = new Map<string, UnitModule>();
        for (const u of prev.customUnits) map.set(u.id, u);
        for (const u of incoming) {
          const existing = map.get(u.id);
          if (existing) {
            map.set(u.id, {
              ...existing,
              ...u,
              traps: [...existing.traps, ...u.traps],
              chunks: [...existing.chunks, ...u.chunks],
              speakDrills: [...existing.speakDrills, ...u.speakDrills],
              outputPrompts: [...existing.outputPrompts, ...u.outputPrompts],
            });
          } else {
            map.set(u.id, u);
          }
        }
        return {
          ...prev,
          customUnits: Array.from(map.values()),
        };
      });
    },
    [mutate],
  );

  const restoreBackup = useCallback(
    (backup: Partial<AppPersistedState>) => {
      mutate((prev) => ({
        ...prev,
        ...backup,
        settings: {
          ...prev.settings,
          ...(backup.settings ?? {}),
        },
      }));
    },
    [mutate],
  );

  const streakDays = useMemo(() => calculateStreakDays(state.studyLogs), [state.studyLogs]);
  const todayLog = state.studyLogs[getTodayDateKey()];

  return {
    state,
    hydrated,
    units,
    streakDays,
    todayLog,
    syncStatus,
    syncMessage,
    recordSrsRating,
    markRoutineCompleted,
    markUnitStepDone,
    addAnnotation,
    updateAnnotation,
    deleteAnnotation,
    saveMySentence,
    deleteMySentence,
    saveShadowLoop,
    deleteShadowLoop,
    updateSettings,
    importUnits,
    restoreBackup,
  };
}
