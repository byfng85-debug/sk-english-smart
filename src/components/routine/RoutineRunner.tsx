import { useState } from 'react';
import { Award, BookOpen, CheckCircle2, Headphones, X } from 'lucide-react';
import type { DailyRoutinePlan, RoutineSpeakItem } from '../../lib/srs';
import type { SavedSentence, ScanAnnotation, SrsCardState, SrsRating } from '../../types/schema';
import { ScanViewer } from '../study/ScanViewer';
import { StepChunkBuilder } from '../study/StepChunkBuilder';
import { StepInstantSpeak } from '../study/StepInstantSpeak';
import { StepMySentence } from '../study/StepMySentence';
import { StepTextbookBridge } from '../study/StepTextbookBridge';
import { StepTrapContrast } from '../study/StepTrapContrast';

interface RoutineRunnerProps {
  mode: 'daily' | 'quick';
  plan: DailyRoutinePlan | null;
  quickDrills?: RoutineSpeakItem[];
  isUnfolded: boolean;
  srsCards: Record<string, SrsCardState>;
  annotations: ScanAnnotation[];
  sentences: SavedSentence[];
  ttsLang: 'en-US' | 'en-GB';
  ttsRate: number;
  preferredInput: 'voice' | 'type';
  onToggleInputMode: (mode: 'voice' | 'type') => void;
  onRateCard: (cardId: string, unitId: string, rating: SrsRating, score?: number) => void;
  onSaveSentence: (entry: Omit<SavedSentence, 'id' | 'createdAt'>) => void;
  onDeleteSentence: (id: string) => void;
  onAddAnnotation: (ann: Omit<ScanAnnotation, 'id' | 'createdAt'>) => void;
  onUpdateAnnotation: (id: string, patch: Partial<Pick<ScanAnnotation, 'note' | 'expression' | 'color'>>) => void;
  onDeleteAnnotation: (id: string) => void;
  onRoutineFinished: () => void;
  onExit: () => void;
  onJumpShadowing: (unitId: string) => void;
}

type RoutinePhase = 'review' | 'bridge' | 'trap' | 'chunk' | 'speak' | 'output' | 'done';

