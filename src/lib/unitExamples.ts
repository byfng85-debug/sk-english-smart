import type { ChunkItem, DomainType, UnitModule } from '../types/schema';

export interface UnitExampleRow {
  id: string;
  en: string;
  ko: string;
  domain: DomainType;
  badge?: string;
  sectionRef?: string;
  handcraftedChunks?: string[];
  mutations?: ChunkItem['mutations'];
}

const PREPOSITION_BREAKS = new Set([
  'for',
  'from',
  'with',
  'at',
  'on',
  'in',
  'to',
  'before',
  'after',
  'while',
  'about',
  'until',
  'per',
  'so',
  'but',
  'and',
]);

const VERB_START_BREAKS = new Set([
  'is',
  'are',
  'am',
  "isn't",
  "aren't",
  'always',
  'usually',
  'often',
  'sometimes',
  'never',
  'still',
  'currently',
]);

/**
 * Splits an English sentence into 3~5 natural phrase chunks (sense groups)
 * suitable for fast chunk-assembly drills without tiny 1-word fragments.
 */
export function splitSentenceIntoNaturalChunks(sentence: string): string[] {
  const trimmed = sentence.trim().replace(/\s+/g, ' ');
  if (!trimmed) return [];

  // 1. First split on strong punctuation boundaries (sentence/dialogue breaks)
  const majorParts = trimmed
    .split(/(?<=[.?!])\s+|\s+—\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  // If already 3~5 clean clauses, return directly
  if (majorParts.length >= 3 && majorParts.length <= 5) {
    return majorParts;
  }

  // Otherwise split each major part along natural phrase boundaries
  const rawChunks: string[] = [];

  for (const part of majorParts) {
    const words = part.split(' ');
    if (words.length <= 3) {
      rawChunks.push(part);
      continue;
    }

    let current: string[] = [];
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const lower = w.toLowerCase().replace(/[^a-z']/g, '');
      const prevEndsComma = i > 0 && words[i - 1].endsWith(',');

      const shouldBreakBefore =
        current.length >= 2 &&
        words.length - i >= 2 &&
        (prevEndsComma ||
          PREPOSITION_BREAKS.has(lower) ||
          (VERB_START_BREAKS.has(lower) && current.length >= 2 && current.length <= 4));

      if (shouldBreakBefore) {
        rawChunks.push(current.join(' '));
        current = [w];
      } else {
        current.push(w);
      }
    }
    if (current.length > 0) {
      rawChunks.push(current.join(' '));
    }
  }

  // Merge until chunk count is in the sweet spot (3~5 chunks)
  let chunks = [...rawChunks];
  while (chunks.length > 5) {
    // Merge the shortest adjacent pair
    let bestIdx = 0;
    let bestLen = Infinity;
    for (let i = 0; i < chunks.length - 1; i++) {
      const combined = chunks[i].length + chunks[i + 1].length;
      if (combined < bestLen) {
        bestLen = combined;
        bestIdx = i;
      }
    }
    chunks.splice(bestIdx, 2, `${chunks[bestIdx]} ${chunks[bestIdx + 1]}`);
  }

  // If a longer single sentence ended up as only 2 chunks, bisect the longer chunk
  if (chunks.length === 2) {
    const longestIdx = chunks[0].length >= chunks[1].length ? 0 : 1;
    const words = chunks[longestIdx].split(' ');
    if (words.length >= 4) {
      const mid = Math.ceil(words.length / 2);
      chunks.splice(longestIdx, 1, words.slice(0, mid).join(' '), words.slice(mid).join(' '));
    }
  } else if (chunks.length === 1) {
    const words = chunks[0].split(' ');
    if (words.length >= 4) {
      const step = Math.ceil(words.length / 3);
      chunks = [
        words.slice(0, step).join(' '),
        words.slice(step, step * 2).join(' '),
        words.slice(step * 2).join(' '),
      ].filter(Boolean);
    }
  }

  return chunks.filter(Boolean);
}

/**
 * Single source of truth for all deduplicated practical sentences in a Unit.
 * Used identically by ExampleBankPane (left) and StepChunkBuilder 'All' mode (right).
 */
export function buildUnitExampleList(unit: UnitModule): UnitExampleRow[] {
  const seen = new Set<string>();
  const list: UnitExampleRow[] = [];

  const pushUnique = (row: UnitExampleRow) => {
    const key = row.en.trim().toLowerCase().replace(/[.?!]+$/, '');
    if (!key || seen.has(key)) return;
    seen.add(key);
    list.push(row);
  };

  // 1. Core speak drills
  for (const d of unit.speakDrills) {
    pushUnique({
      id: d.id,
      en: d.target,
      ko: d.korean,
      domain: d.domain,
      badge: d.sectionRef?.split('·')[0]?.trim() || d.tag,
      sectionRef: d.sectionRef,
    });
  }

  // 2. Handcrafted chunks + mutations
  for (const c of unit.chunks) {
    pushUnique({
      id: c.id,
      en: c.answer,
      ko: c.korean,
      domain: c.domain,
      badge: c.sectionRef?.split('·')[0]?.trim() || c.tag,
      sectionRef: c.sectionRef,
      handcraftedChunks: c.chunks,
      mutations: c.mutations,
    });
    c.mutations.forEach((m, idx) => {
      pushUnique({
        id: `${c.id}-m${idx}`,
        en: m.answer,
        ko: m.promptKo,
        domain: c.domain,
        badge: m.label,
        sectionRef: c.sectionRef,
      });
    });
  }

  // 3. Corrected trap sentences
  for (const t of unit.traps) {
    pushUnique({
      id: t.id,
      en: t.correct,
      ko: t.korean,
      domain: t.domain,
      badge: t.sectionRef?.split('·')[0]?.trim() || t.tag,
      sectionRef: t.sectionRef,
    });
  }

  // 4. Output prompt samples
  for (const o of unit.outputPrompts) {
    if (o.sample) {
      pushUnique({
        id: o.id,
        en: o.sample,
        ko: o.situationKo,
        domain: o.domain,
        badge: '실전 응용',
      });
    }
  }

  // Sort strictly in textbook teaching progression: Section A -> B -> C -> Applied Output
  const sectionRank = (row: UnitExampleRow): number => {
    const ref = (row.sectionRef || row.badge || '').toUpperCase();
    const match = ref.match(/\d+([A-Z])/);
    if (match) {
      return match[1].charCodeAt(0) - 64; // A=1, B=2, C=3, D=4
    }
    return 99;
  };

  return list
    .map((item, originalIdx) => ({ item, rank: sectionRank(item), originalIdx }))
    .sort((a, b) => a.rank - b.rank || a.originalIdx - b.originalIdx)
    .map((x) => x.item);
}

/**
 * Converts every example sentence in a unit into a playable ChunkItem,
 * matching the exact count shown in ExampleBankPane (e.g. 23 in Unit 1).
 */
export function buildAllUnitChunkItems(unit: UnitModule): ChunkItem[] {
  const examples = buildUnitExampleList(unit);
  return examples.map((row) => ({
    id: `fullchunk-${row.id}`,
    domain: row.domain,
    tag: row.badge || '실전 예문',
    sectionRef: row.sectionRef,
    korean: row.ko,
    chunks: row.handcraftedChunks ?? splitSentenceIntoNaturalChunks(row.en),
    answer: row.en,
    mutations: row.mutations ?? [],
  }));
}
