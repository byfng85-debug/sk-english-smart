import { useMemo, useState } from 'react';
import { BookOpen, Check, Headphones, Layers } from 'lucide-react';
import { computeUnitMastery } from '../../lib/srs';
import type {
  SavedSentence,
  SavedShadowLoop,
  ScanAnnotation,
  SrsCardState,
  SrsRating,
  UnitModule,
} from '../../types/schema';
import { ShadowingStudio } from '../shadowing/ShadowingStudio';
import { ScanViewer } from './ScanViewer';
import { StepChunkBuilder } from './StepChunkBuilder';
import { StepInstantSpeak } from './StepInstantSpeak';
import { StepMySentence } from './StepMySentence';
import { StepTextbookBridge } from './StepTextbookBridge';
import { StepTrapContrast } from './StepTrapContrast';

interface SplitBookStudyProps {
  units: UnitModule[];
  selectedUnitId: string;
  onSelectUnitId: (id: string) => void;
  isUnfolded: boolean;
  srsCards: Record<string, SrsCardState>;
  annotations: ScanAnnotation[];
  sentences: SavedSentence[];
  shadowLoops: SavedShadowLoop[];
  completedUnitSteps: Record<string, number[]>;
  ttsLang: 'en-US' | 'en-GB';
  ttsRate: number;
  preferredInput: 'voice' | 'type';
  onToggleInputMode: (mode: 'voice' | 'type') => void;
  onRateCard: (cardId: string, unitId: string, rating: SrsRating, score?: number) => void;
  onMarkStepDone: (unitId: string, step: number) => void;
  onAddAnnotation: (ann: Omit<ScanAnnotation, 'id' | 'createdAt'>) => void;
  onUpdateAnnotation: (id: string, patch: Partial<Pick<ScanAnnotation, 'note' | 'expression' | 'color'>>) => void;
  onDeleteAnnotation: (id: string) => void;
  onSaveSentence: (entry: Omit<SavedSentence, 'id' | 'createdAt'>) => void;
  onDeleteSentence: (id: string) => void;
  onSaveShadowLoop: (loop: Omit<SavedShadowLoop, 'id' | 'createdAt'>) => void;
  onDeleteShadowLoop: (id: string) => void;
}

const STEPS = [
  { num: 0, short: '0. 개념' },
  { num: 1, short: '1. 오답' },
  { num: 2, short: '2. 청크' },
  { num: 3, short: '3. 즉답' },
  { num: 4, short: '4. 문장' },
];

