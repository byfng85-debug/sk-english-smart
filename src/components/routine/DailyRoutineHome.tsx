import { useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Headphones,
  Play,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  buildDailyRoutine,
  buildMixedSpeakQueue,
  computeUnitMastery,
} from '../../lib/srs';
import type { SrsCardState, UnitModule } from '../../types/schema';

interface DailyRoutineHomeProps {
  units: UnitModule[];
  srsCards: Record<string, SrsCardState>;
  isUnfolded: boolean;
  routineCompletedToday: boolean;
  todayDrills: number;
  dailyGoal: number;
  totalSentences: number;
  onStartDailyRoutine: () => void;
  onStartQuickReview: () => void;
  onOpenUnitStudy: (unitId: string) => void;
  onOpenShadowing: (unitId: string) => void;
}

export function DailyRoutineHome({
  units,
  srsCards,
  isUnfolded,
  routineCompletedToday,
  todayDrills,
  dailyGoal,
  totalSentences,
  onStartDailyRoutine,
  onStartQuickReview,
  onOpenUnitStudy,
  onOpenShadowing,
}: DailyRoutineHomeProps) {
  const plan = useMemo(() => buildDailyRoutine(units, srsCards), [units, srsCards]);
  const quickQueue = useMemo(
    () => buildMixedSpeakQueue(units, srsCards, { limit: 5 }),
    [units, srsCards],
  );
  const unitStats = useMemo(
    () => units.map((u) => computeUnitMastery(u, srsCards)),
    [units, srsCards],
  );
  const dueTotal = useMemo(
    () => unitStats.reduce((sum, s) => sum + s.dueCards, 0),
    [unitStats],
  );

  if (!plan) return null;

  const focusUnit = plan.focusUnit;
  const goalPct = Math.min(100, Math.round((todayDrills / Math.max(1, dailyGoal)) * 100));

  return (
    <div className="h-full min-h-0 scroll-pane p-3 sm:p-4">
      <div className="max-w-5xl mx-auto h-full flex flex-col gap-3">
        {/* Main Routine Hero + Fold7 Quick Cover Card */}
        <div className={`grid gap-3 ${isUnfolded ? 'grid-cols-12' : 'grid-cols-1'}`}>
          {/* Hero: One-Click 10-Min Daily Routine */}
          <section
            className={`${isUnfolded ? 'col-span-7' : ''} rounded-3xl p-4 sm:p-5 text-white relative overflow-hidden flex flex-col justify-between gap-4 shadow-sm`}
            style={{
              background: 'linear-gradient(135deg, #1E3A5F 0%, #17304F 58%, #0F4C5C 100%)',
            }}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/15">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>오늘의 10분 자동 루틴</span>
                </span>
                <span className="text-[11px] font-mono-num flex items-center gap-1 text-white/80">
                  <Clock className="w-3.5 h-3.5" />
                  약 {plan.estimatedMinutes}분
                </span>
              </div>

              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug">
                  Unit {focusUnit.unitNumber}. {focusUnit.title}
                </h1>
                <p className="text-xs sm:text-sm text-white/80 mt-0.5 leading-relaxed">
                  {focusUnit.titleKo} · B2B 식품·곡물 무역 70% + 일상 30%
                </p>
              </div>

              {/* Auto-assembled 4-Stage Pipeline */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
                <div className="rounded-xl bg-white/10 px-2.5 py-2">
                  <div className="text-[10px] text-white/70">1. 망각 복습</div>
                  <div className="text-xs font-bold font-mono-num mt-0.5">
                    {plan.reviewDrills.length > 0 ? `${plan.reviewDrills.length}장 대기` : '완료됨'}
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 px-2.5 py-2">
                  <div className="text-[10px] text-white/70">2. 교재 A·B·C + 핵심</div>
                  <div className="text-xs font-bold font-mono-num mt-0.5">
                    개념 {focusUnit.sections?.length ?? 0} · 오답 {plan.coreTraps.length} · 청크 {plan.coreChunks.length}
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 px-2.5 py-2">
                  <div className="text-[10px] text-white/70">3. 3초 즉답</div>
                  <div className="text-xs font-bold font-mono-num mt-0.5">
                    {plan.rapidSpeakDrills.length}문장 STT
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 px-2.5 py-2">
                  <div className="text-[10px] text-white/70">4. 내 문장</div>
                  <div className="text-xs font-bold font-mono-num mt-0.5">실무 1줄 저장</div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                id="btn-start-daily-routine"
                onClick={onStartDailyRoutine}
                className="flex-1 min-w-[200px] h-12 px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-[0.99] cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{routineCompletedToday ? '오늘 루틴 한 번 더 돌리기' : '원클릭 10분 루틴 시작'}</span>
              </button>

              {isUnfolded && (
                <button
                  type="button"
                  onClick={() => onOpenUnitStudy(focusUnit.id)}
                  className="h-12 px-4 rounded-2xl bg-white/12 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>스캔북 바로 열기</span>
                </button>
              )}
            </div>
          </section>

          {/* Right / Cover Secondary Card: 3-Min One-Hand Quick Review + Today Progress */}
          <section
            className={`${isUnfolded ? 'col-span-5' : ''} surface-card rounded-3xl p-4 flex flex-col justify-between gap-3`}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold">
                  <Zap className="w-4 h-4 text-amber-600" />
                  <span>{isUnfolded ? '3분 퀵 복습 & 오늘 현황' : '한 손 엄지용 3분 퀵 복습'}</span>
                </div>
                {routineCompletedToday && (
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1"
                    style={{ backgroundColor: 'var(--brand-teal-soft)', color: 'var(--brand-teal)' }}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    루틴 달성
                  </span>
                )}
              </div>

              {/* Compact Today Progress Meter */}
              <div className="p-3 rounded-2xl space-y-2" style={{ backgroundColor: 'var(--bg-canvas)' }}>
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--text-secondary)' }}>오늘 말하기 목표</span>
                  <span className="font-mono-num font-bold">
                    {todayDrills} / {dailyGoal} 문장 ({goalPct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${goalPct}%`, backgroundColor: 'var(--brand-teal)' }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  <span>복습 대기 {dueTotal}장</span>
                  <span>내 실무 문장 {totalSentences}줄 누적</span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                id="btn-start-quick-review"
                onClick={onStartQuickReview}
                className="w-full h-11 px-4 rounded-2xl font-bold text-xs sm:text-sm text-white flex items-center justify-between cursor-pointer transition-transform active:scale-[0.99]"
                style={{ backgroundColor: 'var(--brand-teal)' }}
              >
                <span>즉시 3초 즉답 {quickQueue.length}장 (출퇴근 3분)</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onOpenShadowing(focusUnit.id)}
                className="w-full h-10 px-4 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer hover:opacity-85"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                }}
              >
                <span className="flex items-center gap-1.5">
                  <Headphones className="w-3.5 h-3.5" style={{ color: 'var(--brand-navy)' }} />
                  Unit {focusUnit.unitNumber} 유튜브 정밀 쉐도잉
                </span>
                <span className="text-[11px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                  A-B 반복 →
                </span>
              </button>
            </div>
          </section>
        </div>

        {/* Bottom Strip: Free Unit Exploration Cards (Units 1~5 + Any Imported Units) */}
        <section className="space-y-2 pb-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              교재 스캔 연동 유닛 ({units.length}개 로드됨 · 모듈형 자동 확장)
            </h2>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              탭하여 스플릿 북 학습 열기
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {units.map((u, i) => {
              const st = unitStats[i];
              const isFocus = u.id === focusUnit.id;
              return (
                <button
                  key={u.id}
                  type="button"
                  id={`home-unit-card-${u.id}`}
                  onClick={() => onOpenUnitStudy(u.id)}
                  className="surface-card rounded-2xl p-3 text-left flex flex-col justify-between gap-2 transition-all hover:-translate-y-0.5 cursor-pointer"
                  style={{
                    borderColor: isFocus ? 'var(--brand-navy)' : 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className="text-[11px] font-mono-num font-extrabold px-2 py-0.5 rounded-md"
                      style={{
                        backgroundColor: isFocus ? 'var(--brand-navy)' : 'var(--bg-subtle)',
                        color: isFocus ? '#fff' : 'var(--text-primary)',
                      }}
                    >
                      Unit {u.unitNumber}
                    </span>
                    <span
                      className="text-[11px] font-mono-num font-bold"
                      style={{
                        color:
                          st.masteryPercent >= 75
                            ? 'var(--brand-teal)'
                            : st.masteryPercent > 0
                              ? 'var(--brand-amber)'
                              : 'var(--text-muted)',
                      }}
                    >
                      {st.masteryPercent}%
                    </span>
                  </div>

                  <div>
                    <div className="text-xs font-bold leading-snug line-clamp-1">{u.title}</div>
                    <div className="text-[11px] line-clamp-1 mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      {u.titleKo}
                    </div>
                  </div>

                  {/* Mini mastery bar */}
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(4, st.masteryPercent)}%`,
                        backgroundColor:
                          st.masteryPercent >= 75 ? 'var(--brand-teal)' : 'var(--brand-navy)',
                      }}
                    />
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
