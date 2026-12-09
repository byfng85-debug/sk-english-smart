import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Headphones,
  Layers,
  ListMusic,
} from 'lucide-react';
import { buildAllUnitChunkItems } from '../../lib/unitExamples';
import type {
  SavedSentence,
  SavedShadowLoop,
  SrsCardState,
  SrsRating,
  UnitModule,
} from '../../types/schema';
import { ShadowingStudio } from '../shadowing/ShadowingStudio';
import { ExampleBankPane } from './ExampleBankPane';
import { StepChunkBuilder } from './StepChunkBuilder';
import { StepInstantSpeak } from './StepInstantSpeak';
import { StepMySentence } from './StepMySentence';
import { StepTextbookBridge } from './StepTextbookBridge';
import { StepTrapContrast } from './StepTrapContrast';

interface SplitBookStudyProps {
  units: UnitModule[];
  selectedUnitId: string;
  onSelectUnitId: (id: string) => void;
  onBackToCourse: () => void;
  isUnfolded: boolean;
  srsCards: Record<string, SrsCardState>;
  sentences: SavedSentence[];
  shadowLoops: SavedShadowLoop[];
  completedUnitSteps: Record<string, number[]>;
  ttsLang: 'en-US' | 'en-GB';
  ttsRate: number;
  preferredInput: 'voice' | 'type';
  onToggleInputMode: (mode: 'voice' | 'type') => void;
  onRateCard: (cardId: string, unitId: string, rating: SrsRating, score?: number) => void;
  onMarkStepDone: (unitId: string, step: number) => void;
  onSaveSentence: (entry: Omit<SavedSentence, 'id' | 'createdAt'>) => void;
  onDeleteSentence: (id: string) => void;
  onSaveShadowLoop: (loop: Omit<SavedShadowLoop, 'id' | 'createdAt'>) => void;
  onDeleteShadowLoop: (id: string) => void;
  onOpenShadowingTab: (unitId: string) => void;
}

const STEPS = [
  { num: 0, short: '개념' },
  { num: 1, short: '오답' },
  { num: 2, short: '청크' },
  { num: 3, short: '즉답' },
  { num: 4, short: '1줄' },
];

