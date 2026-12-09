import { useMemo } from 'react';
import { ArrowRight, CheckCircle2, Play, RotateCcw } from 'lucide-react';
import { computeUnitMastery } from '../../lib/srs';
import type { SrsCardState, UnitModule } from '../../types/schema';

interface LinearCourseHomeProps {
  units: UnitModule[];
  srsCards: Record<string, SrsCardState>;
  completedUnitSteps: Record<string, number[]>;
  todayDrills: number;
  dailyGoal: number;
  onStartUnit: (unitId: string) => void;
  onStartDueReview: () => void;
}

export function LinearCourseHome({
  units,
  srsCards,
  completedUnitSteps,
  todayDrills,
  dailyGoal,
  onStartUnit,
  onStartDueReview,
}: LinearCourseHomeProps) {
  const unitRows = useMemo(
    () =>
      units.map((unit) => {
        const stats = computeUnitMastery(unit, srsCards);
        const doneSteps = completedUnitSteps[unit.id] ?? [];
        const totalStages = unit.sections?.length ? 5 : 4;
        const isDone = doneSteps.length >= totalStages || stats.masteryPercent >= 80;
        return { unit, stats, doneStepsCount: doneSteps.length, totalStages, isDone };
      }),
    [units, srsCards, completedUnitSteps],
  );

  const dueCount = useMemo(
    () => unitRows.reduce((sum, r) => sum + r.stats.dueCards, 0),
    [unitRows],
  );

  // Next sequential unit to continue (first unit not yet completed)
  const nextRow = unitRows.find((r) => !r.isDone) ?? unitRows[0];
  const goalPct = Math.min(100, Math.round((todayDrills / Math.max(1, dailyGoal)) * 100));

  if (!nextRow) return null;

  return (
    <div className="h-full min-h-0 scroll-pane p-3 sm:p-4">
      <div className="max-w-3xl mx-auto space-y-3 pb-4">
        {/* Single Primary Linear Resume Bar */}
        <section
          className="rounded-3xl p-4 sm:p-5 text-white shadow-sm space-y-3"
          style={{
            background: 'linear-gradient(135deg, #1E3A5F 0%, #16304F 60%, #0F525C 100%)',
          }}
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-amber-300">
              순서대로 바로 진행 · Unit {nextRow.unit.unitNumber}
            </span>
            <span className="font-mono-num text-white/80">
              오늘 {todayDrills}/{dailyGoal} ({goalPct}%)
            </span>
          </div>

          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug">
              Unit {nextRow.unit.unitNumber}. {nextRow.unit.title}
            </h1>
            <p className="text-xs sm:text-sm text-white/80 mt-0.5">
              {nextRow.unit.titleKo} · 개념 → 오답 → 청크 → 3초 즉답 일렬 진행
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              id="btn-continue-linear"
              onClick={() => onStartUnit(nextRow.unit.id)}
              className="flex-1 min-w-[200px] h-12 px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-[0.99] cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Unit {nextRow.unit.unitNumber} 바로 시작하기</span>
            </button>

            <button
              type="button"
              id="btn-quick-due-review"
              onClick={onStartDueReview}
              className="h-12 px-4 rounded-2xl bg-white/12 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{dueCount > 0 ? `복습 ${dueCount}장` : '빠른 복습 5장'}</span>
            </button>
          </div>
        </section>

        {/* Clean Sequential Unit Track (일렬 코스 리스트) */}
        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-extrabold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              전체 코스 순서 (Unit 1 → {units[units.length - 1]?.unitNumber})
            </h2>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              탭하면 일렬로 끝까지 진행
            </span>
          </div>

          <div className="space-y-2">
            {unitRows.map(({ unit, stats, doneStepsCount, totalStages, isDone }) => {
              const isCurrent = unit.id === nextRow.unit.id;
              return (
                <button
                  key={unit.id}
                  type="button"
                  id={`course-unit-${unit.id}`}
                  onClick={() => onStartUnit(unit.id)}
                  className="w-full surface-card rounded-2xl p-3.5 text-left flex items-center justify-between gap-3 transition-all hover:-translate-y-0.5 cursor-pointer"
                  style={{
                    borderColor: isCurrent ? 'var(--brand-navy)' : 'var(--border-hairline)',
                    borderWidth: isCurrent ? '1.5px' : '1px',
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Sequential Unit Number Circle */}
                    <div
                      className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center font-mono-num text-sm font-extrabold"
                      style={{
                        backgroundColor: isDone
                          ? 'var(--brand-teal)'
                          : isCurrent
                            ? 'var(--brand-navy)'
                            : 'var(--bg-subtle)',
                        color: isDone || isCurrent ? '#fff' : 'var(--text-primary)',
                      }}
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        String(unit.unitNumber).padStart(2, '0')
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-extrabold truncate">{unit.title}</span>
                        {isCurrent && (
                          <span
                            className="text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0"
                            style={{ backgroundColor: 'var(--brand-amber-soft)', color: 'var(--brand-amber)' }}
                          >
                            다음
                          </span>
                        )}
                      </div>
                      <div className="text-xs truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {unit.titleKo}
                      </div>
                      <div className="flex items-center gap-2 mt-1.5">
                        <div
                          className="w-24 h-1.5 rounded-full overflow-hidden"
                          style={{ backgroundColor: 'var(--bg-subtle)' }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(
                                6,
                                Math.round((doneStepsCount / Math.max(1, totalStages)) * 100),
                              )}%`,
                              backgroundColor: isDone ? 'var(--brand-teal)' : 'var(--brand-navy)',
                            }}
                          />
                        </div>
                        <span className="text-[10px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                          {doneStepsCount}/{totalStages}단계 · 숙련 {stats.masteryPercent}%
                        </span>
                      </div>
                    </div>
                  </div>

                  <div
                    className="shrink-0 h-8 px-2.5 rounded-xl text-xs font-bold flex items-center gap-1"
                    style={{
                      backgroundColor: isCurrent ? 'var(--brand-navy)' : 'var(--bg-subtle)',
                      color: isCurrent ? '#fff' : 'var(--text-primary)',
                    }}
                  >
                    <span>{doneStepsCount > 0 && !isDone ? '이어하기' : '시작'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
