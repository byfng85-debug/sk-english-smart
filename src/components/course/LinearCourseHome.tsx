import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Play,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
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

const SECTION_KO: Record<string, string> = {
  Present: '현재 시제',
  Past: '과거 시제',
  'Present Perfect': '현재완료',
  Passive: '수동태',
  'Verb Forms': '동사 형태',
  Future: '미래 표현',
  Modals: '조동사',
  Imported: '임포트 유닛',
};

export function LinearCourseHome({
  units,
  srsCards,
  completedUnitSteps,
  todayDrills,
  dailyGoal,
  onStartUnit,
  onStartDueReview,
}: LinearCourseHomeProps) {
  const [query, setQuery] = useState('');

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

  const nextRow = unitRows.find((r) => !r.isDone) ?? unitRows[0];
  const activeSection = nextRow?.unit.section ?? 'Present';

  // Group units into sequential textbook chapters (scales cleanly to 116 units)
  const chapters = useMemo(() => {
    const order: string[] = [];
    const map = new Map<string, typeof unitRows>();
    for (const row of unitRows) {
      const sec = row.unit.section || 'General';
      if (!map.has(sec)) {
        order.push(sec);
        map.set(sec, []);
      }
      map.get(sec)!.push(row);
    }
    return order.map((section) => {
      const rows = map.get(section)!;
      const doneCount = rows.filter((r) => r.isDone).length;
      const minU = rows[0]?.unit.unitNumber ?? 1;
      const maxU = rows[rows.length - 1]?.unit.unitNumber ?? minU;
      return {
        section,
        labelKo: SECTION_KO[section] ?? section,
        rangeLabel: minU === maxU ? `U${minU}` : `U${minU}~${maxU}`,
        rows,
        doneCount,
      };
    });
  }, [unitRows]);

  // Expand only the active chapter by default (keeps screen compact even with 116 units)
  const [openChapters, setOpenChapters] = useState<Record<string, boolean>>(() => ({
    [activeSection]: true,
  }));

  const normalizedQuery = query.trim().toLowerCase();
  const searchResults = useMemo(() => {
    if (!normalizedQuery) return null;
    return unitRows.filter(({ unit }) => {
      const hay = `u${unit.unitNumber} unit ${unit.unitNumber} ${unit.title} ${unit.titleKo} ${unit.section}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [unitRows, normalizedQuery]);

  const toggleChapter = (section: string) => {
    setOpenChapters((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const allExpanded = chapters.every((c) => Boolean(openChapters[c.section]));
  const toggleAllChapters = () => {
    const nextState = !allExpanded;
    const next: Record<string, boolean> = {};
    for (const c of chapters) next[c.section] = nextState;
    setOpenChapters(next);
  };

  const goalPct = Math.min(100, Math.round((todayDrills / Math.max(1, dailyGoal)) * 100));

  if (!nextRow) return null;

  const renderUnitRow = (row: (typeof unitRows)[number]) => {
    const { unit, stats, doneStepsCount, totalStages, isDone } = row;
    const isCurrent = unit.id === nextRow.unit.id;
    return (
      <button
        key={unit.id}
        type="button"
        id={`course-unit-${unit.id}`}
        onClick={() => onStartUnit(unit.id)}
        className="w-full surface-card rounded-2xl p-3 text-left flex items-center justify-between gap-3 transition-all hover:-translate-y-0.5 cursor-pointer"
        style={{
          borderColor: isCurrent ? 'var(--brand-navy)' : 'var(--border-hairline)',
          borderWidth: isCurrent ? '1.5px' : '1px',
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-9 h-9 rounded-xl shrink-0 flex items-center justify-center font-mono-num text-xs font-extrabold"
            style={{
              backgroundColor: isDone
                ? 'var(--brand-teal)'
                : isCurrent
                  ? 'var(--brand-navy)'
                  : 'var(--bg-subtle)',
              color: isDone || isCurrent ? '#fff' : 'var(--text-primary)',
            }}
          >
            {isDone ? <CheckCircle2 className="w-4 h-4" /> : String(unit.unitNumber).padStart(2, '0')}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs sm:text-sm font-extrabold truncate">{unit.title}</span>
              {isCurrent && (
                <span
                  className="text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0"
                  style={{ backgroundColor: 'var(--brand-amber-soft)', color: 'var(--brand-amber)' }}
                >
                  다음
                </span>
              )}
            </div>
            <div className="text-[11px] sm:text-xs truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {unit.titleKo}
            </div>
            <div className="flex items-center gap-2 mt-1">
              <div
                className="w-20 h-1.5 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(6, Math.round((doneStepsCount / Math.max(1, totalStages)) * 100))}%`,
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
  };

  return (
    <div className="h-full min-h-0 scroll-pane p-3 sm:p-4">
      <div className="max-w-3xl mx-auto space-y-3 pb-4">
        {/* Single Primary Linear Resume Hero */}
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

        {/* 1-Second Unit Quick Search + Expand/Collapse All */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search
              className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              id="input-unit-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`유닛 번호 · 문법 빠른 이동 (예: 10, was, have · 총 ${units.length}유닛)`}
              className="w-full h-9 pl-8 pr-8 rounded-xl text-xs border outline-none focus:border-blue-600"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="검색어 지우기"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {!searchResults && chapters.length > 1 && (
            <button
              type="button"
              id="btn-toggle-all-chapters"
              onClick={toggleAllChapters}
              className="h-9 px-3 rounded-xl text-xs font-bold border shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-secondary)',
              }}
            >
              {allExpanded ? '모두 접기' : '모두 펼치기'}
            </button>
          )}
        </div>

        {/* Search Results OR Chapter-Grouped Sequential Track */}
        {searchResults ? (
          <section className="space-y-2">
            <div className="text-xs font-bold px-1" style={{ color: 'var(--text-muted)' }}>
              검색 결과 ({searchResults.length}개)
            </div>
            {searchResults.length === 0 ? (
              <div
                className="surface-card rounded-2xl p-6 text-center text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                일치하는 유닛이 없습니다.
              </div>
            ) : (
              <div className="space-y-2">{searchResults.map(renderUnitRow)}</div>
            )}
          </section>
        ) : (
          <section className="space-y-2.5">
            {chapters.map((ch) => {
              const isOpen = Boolean(openChapters[ch.section]);
              const isCurrentChapter = ch.section === activeSection;
              return (
                <div key={ch.section} className="space-y-2">
                  {/* Chapter Accordion Header */}
                  <button
                    type="button"
                    id={`chapter-header-${ch.section.toLowerCase().replace(/\s+/g, '-')}`}
                    onClick={() => toggleChapter(ch.section)}
                    className="w-full px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    style={{
                      backgroundColor: isOpen ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                      borderColor: isCurrentChapter ? 'var(--brand-navy)' : 'var(--border-hairline)',
                    }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isOpen ? (
                        <ChevronDown className="w-4 h-4 shrink-0" style={{ color: 'var(--brand-navy)' }} />
                      ) : (
                        <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                      )}
                      <span className="text-xs sm:text-sm font-extrabold tracking-tight">
                        {ch.section}
                      </span>
                      <span className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                        · {ch.labelKo}
                      </span>
                      <span
                        className="text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded shrink-0"
                        style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--brand-navy)' }}
                      >
                        {ch.rangeLabel}
                      </span>
                    </div>

                    <span className="text-[11px] font-mono-num font-bold shrink-0" style={{ color: 'var(--brand-teal)' }}>
                      {ch.doneCount}/{ch.rows.length} 완료
                    </span>
                  </button>

                  {isOpen && <div className="space-y-2 pl-1">{ch.rows.map(renderUnitRow)}</div>}
                </div>
              );
            })}
          </section>
        )}
      </div>
    </div>
  );
}