export function SplitBookStudy({
  units,
  selectedUnitId,
  onSelectUnitId,
  onBackToCourse,
  isUnfolded,
  srsCards,
  sentences,
  shadowLoops,
  completedUnitSteps,
  ttsLang,
  ttsRate,
  preferredInput,
  onToggleInputMode,
  onRateCard,
  onMarkStepDone,
  onSaveSentence,
  onDeleteSentence,
  onSaveShadowLoop,
  onDeleteShadowLoop,
  onOpenShadowingTab,
}: SplitBookStudyProps) {
  const unit = useMemo(
    () => units.find((u) => u.id === selectedUnitId) ?? units[0],
    [units, selectedUnitId],
  );

  const [step, setStep] = useState<number>(() => (unit?.sections?.length ? 0 : 1));
  const [unitDone, setUnitDone] = useState(false);
  const [leftPaneMode, setLeftPaneMode] = useState<'examples' | 'youtube'>('examples');
  const [coverShowExamples, setCoverShowExamples] = useState(false);
  const [chunkLaunch, setChunkLaunch] = useState<{
    mode: 'core' | 'all';
    index: number;
    nonce: number;
  }>({ mode: 'core', index: 0, nonce: 0 });

  const allUnitChunks = useMemo(
    () => (unit ? buildAllUnitChunkItems(unit) : []),
    [unit],
  );

  useEffect(() => {
    setStep(unit?.sections?.length ? 0 : 1);
    setUnitDone(false);
    setCoverShowExamples(false);
    setChunkLaunch({ mode: 'core', index: 0, nonce: 0 });
  }, [unit?.id]);

  if (!unit) return null;

  const doneSteps = completedUnitSteps[unit.id] ?? [];
  const nextUnit = units.find((u) => u.unitNumber === unit.unitNumber + 1);
  const linearPct = unitDone ? 100 : Math.round(((step + 0.5) / STEPS.length) * 100);

  const handlePracticeExampleAsChunk = (exampleIndex: number) => {
    setUnitDone(false);
    setCoverShowExamples(false);
    setChunkLaunch((prev) => ({ mode: 'all', index: exampleIndex, nonce: prev.nonce + 1 }));
    setStep(2);
  };

  const handleFinishUnit = () => {
    onMarkStepDone(unit.id, 4);
    setUnitDone(true);
  };

  const handleGoNextUnit = () => {
    if (nextUnit) {
      onSelectUnitId(nextUnit.id);
    } else {
      onBackToCourse();
    }
  };

  const activeWorkspace = unitDone ? (
    <div className="h-full surface-card rounded-2xl p-6 flex flex-col items-center justify-center text-center gap-4">
      <div
        className="w-14 h-14 rounded-2xl flex items-center justify-center text-white"
        style={{ backgroundColor: 'var(--brand-teal)' }}
      >
        <Award className="w-8 h-8" />
      </div>
      <div className="space-y-1 max-w-xs">
        <h2 className="text-lg font-extrabold tracking-tight">
          Unit {unit.unitNumber} 완료!
        </h2>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {unit.title} ({unit.titleKo}) 핵심 흐름을 끝까지 통과했습니다.
        </p>
      </div>
      <div className="w-full max-w-xs space-y-2 pt-1">
        <button
          type="button"
          id="btn-next-unit-straight"
          onClick={handleGoNextUnit}
          className="w-full h-12 rounded-2xl text-sm font-extrabold text-white flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
          style={{ backgroundColor: 'var(--brand-navy)' }}
        >
          <span>{nextUnit ? `바로 Unit ${nextUnit.unitNumber} 시작` : '전체 코스로 돌아가기'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onOpenShadowingTab(unit.id)}
          className="w-full h-10 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
        >
          <Headphones className="w-3.5 h-3.5" />
          <span>Unit {unit.unitNumber} 유튜브 쉐도잉 듣기</span>
        </button>
      </div>
    </div>
  ) : (
    <div className="h-full min-h-0 flex flex-col surface-card rounded-2xl overflow-hidden">
      {/* Compact Linear Progress Header */}
      <div
        className="shrink-0 px-3 pt-2.5 pb-2 border-b space-y-2"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-extrabold tracking-tight flex items-center gap-1.5">
              <span style={{ color: 'var(--brand-navy)' }}>Unit {unit.unitNumber}</span>
              <span className="truncate">{unit.title}</span>
            </div>
            <p className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
              {unit.titleKo}
            </p>
          </div>
          {!isUnfolded && (
            <button
              type="button"
              id="btn-cover-examples-toggle"
              onClick={() => setCoverShowExamples(true)}
              className="shrink-0 h-7 px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--brand-navy)' }}
            >
              <ListMusic className="w-3.5 h-3.5" />
              예문 {allUnitChunks.length}
            </button>
          )}
        </div>

        {/* Clean Linear Stage Indicator */}
        <div className="space-y-1.5">
          <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${linearPct}%`, backgroundColor: 'var(--brand-teal)' }}
            />
          </div>
          <div className="grid grid-cols-5 gap-1">
            {STEPS.map((s) => {
              const active = step === s.num;
              const completed = doneSteps.includes(s.num);
              return (
                <button
                  key={s.num}
                  type="button"
                  id={`study-step-${s.num}`}
                  onClick={() => setStep(s.num)}
                  className="h-6 px-1 rounded-md text-[10px] sm:text-[11px] font-bold flex items-center justify-center gap-0.5 transition-all cursor-pointer truncate"
                  style={{
                    backgroundColor: active
                      ? 'var(--brand-navy)'
                      : completed
                        ? 'var(--brand-teal-soft)'
                        : 'transparent',
                    color: active
                      ? '#fff'
                      : completed
                        ? 'var(--brand-teal)'
                        : 'var(--text-muted)',
                  }}
                >
                  {completed && !active && <Check className="w-3 h-3 shrink-0" />}
                  <span>{s.short}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Zero-Scroll Active Linear Step */}
      <div className="flex-1 min-h-0 p-3">
        {step === 0 && (
          <StepTextbookBridge
            key={`${unit.id}-bridge`}
            sections={unit.sections ?? []}
            ttsLang={ttsLang}
            ttsRate={ttsRate}
            onCompleteStep={() => {
              onMarkStepDone(unit.id, 0);
              setStep(1);
            }}
            actionLabel="오답 고치기로 →"
          />
        )}

        {step === 1 && (
          <StepTrapContrast
            key={`${unit.id}-trap`}
            traps={unit.traps}
            ttsLang={ttsLang}
            ttsRate={ttsRate}
            onCompleteStep={() => {
              onMarkStepDone(unit.id, 1);
              setStep(2);
            }}
            actionLabel="청크 조립으로 →"
          />
        )}

        {step === 2 && (
          <StepChunkBuilder
            key={`${unit.id}-chunk-${chunkLaunch.nonce}`}
            chunks={unit.chunks}
            allChunks={allUnitChunks}
            initialMode={chunkLaunch.mode}
            initialIndex={chunkLaunch.index}
            ttsLang={ttsLang}
            ttsRate={ttsRate}
            onCompleteStep={() => {
              onMarkStepDone(unit.id, 2);
              setStep(3);
            }}
            actionLabel="3초 즉답으로 →"
          />
        )}

        {step === 3 && (
          <StepInstantSpeak
            key={`${unit.id}-speak`}
            drills={unit.speakDrills.map((drill) => ({
              drill,
              unitId: unit.id,
              unitNumber: unit.unitNumber,
            }))}
            srsCards={srsCards}
            ttsLang={ttsLang}
            ttsRate={ttsRate}
            preferredInput={preferredInput}
            onToggleInputMode={onToggleInputMode}
            onRateCard={onRateCard}
            onCompleteStep={() => {
              onMarkStepDone(unit.id, 3);
              setStep(4);
            }}
            compact={!isUnfolded}
          />
        )}

        {step === 4 && (
          <StepMySentence
            key={`${unit.id}-output`}
            unit={unit}
            savedSentences={sentences}
            ttsLang={ttsLang}
            ttsRate={ttsRate}
            onSaveSentence={onSaveSentence}
            onDeleteSentence={onDeleteSentence}
            onCompleteStep={handleFinishUnit}
            onSkip={handleFinishUnit}
            submitLabel="문장 저장 & 완료"
          />
        )}
      </div>
    </div>
  );

  return (
    <div className="h-full min-h-0 flex flex-col gap-2 p-2.5 sm:p-3">
      {/* Slim Linear Top Navigation Bar */}
      <div className="shrink-0 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            id="btn-back-to-course"
            onClick={onBackToCourse}
            className="h-8 px-2.5 rounded-xl border text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>코스</span>
          </button>

          <div className="text-xs font-extrabold truncate" style={{ color: 'var(--text-secondary)' }}>
            Unit {unit.unitNumber} / {units.length}
          </div>
        </div>

        {/* Unfolded: Switch Left Pane between Example Sentence Bank & YouTube Shadowing */}
        {isUnfolded && (
          <div
            className="shrink-0 flex items-center p-0.5 rounded-xl text-[11px] font-bold"
            style={{ backgroundColor: 'var(--bg-subtle)' }}
          >
            <button
              type="button"
              id="split-left-examples"
              onClick={() => setLeftPaneMode('examples')}
              className="px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer"
              style={{
                backgroundColor: leftPaneMode === 'examples' ? 'var(--bg-surface)' : 'transparent',
                color: leftPaneMode === 'examples' ? 'var(--brand-navy)' : 'var(--text-secondary)',
              }}
            >
              <ListMusic className="w-3.5 h-3.5" />
              <span>실전 예문 모음</span>
            </button>
            <button
              type="button"
              id="split-left-youtube"
              onClick={() => setLeftPaneMode('youtube')}
              className="px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer"
              style={{
                backgroundColor: leftPaneMode === 'youtube' ? 'var(--bg-surface)' : 'transparent',
                color: leftPaneMode === 'youtube' ? 'var(--brand-navy)' : 'var(--text-secondary)',
              }}
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>유튜브 쉐도잉</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Content Area: Fold 7 Unfolded (Left Examples + Right Linear Flow) vs Cover */}
      {isUnfolded ? (
        <div className="flex-1 min-h-0 grid grid-cols-12 gap-3">
          <div className="col-span-5 h-full min-h-0">
            {leftPaneMode === 'examples' ? (
              <ExampleBankPane
                unit={unit}
                ttsLang={ttsLang}
                ttsRate={ttsRate}
                onPracticeAsChunk={handlePracticeExampleAsChunk}
              />
            ) : (
              <ShadowingStudio
                units={units}
                selectedUnitId={unit.id}
                onSelectUnitId={onSelectUnitId}
                savedLoops={shadowLoops}
                onSaveLoop={onSaveShadowLoop}
                onDeleteLoop={onDeleteShadowLoop}
                ttsLang={ttsLang}
                isUnfolded={false}
                embedded
              />
            )}
          </div>

          <div className="col-span-7 h-full min-h-0">{activeWorkspace}</div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col gap-2">
          {coverShowExamples ? (
            <>
              <div className="flex items-center justify-between shrink-0">
                <span className="text-xs font-bold">Unit {unit.unitNumber} 실전 예문 ({allUnitChunks.length}문장)</span>
                <button
                  type="button"
                  onClick={() => setCoverShowExamples(false)}
                  className="h-7 px-2.5 rounded-lg text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer"
                  style={{ backgroundColor: 'var(--brand-navy)' }}
                >
                  <Layers className="w-3.5 h-3.5" />
                  진행 화면으로
                </button>
              </div>
              <div className="flex-1 min-h-0">
                <ExampleBankPane
                  unit={unit}
                  ttsLang={ttsLang}
                  ttsRate={ttsRate}
                  onPracticeAsChunk={handlePracticeExampleAsChunk}
                />
              </div>
            </>
          ) : (
            <div className="flex-1 min-h-0">{activeWorkspace}</div>
          )}
        </div>
      )}
    </div>
  );
}
