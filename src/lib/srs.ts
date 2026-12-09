import type {
  ChunkItem,
  OutputPromptItem,
  SpeakDrillItem,
  SrsCardState,
  SrsRating,
  TrapItem,
  UnitModule,
} from '../types/schema';

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

export function getTodayDateKey(now = Date.now()): string {
  const d = new Date(now);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * FSRS-lite + SM-2 hybrid update.
 * - blocked (막힘): stability drops, due in 10 minutes (re-queued today), lapses + 1
 * - fuzzy (애매함): modest growth (1 day -> 3 days -> stability * 1.45)
 * - instant (1초 즉답): strong growth (2 days -> 6 days -> stability * easeFactor)
 */
export function scheduleSrsCard(
  prev: SrsCardState | undefined,
  cardId: string,
  unitId: string,
  rating: SrsRating,
  accuracyScore?: number,
  now = Date.now(),
): SrsCardState {
  const base: SrsCardState = prev ?? {
    cardId,
    unitId,
    stabilityDays: 0,
    difficulty: 5.0,
    easeFactor: 2.35,
    reps: 0,
    lapses: 0,
    lastReviewedAt: now,
    dueAt: now,
  };

  let { stabilityDays, difficulty, easeFactor, reps, lapses } = base;
  let nextDueMs = now;

  if (rating === 'blocked') {
    lapses += 1;
    reps = 0;
    difficulty = Math.min(10, Number((difficulty + 1.1).toFixed(2)));
    easeFactor = Math.max(1.3, Number((easeFactor - 0.2).toFixed(2)));
    stabilityDays = Math.max(0.25, Number((stabilityDays * 0.35).toFixed(2)));
    nextDueMs = now + 10 * MINUTE_MS; // Revisit within 10 mins
  } else if (rating === 'fuzzy') {
    reps += 1;
    difficulty = Math.min(10, Math.max(1, Number((difficulty + 0.15).toFixed(2))));
    easeFactor = Math.max(1.3, Number((easeFactor - 0.06).toFixed(2)));
    if (reps === 1) {
      stabilityDays = 1;
    } else if (reps === 2) {
      stabilityDays = 2.5;
    } else {
      stabilityDays = Number(Math.max(1.5, stabilityDays * 1.45).toFixed(2));
    }
    nextDueMs = now + Math.round(stabilityDays * DAY_MS);
  } else {
    // instant (1초 즉답)
    reps += 1;
    difficulty = Math.max(1, Number((difficulty - 0.35).toFixed(2)));
    easeFactor = Math.min(2.8, Number((easeFactor + 0.1).toFixed(2)));
    const accuracyBonus = accuracyScore !== undefined && accuracyScore >= 90 ? 1.12 : 1.0;
    if (reps === 1) {
      stabilityDays = 2;
    } else if (reps === 2) {
      stabilityDays = 6;
    } else {
      stabilityDays = Number((stabilityDays * easeFactor * accuracyBonus).toFixed(2));
    }
    nextDueMs = now + Math.round(stabilityDays * DAY_MS);
  }

  return {
    cardId,
    unitId,
    stabilityDays,
    difficulty,
    easeFactor,
    reps,
    lapses,
    lastScore: accuracyScore ?? base.lastScore,
    lastRating: rating,
    lastReviewedAt: now,
    dueAt: nextDueMs,
  };
}

/**
 * Estimates current memory retrievability (0..1) using FSRS exponential forgetting curve.
 */
export function estimateRetrievability(card: SrsCardState | undefined, now = Date.now()): number {
  if (!card || card.stabilityDays <= 0) return 0;
  const elapsedDays = Math.max(0, (now - card.lastReviewedAt) / DAY_MS);
  const r = Math.pow(0.9, elapsedDays / Math.max(0.25, card.stabilityDays));
  return Math.max(0, Math.min(1, r));
}

export interface UnitMasteryStats {
  unitId: string;
  unitNumber: number;
  title: string;
  titleKo: string;
  totalCards: number;
  practicedCards: number;
  dueCards: number;
  masteryPercent: number; // 0..100
  weakScore: number;      // higher = weaker / more urgent
  lapseCount: number;
  avgAccuracy: number | null;
}

export function computeUnitMastery(
  unit: UnitModule,
  srsCards: Record<string, SrsCardState>,
  now = Date.now(),
): UnitMasteryStats {
  const drills = unit.speakDrills;
  const totalCards = drills.length;
  let practicedCards = 0;
  let dueCards = 0;
  let masterySum = 0;
  let lapseCount = 0;
  let accSum = 0;
  let accCount = 0;

  for (const d of drills) {
    const state = srsCards[d.id];
    if (!state) continue;
    practicedCards += 1;
    lapseCount += state.lapses;
    if (state.dueAt <= now) dueCards += 1;

    const r = estimateRetrievability(state, now);
    const stabilityFactor = Math.min(1, state.stabilityDays / 14);
    const ratingWeight =
      state.lastRating === 'instant' ? 1 : state.lastRating === 'fuzzy' ? 0.65 : 0.25;
    masterySum += (0.55 * r + 0.25 * stabilityFactor + 0.2 * ratingWeight) * 100;

    if (typeof state.lastScore === 'number') {
      accSum += state.lastScore;
      accCount += 1;
    }
  }

  const masteryPercent = totalCards > 0 ? Math.round(masterySum / totalCards) : 0;
  const avgAccuracy = accCount > 0 ? Math.round(accSum / accCount) : null;
  const weakScore =
    lapseCount * 22 +
    dueCards * 12 +
    (practicedCards > 0 ? 100 - masteryPercent : 0);

  return {
    unitId: unit.id,
    unitNumber: unit.unitNumber,
    title: unit.title,
    titleKo: unit.titleKo,
    totalCards,
    practicedCards,
    dueCards,
    masteryPercent,
    weakScore,
    lapseCount,
    avgAccuracy,
  };
}

export interface RoutineSpeakItem {
  unit: UnitModule;
  drill: SpeakDrillItem;
  isReview: boolean;
}

export interface DailyRoutinePlan {
  focusUnit: UnitModule;
  reviewDrills: RoutineSpeakItem[];
  coreTraps: Array<{ unit: UnitModule; trap: TrapItem }>;
  coreChunks: Array<{ unit: UnitModule; chunk: ChunkItem }>;
  rapidSpeakDrills: RoutineSpeakItem[];
  outputPrompt: { unit: UnitModule; prompt: OutputPromptItem };
  estimatedMinutes: number;
  totalSteps: number;
}

/**
 * Automatically builds Today's 10-Minute One-Click Routine:
 * 1) Due SRS review cards (up to 4)
 * 2) Today's Focus Unit Core (2 Traps + 2 Chunks)
 * 3) 3-Second Instant Speak Sprint (4 drills from Focus Unit)
 * 4) 1-Line Real Business Output (1 prompt)
 */
export function buildDailyRoutine(
  units: UnitModule[],
  srsCards: Record<string, SrsCardState>,
  now = Date.now(),
): DailyRoutinePlan | null {
  if (units.length === 0) return null;

  // 1. Collect due review cards sorted by urgency (most overdue + highest difficulty)
  const dueItems: Array<{ item: RoutineSpeakItem; urgency: number }> = [];
  for (const unit of units) {
    for (const drill of unit.speakDrills) {
      const state = srsCards[drill.id];
      if (state && state.dueAt <= now) {
        const overdueDays = Math.max(0, (now - state.dueAt) / DAY_MS);
        const urgency = overdueDays * 10 + state.difficulty * 2 + state.lapses * 5;
        dueItems.push({
          item: { unit, drill, isReview: true },
          urgency,
        });
      }
    }
  }
  dueItems.sort((a, b) => b.urgency - a.urgency);
  const reviewDrills = dueItems.slice(0, 4).map((x) => x.item);

  // 2. Pick today's focus unit: first unit with mastery < 75%, else weakest unit
  const stats = units.map((u) => computeUnitMastery(u, srsCards, now));
  const nextUnmastered = stats.find((s) => s.masteryPercent < 75);
  const chosenStat =
    nextUnmastered ??
    [...stats].sort((a, b) => a.masteryPercent - b.masteryPercent)[0];
  const focusUnit = units.find((u) => u.id === chosenStat.unitId) ?? units[0];

  // 3. Pick core traps & chunks from focus unit (prioritizing B2B + 1 daily mix)
  const coreTraps = focusUnit.traps.slice(0, 2).map((trap) => ({ unit: focusUnit, trap }));
  const coreChunks = focusUnit.chunks.slice(0, 2).map((chunk) => ({ unit: focusUnit, chunk }));

  // 4. Pick 4 rapid-fire speak drills (unseen or lowest stability first)
  const sortedFocusDrills = [...focusUnit.speakDrills].sort((a, b) => {
    const sa = srsCards[a.id];
    const sb = srsCards[b.id];
    if (!sa && sb) return -1;
    if (sa && !sb) return 1;
    if (!sa && !sb) return 0;
    return sa.stabilityDays - sb.stabilityDays;
  });

  const rapidSpeakDrills: RoutineSpeakItem[] = sortedFocusDrills.slice(0, 4).map((drill) => ({
    unit: focusUnit,
    drill,
    isReview: Boolean(srsCards[drill.id]),
  }));

  const outputPrompt = {
    unit: focusUnit,
    prompt: focusUnit.outputPrompts[0] ?? {
      id: `${focusUnit.id}-default-out`,
      domain: 'b2b' as const,
      situationKo: `${focusUnit.title} 문법을 활용해 오늘 실무에서 바로 쓸 영어 문장 1줄을 작성해 보세요.`,
      starter: '',
      sample: focusUnit.speakDrills[0]?.target ?? '',
    },
  };

  const totalSteps =
    reviewDrills.length +
    coreTraps.length +
    coreChunks.length +
    rapidSpeakDrills.length +
    1;

  const estimatedMinutes = Math.max(6, Math.min(12, Math.round(totalSteps * 0.85)));

  return {
    focusUnit,
    reviewDrills,
    coreTraps,
    coreChunks,
    rapidSpeakDrills,
    outputPrompt,
    estimatedMinutes,
    totalSteps,
  };
}

/**
 * Builds a 3-Minute Quick Review queue for Fold 7 Cover Screen (< 720px)
 * or Weak Grammar Mixed Review from Dashboard.
 */
export function buildMixedSpeakQueue(
  units: UnitModule[],
  srsCards: Record<string, SrsCardState>,
  options: { weakOnly?: boolean; limit?: number } = {},
  now = Date.now(),
): RoutineSpeakItem[] {
  const { weakOnly = false, limit = 6 } = options;
  const scored: Array<{ item: RoutineSpeakItem; score: number }> = [];

  for (const unit of units) {
    for (const drill of unit.speakDrills) {
      const state = srsCards[drill.id];
      const isWeak = Boolean(
        state &&
          (state.lapses > 0 ||
            state.lastRating === 'blocked' ||
            state.lastRating === 'fuzzy' ||
            (state.lastScore !== undefined && state.lastScore < 75)),
      );
      if (weakOnly && !isWeak) continue;

      let priority = 30;
      if (!state) {
        priority = 45; // unseen
      } else {
        const isDue = state.dueAt <= now;
        priority =
          (isDue ? 100 : 10) +
          state.lapses * 25 +
          state.difficulty * 4 -
          Math.min(30, state.stabilityDays);
      }

      scored.push({
        item: { unit, drill, isReview: Boolean(state) },
        score: priority,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.item);
}

export function formatNextDueKo(dueAt: number, now = Date.now()): string {
  const diffMs = dueAt - now;
  if (diffMs <= 0) return '지금 복습';
  const mins = Math.round(diffMs / MINUTE_MS);
  if (mins < 60) return `${mins}분 뒤`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}시간 뒤`;
  const days = Math.round(hours / 24);
  return `${days}일 뒤`;
}

export function calculateStreakDays(
  studyLogs: Record<string, { drillsCompleted: number; routineCompleted: boolean }>,
  now = Date.now(),
): number {
  let streak = 0;
  let cursor = now;
  const todayKey = getTodayDateKey(cursor);
  const todayLog = studyLogs[todayKey];
  if (!todayLog || (todayLog.drillsCompleted === 0 && !todayLog.routineCompleted)) {
    // Allow streak to continue from yesterday if user hasn't finished today yet
    cursor -= DAY_MS;
  }
  for (let i = 0; i < 365; i++) {
    const key = getTodayDateKey(cursor);
    const entry = studyLogs[key];
    if (entry && (entry.drillsCompleted > 0 || entry.routineCompleted)) {
      streak += 1;
      cursor -= DAY_MS;
    } else {
      break;
    }
  }
  return streak;
}
