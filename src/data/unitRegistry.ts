import type { UnitModule } from '../types/schema';

// Zero-code auto-discovery: drop any uXX.json into src/data/units/ and Vite picks it up automatically.
const builtInModules = import.meta.glob<{ default: UnitModule }>('./units/u*.json', {
  eager: true,
});

export function getBuiltInUnits(): UnitModule[] {
  return Object.values(builtInModules)
    .map((mod) => mod.default)
    .filter((u): u is UnitModule => Boolean(u && u.id && typeof u.unitNumber === 'number'))
    .sort((a, b) => a.unitNumber - b.unitNumber);
}

export function mergeUnits(customUnits: UnitModule[] = []): UnitModule[] {
  const map = new Map<string, UnitModule>();
  for (const u of getBuiltInUnits()) {
    map.set(u.id, u);
  }
  for (const cu of customUnits) {
    const existing = map.get(cu.id);
    if (existing) {
      // Merge extra custom drills into built-in unit without losing built-in items
      const mergeById = <T extends { id: string }>(base: T[], extra: T[]) => {
        const seen = new Set(base.map((x) => x.id));
        return [...base, ...extra.filter((x) => !seen.has(x.id))];
      };
      map.set(cu.id, {
        ...existing,
        ...cu,
        traps: mergeById(existing.traps, cu.traps ?? []),
        chunks: mergeById(existing.chunks, cu.chunks ?? []),
        speakDrills: mergeById(existing.speakDrills, cu.speakDrills ?? []),
        outputPrompts: mergeById(existing.outputPrompts, cu.outputPrompts ?? []),
      });
    } else {
      map.set(cu.id, { ...cu, isCustom: true });
    }
  }
  return Array.from(map.values()).sort((a, b) => a.unitNumber - b.unitNumber);
}

export function computeScanPathsForUnit(unitNumber: number): {
  explanation: string;
  exercises: string;
} {
  const leftPage = String(2 * unitNumber + 7).padStart(4, '0');
  const rightPage = String(2 * unitNumber + 8).padStart(4, '0');
  return {
    explanation: `/scans/page_${leftPage}.jpg`,
    exercises: `/scans/page_${rightPage}.jpg`,
  };
}