export function SplitBookStudy({
  units,
  selectedUnitId,
  onSelectUnitId,
  isUnfolded,
  srsCards,
  annotations,
  sentences,
  shadowLoops,
  completedUnitSteps,
  ttsLang,
  ttsRate,
  preferredInput,
  onToggleInputMode,
  onRateCard,
  onMarkStepDone,
  onAddAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
  onSaveSentence,
  onDeleteSentence,
  onSaveShadowLoop,
  onDeleteShadowLoop,
}: SplitBookStudyProps) {
  const [step, setStep] = useState<number>(0);
  const [leftPaneMode, setLeftPaneMode] = useState<'scan' | 'youtube'>('scan');
  const [coverTab, setCoverTab] = useState<'practice' | 'scan'>('practice');

  const unit = useMemo(
    () => units.find((u) => u.id === selectedUnitId) ?? units[0],
    [units, selectedUnitId],
  );

  if (!unit) return null;

  const doneSteps = completedUnitSteps[unit.id] ?? [];

  const handleSelectUnit = (id: string) => {
    onSelectUnitId(id);
    const target = units.find((u) => u.id === id);
    setStep(target?.sections?.length ? 0 : 1);
  };

  const practiceWorkspace = (
    <div className="h-full min-h-0 flex flex-col surface-card rounded-2xl overflow-hidden">
      {/* Unit Title + 5-Step Compact Stepper */}
      <div
        className="shrink-0 px-3 pt-2.5 pb-2 border-b space-y-2"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex items-start justify-between gap-2">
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
              onClick={() => setCoverTab('scan')}
              className="shrink-0 h-7 px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--brand-navy)' }}
            >
              <BookOpen className="w-3.5 h-3.5" />
              스캔 보기
            </button>
          )}
        </div>

        {/* 5-Step Progress Pills (0: A/B/C Concept Bridge + 1..4 Active Practice) */}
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
                className="h-7 px-1 rounded-lg text-[10px] sm:text-[11px] font-bold flex items-center justify-center gap-0.5 transition-all cursor-pointer truncate"
                style={{
                  backgroundColor: active
                    ? 'var(--brand-navy)'
                    : completed
                      ? 'var(--brand-teal-soft)'
                      : 'var(--bg-subtle)',
                  color: active
                    ? '#fff'
                    : completed
                      ? 'var(--brand-teal)'
                      : 'var(--text-secondary)',
                }}
              >
                {completed && !active && <Check className="w-3 h-3 shrink-0" />}
                <span className="truncate">{s.short}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Zero-Scroll Active Step Body */}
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
          />
        )}

        {step === 2 && (
          <StepChunkBuilder
            key={`${unit.id}-chunk`}
            chunks={unit.chunks}
            ttsLang={ttsLang}
            ttsRate={ttsRate}
            onCompleteStep={() => {
              onMarkStepDone(unit.id, 2);
              setStep(3);
            }}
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
            onCompleteStep={() => {
              onMarkStepDone(unit.id, 4);
              const nextUnit = units.find((u) => u.unitNumber === unit.unitNumber + 1);
              if (nextUnit) {
                handleSelectUnit(nextUnit.id);
              }
            }}
            submitLabel={
              units.some((u) => u.unitNumber === unit.unitNumber + 1)
                ? `문장 저장 & Unit ${unit.unitNumber + 1}로 이동`
                : '내 실무 문장 저장 완료'
            }
          />
        )}
      </div>
    </div>
  );

  return (
    <div className="h-full min-h-0 flex flex-col gap-2 p-2.5 sm:p-3">
      {/* Compact Unit Selector Ribbon + Left Pane Switch (on Unfolded) */}
      <div className="shrink-0 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0">
          {units.map((u) => {
            const active = u.id === unit.id;
            const mastery = computeUnitMastery(u, srsCards);
            return (
              <button
                key={u.id}
                type="button"
                id={`unit-pill-${u.id}`}
                onClick={() => handleSelectUnit(u.id)}
                className="shrink-0 h-8 px-2.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--brand-navy)' : 'var(--bg-surface)',
                  color: active ? '#fff' : 'var(--text-primary)',
                  borderColor: active ? 'var(--brand-navy)' : 'var(--border-hairline)',
                }}
              >
                <span>U{u.unitNumber}</span>
                <span className="hidden xl:inline font-medium opacity-90 max-w-[105px] truncate">
                  {u.title.split('(')[0].trim()}
                </span>
                <span
                  className="w-2 h-2 rounded-full"
                  style={{
                    backgroundColor:
                      mastery.masteryPercent >= 75
                        ? '#10B981'
                        : mastery.masteryPercent > 0
                          ? '#F59E0B'
                          : active
                            ? 'rgba(255,255,255,0.4)'
                            : 'var(--border-hairline)',
                  }}
                />
              </button>
            );
          })}
        </div>

        {/* Unfolded: Switch Left Pane between Scan Viewer & YouTube Shadowing */}
        {isUnfolded && (
          <div
            className="shrink-0 flex items-center p-0.5 rounded-xl text-[11px] font-bold"
            style={{ backgroundColor: 'var(--bg-subtle)' }}
          >
            <button
              type="button"
              id="split-left-scan"
              onClick={() => setLeftPaneMode('scan')}
              className="px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer"
              style={{
                backgroundColor: leftPaneMode === 'scan' ? 'var(--bg-surface)' : 'transparent',
                color: leftPaneMode === 'scan' ? 'var(--brand-navy)' : 'var(--text-secondary)',
              }}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>교재 스캔</span>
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

      {/* Main Content Area: Fold 7 Unfolded 2-Pane vs Cover Single-Pane */}
      {isUnfolded ? (
        <div className="flex-1 min-h-0 grid grid-cols-12 gap-3">
          {/* Left Pane: Scan Viewer or Embedded Shadowing Studio */}
          <div className="col-span-6 h-full min-h-0">
            {leftPaneMode === 'scan' ? (
              <ScanViewer
                unit={unit}
                annotations={annotations}
                onAddAnnotation={onAddAnnotation}
                onUpdateAnnotation={onUpdateAnnotation}
                onDeleteAnnotation={onDeleteAnnotation}
                ttsLang={ttsLang}
              />
            ) : (
              <ShadowingStudio
                units={units}
                selectedUnitId={unit.id}
                onSelectUnitId={handleSelectUnit}
                savedLoops={shadowLoops}
                onSaveLoop={onSaveShadowLoop}
                onDeleteLoop={onDeleteShadowLoop}
                ttsLang={ttsLang}
                isUnfolded={false}
                embedded
              />
            )}
          </div>

          {/* Right Pane: 4-Step Practice Workspace */}
          <div className="col-span-6 h-full min-h-0">{practiceWorkspace}</div>
        </div>
      ) : (
        /* Fold 7 Cover Screen (< 720px): Full-Width Single Pane with Instant Toggle */
        <div className="flex-1 min-h-0 flex flex-col gap-2">
          {coverTab === 'scan' ? (
            <>
              <div className="flex items-center justify-between shrink-0">
                <span className="text-xs font-bold">Unit {unit.unitNumber} 교재 스캔</span>
                <button
                  type="button"
                  onClick={() => setCoverTab('practice')}
                  className="h-7 px-2.5 rounded-lg text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer"
                  style={{ backgroundColor: 'var(--brand-navy)' }}
                >
                  <Layers className="w-3.5 h-3.5" />
                  학습으로 돌아가기
                </button>
              </div>
              <div className="flex-1 min-h-0">
                <ScanViewer
                  unit={unit}
                  annotations={annotations}
                  onAddAnnotation={onAddAnnotation}
                  onUpdateAnnotation={onUpdateAnnotation}
                  onDeleteAnnotation={onDeleteAnnotation}
                  ttsLang={ttsLang}
                />
              </div>
            </>
          ) : (
            <div className="flex-1 min-h-0">{practiceWorkspace}</div>
          )}
        </div>
      )}
    </div>
  );
}