export function RoutineRunner({
  mode,
  plan,
  quickDrills = [],
  isUnfolded,
  srsCards,
  annotations,
  sentences,
  ttsLang,
  ttsRate,
  preferredInput,
  onToggleInputMode,
  onRateCard,
  onSaveSentence,
  onDeleteSentence,
  onAddAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
  onRoutineFinished,
  onExit,
  onJumpShadowing,
}: RoutineRunnerProps) {
  const hasBridge = Boolean(plan?.focusUnit.sections?.length);
  const initialPhase: RoutinePhase =
    mode === 'quick'
      ? 'speak'
      : plan && plan.reviewDrills.length > 0
        ? 'review'
        : hasBridge
          ? 'bridge'
          : 'trap';

  const [phase, setPhase] = useState<RoutinePhase>(initialPhase);
  const [showScanPeek, setShowScanPeek] = useState(isUnfolded && mode === 'daily');

  const phaseOrder: RoutinePhase[] =
    mode === 'quick'
      ? ['speak', 'done']
      : [
          ...(plan && plan.reviewDrills.length > 0 ? (['review'] as RoutinePhase[]) : []),
          ...(hasBridge ? (['bridge'] as RoutinePhase[]) : []),
          'trap',
          'chunk',
          'speak',
          'output',
          'done',
        ];

  const currentIdx = Math.max(0, phaseOrder.indexOf(phase));
  const progressPct =
    phase === 'done'
      ? 100
      : Math.round(((currentIdx + 0.35) / Math.max(1, phaseOrder.length - 1)) * 100);

  const phaseLabel: Record<RoutinePhase, string> = {
    review: '1/4 망각곡선 복습 카드',
    bridge: '교재 A·B·C 핵심 뼈대 + 5초 체크',
    trap: '오늘 유닛 실전 · 오답 대비',
    chunk: '오늘 유닛 실전 · 청크 조립',
    speak: mode === 'quick' ? '3분 집중 즉답 복습' : '3초 말하기 즉답',
    output: '내 실무 문장 1줄 저장',
    done: '오늘 루틴 완료!',
  };

  if (phase === 'done') {
    return (
      <div className="h-full flex items-center justify-center p-4">
        <div className="surface-card rounded-3xl p-6 max-w-md w-full text-center space-y-4 shadow-sm">
          <div
            className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center text-white"
            style={{ backgroundColor: 'var(--brand-teal)' }}
          >
            <Award className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-extrabold tracking-tight">
              {mode === 'quick' ? '3분 퀵 복습 완료!' : '오늘의 10분 루틴 완료!'}
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              망각곡선(SRS) 다음 복습 시점이 자동 계산되어 저장되었습니다.
              {plan && ` Unit ${plan.focusUnit.unitNumber} 표현을 쉐도잉으로 굳혀 보세요.`}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={onExit}
              className="h-11 rounded-xl text-xs font-bold border cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            >
              홈으로 돌아가기
            </button>
            <button
              type="button"
              onClick={() => {
                if (plan) onJumpShadowing(plan.focusUnit.id);
                else onExit();
              }}
              className="h-11 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--brand-navy)' }}
            >
              <Headphones className="w-4 h-4" />
              유튜브 쉐도잉 →
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full min-h-0 flex flex-col gap-2 p-2.5 sm:p-3">
      {/* Guided Session Header & Progress Bar */}
      <div className="shrink-0 surface-card rounded-2xl px-3 py-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            id="btn-exit-routine"
            onClick={onExit}
            aria-label="루틴 종료"
            className="w-7 h-7 rounded-lg flex items-center justify-center border shrink-0 cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
          >
            <X className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="text-xs font-extrabold truncate flex items-center gap-1.5">
              <span>{phaseLabel[phase]}</span>
              {plan && mode === 'daily' && (
                <span
                  className="text-[10px] px-1.5 py-0.5 rounded font-mono-num"
                  style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--brand-navy)' }}
                >
                  Unit {plan.focusUnit.unitNumber}
                </span>
              )}
            </div>
            <div className="mt-1 w-36 sm:w-56 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%`, backgroundColor: 'var(--brand-teal)' }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isUnfolded && plan && mode === 'daily' && (
            <button
              type="button"
              onClick={() => setShowScanPeek((v) => !v)}
              className="h-7 px-2.5 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer"
              style={{
                borderColor: 'var(--border-hairline)',
                backgroundColor: showScanPeek ? 'var(--brand-navy)' : 'transparent',
                color: showScanPeek ? '#fff' : 'var(--text-secondary)',
              }}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>교재 스캔</span>
            </button>
          )}
          <span className="text-[11px] font-mono-num font-bold" style={{ color: 'var(--brand-teal)' }}>
            {progressPct}%
          </span>
        </div>
      </div>

      {/* Main Guided Body (2-pane on Unfolded when Scan Peek is on, centered single-pane otherwise) */}
      <div className="flex-1 min-h-0 flex gap-3 justify-center">
        {isUnfolded && showScanPeek && plan && mode === 'daily' && (
          <div className="w-1/2 h-full min-h-0">
            <ScanViewer
              unit={plan.focusUnit}
              annotations={annotations}
              onAddAnnotation={onAddAnnotation}
              onUpdateAnnotation={onUpdateAnnotation}
              onDeleteAnnotation={onDeleteAnnotation}
              ttsLang={ttsLang}
            />
          </div>
        )}

        <div
          className={`${
            isUnfolded && showScanPeek && plan && mode === 'daily' ? 'w-1/2' : 'w-full max-w-xl'
          } h-full min-h-0 surface-card rounded-2xl p-3 sm:p-4`}
        >
          {phase === 'review' && plan && (
            <StepInstantSpeak
              key="routine-review"
              drills={plan.reviewDrills.map((r) => ({
                drill: r.drill,
                unitId: r.unit.id,
                unitNumber: r.unit.unitNumber,
              }))}
              srsCards={srsCards}
              ttsLang={ttsLang}
              ttsRate={ttsRate}
              preferredInput={preferredInput}
              onToggleInputMode={onToggleInputMode}
              onRateCard={onRateCard}
              onCompleteStep={() => setPhase(hasBridge ? 'bridge' : 'trap')}
              compact={!isUnfolded}
            />
          )}

          {phase === 'bridge' && plan && (
            <StepTextbookBridge
              key="routine-bridge"
              sections={plan.focusUnit.sections ?? []}
              ttsLang={ttsLang}
              ttsRate={ttsRate}
              onCompleteStep={() => setPhase('trap')}
              actionLabel="실전 오답 대비로 →"
            />
          )}

          {phase === 'trap' && plan && (
            <StepTrapContrast
              key="routine-trap"
              traps={plan.coreTraps.map((t) => t.trap)}
              ttsLang={ttsLang}
              ttsRate={ttsRate}
              onCompleteStep={() => setPhase('chunk')}
              actionLabel="청크 조립으로 계속 →"
            />
          )}

          {phase === 'chunk' && plan && (
            <StepChunkBuilder
              key="routine-chunk"
              chunks={plan.coreChunks.map((c) => c.chunk)}
              ttsLang={ttsLang}
              ttsRate={ttsRate}
              onCompleteStep={() => setPhase('speak')}
              actionLabel="3초 즉답 스프린트 시작 →"
            />
          )}

          {phase === 'speak' && (
            <StepInstantSpeak
              key={mode === 'quick' ? 'quick-speak' : 'routine-speak'}
              drills={(mode === 'quick' ? quickDrills : plan?.rapidSpeakDrills ?? []).map((r) => ({
                drill: r.drill,
                unitId: r.unit.id,
                unitNumber: r.unit.unitNumber,
              }))}
              srsCards={srsCards}
              ttsLang={ttsLang}
              ttsRate={ttsRate}
              preferredInput={preferredInput}
              onToggleInputMode={onToggleInputMode}
              onRateCard={onRateCard}
              onCompleteStep={() => {
                if (mode === 'quick') {
                  setPhase('done');
                } else {
                  setPhase('output');
                }
              }}
              compact={!isUnfolded}
            />
          )}

          {phase === 'output' && plan && (
            <StepMySentence
              key="routine-output"
              unit={plan.focusUnit}
              prompt={plan.outputPrompt.prompt}
              savedSentences={sentences}
              ttsLang={ttsLang}
              ttsRate={ttsRate}
              onSaveSentence={onSaveSentence}
              onDeleteSentence={onDeleteSentence}
              onCompleteStep={() => {
                onRoutineFinished();
                setPhase('done');
              }}
              submitLabel="오늘의 1줄 저장 & 루틴 완료!"
            />
          )}
        </div>
      </div>
    </div>
  );
}
