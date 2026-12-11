import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, Shuffle, Sparkles, Volume2 } from 'lucide-react';
import { speakText } from '../../lib/speech';
import type { ChunkItem } from '../../types/schema';
import { CardNavigatorStrip, type NavItemStatus } from './CardNavigatorStrip';

interface StepChunkBuilderProps {
  chunks: ChunkItem[];
  allChunks?: ChunkItem[];
  initialMode?: 'core' | 'all';
  initialIndex?: number;
  ttsLang: 'en-US' | 'en-GB';
  ttsRate: number;
  onCompleteStep: () => void;
  actionLabel?: string;
}

function deterministicShuffle(items: string[], seedKey: string): Array<{ idx: number; text: string }> {
  const indexed = items.map((text, idx) => ({ idx, text }));
  let hash = 0;
  for (let i = 0; i < seedKey.length; i++) {
    hash = (hash * 31 + seedKey.charCodeAt(i)) >>> 0;
  }
  for (let i = indexed.length - 1; i > 0; i--) {
    hash = (hash * 1664525 + 1013904223) >>> 0;
    const j = hash % (i + 1);
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }
  if (indexed.length > 1 && indexed.every((x, i) => x.idx === i)) {
    [indexed[0], indexed[1]] = [indexed[1], indexed[0]];
  }
  return indexed;
}

export function StepChunkBuilder({
  chunks,
  allChunks,
  initialMode = 'core',
  initialIndex = 0,
  ttsLang,
  ttsRate,
  onCompleteStep,
  actionLabel = '3초 즉답으로 →',
}: StepChunkBuilderProps) {
  const hasFullSet = Boolean(allChunks && allChunks.length > chunks.length);
  const [volumeMode, setVolumeMode] = useState<'core' | 'all'>(
    hasFullSet ? initialMode : 'core',
  );
  const [itemIdx, setItemIdx] = useState(initialIndex);
  const [pickedOrder, setPickedOrder] = useState<number[]>([]);
  const [wrongShake, setWrongShake] = useState(false);
  const [activeMutationIdx, setActiveMutationIdx] = useState<number | null>(null);
  const [mutationRevealed, setMutationRevealed] = useState(false);
  const [solvedIds, setSolvedIds] = useState<Record<string, boolean>>({});

  const activeList = volumeMode === 'all' && allChunks?.length ? allChunks : chunks;
  const safeIdx = Math.min(itemIdx, Math.max(0, activeList.length - 1));
  const item = activeList[safeIdx];

  const shuffled = useMemo(
    () => (item ? deterministicShuffle(item.chunks, item.id) : []),
    [item],
  );

  useEffect(() => {
    setPickedOrder([]);
    setWrongShake(false);
    setActiveMutationIdx(null);
    setMutationRevealed(false);
  }, [safeIdx, item?.id, volumeMode]);

  const handleSwitchMode = (nextMode: 'core' | 'all') => {
    if (nextMode === volumeMode) return;
    setVolumeMode(nextMode);
    setItemIdx(0);
  };

  if (!item) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-4 gap-3 text-center">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          등록된 청크 조립 카드가 없습니다.
        </p>
        <button
          type="button"
          onClick={onCompleteStep}
          className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer"
          style={{ backgroundColor: 'var(--brand-navy)' }}
        >
          {actionLabel}
        </button>
      </div>
    );
  }

  const assembled = pickedOrder.map((i) => item.chunks[i]).join(' ');
  const isComplete = pickedOrder.length === item.chunks.length;
  const isCorrect = isComplete && assembled.trim() === item.chunks.join(' ').trim();
  const isLast = safeIdx >= activeList.length - 1;

  const handlePick = (originalIdx: number) => {
    if (pickedOrder.includes(originalIdx)) return;
    const next = [...pickedOrder, originalIdx];
    setPickedOrder(next);

    if (next.length === item.chunks.length) {
      const result = next.map((i) => item.chunks[i]).join(' ').trim();
      if (result === item.chunks.join(' ').trim()) {
        setWrongShake(false);
        setSolvedIds((prev) => ({ ...prev, [item.id]: true }));
        speakText(item.answer, { lang: ttsLang, rate: ttsRate });
      } else {
        setWrongShake(true);
      }
    }
  };

  const handleRemovePicked = (originalIdx: number) => {
    setPickedOrder((prev) => prev.filter((x) => x !== originalIdx));
    setWrongShake(false);
  };

  const handleNext = () => {
    if (isLast) {
      onCompleteStep();
    } else {
      setItemIdx(safeIdx + 1);
    }
  };

  const navStatuses: NavItemStatus[] = activeList.map((c) => (solvedIds[c.id] ? 'done' : 'idle'));

  return (
    <div className="h-full flex flex-col justify-between min-h-0 gap-2">
      {/* Header Meta + Core vs Full Volume Toggle + Number Navigator */}
      <div className="shrink-0 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md shrink-0"
              style={{
                backgroundColor: item.domain === 'b2b' ? 'var(--brand-navy)' : 'var(--brand-teal)',
                color: '#fff',
              }}
            >
              {item.domain === 'b2b' ? 'B2B' : '일상'}
            </span>
            {item.sectionRef ? (
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-md truncate"
                style={{ backgroundColor: 'var(--brand-amber-soft)', color: 'var(--brand-amber)' }}
              >
                📖 {item.sectionRef}
              </span>
            ) : (
              <span
                className="text-[10px] font-semibold px-2 py-0.5 rounded-md truncate"
                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
              >
                {item.tag}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {hasFullSet && (
              <div
                className="flex items-center p-0.5 rounded-lg text-[10px] font-bold"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <button
                  type="button"
                  id="chunk-mode-core"
                  onClick={() => handleSwitchMode('core')}
                  className="px-2 py-0.5 rounded-md cursor-pointer transition-all"
                  style={{
                    backgroundColor: volumeMode === 'core' ? 'var(--bg-surface)' : 'transparent',
                    color: volumeMode === 'core' ? 'var(--brand-navy)' : 'var(--text-secondary)',
                  }}
                >
                  핵심 {chunks.length}
                </button>
                <button
                  type="button"
                  id="chunk-mode-all"
                  onClick={() => handleSwitchMode('all')}
                  className="px-2 py-0.5 rounded-md cursor-pointer transition-all"
                  style={{
                    backgroundColor: volumeMode === 'all' ? 'var(--bg-surface)' : 'transparent',
                    color: volumeMode === 'all' ? 'var(--brand-teal)' : 'var(--text-secondary)',
                  }}
                >
                  전체 {allChunks!.length}
                </button>
              </div>
            )}

            <span className="text-xs font-mono-num font-bold" style={{ color: 'var(--text-muted)' }}>
              {safeIdx + 1}/{activeList.length}
            </span>
          </div>
        </div>

        <CardNavigatorStrip
          total={activeList.length}
          currentIndex={safeIdx}
          statuses={navStatuses}
          onSelect={setItemIdx}
          labelPrefix="청크"
        />
      </div>

      {/* Main Assembly Workspace */}
      <div className="flex-1 min-h-0 flex flex-col justify-center gap-2.5">
        <div className="text-sm sm:text-base font-bold leading-snug">{item.korean}</div>

        {/* Drop / Answer Slot */}
        <div
          className="min-h-[68px] p-3 rounded-xl border flex flex-wrap items-center gap-1.5 transition-colors"
          style={{
            backgroundColor: isCorrect
              ? 'var(--brand-teal-soft)'
              : wrongShake
                ? 'var(--brand-crimson-soft)'
                : 'var(--bg-canvas)',
            borderColor: isCorrect
              ? 'var(--brand-teal)'
              : wrongShake
                ? 'var(--brand-crimson)'
                : 'var(--border-hairline)',
          }}
        >
          {pickedOrder.length === 0 ? (
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              아래 청크 블록을 순서대로 탭해 문장을 조립하세요...
            </span>
          ) : (
            pickedOrder.map((origIdx) => (
              <button
                key={origIdx}
                type="button"
                onClick={() => !isCorrect && handleRemovePicked(origIdx)}
                className="px-2.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold shadow-2xs cursor-pointer transition-transform active:scale-95"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                {item.chunks[origIdx]}
              </button>
            ))
          )}
        </div>

        {/* Status feedback or shuffled chunk bank */}
        {!isCorrect ? (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {shuffled.map((entry) => {
                const used = pickedOrder.includes(entry.idx);
                return (
                  <button
                    key={entry.idx}
                    type="button"
                    disabled={used}
                    onClick={() => handlePick(entry.idx)}
                    className="px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-all cursor-pointer active:scale-95 disabled:opacity-30 disabled:cursor-default"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {entry.text}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between gap-2">
              {wrongShake ? (
                <span className="text-xs font-semibold" style={{ color: 'var(--brand-crimson)' }}>
                  어순이 조금 다릅니다! 탭해서 빼거나 초기화하세요.
                </span>
              ) : (
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  주어 + 동사 덩어리부터 순서대로 탭하세요.
                </span>
              )}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setPickedOrder(item.chunks.map((_, i) => i));
                    setWrongShake(false);
                    setSolvedIds((prev) => ({ ...prev, [item.id]: true }));
                    speakText(item.answer, { lang: ttsLang, rate: ttsRate });
                  }}
                  className="text-[11px] font-semibold px-2 py-1 rounded-md cursor-pointer"
                  style={{ color: 'var(--brand-navy)', backgroundColor: 'var(--bg-subtle)' }}
                >
                  정답 보기
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPickedOrder([]);
                    setWrongShake(false);
                  }}
                  className="h-7 px-2 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  style={{ color: 'var(--text-secondary)', backgroundColor: 'var(--bg-subtle)' }}
                >
                  <RotateCcw className="w-3 h-3" />
                  초기화
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div
            className="p-3 rounded-xl border space-y-2"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--brand-teal)' }}>
                <CheckCircle2 className="w-4 h-4" />
                <span>{item.mutations.length > 0 ? '조립 완료! 실시간 문장 변형 도전' : '조립 완료! 소리 내어 한 번 따라 말해 보세요'}</span>
              </div>
              <button
                type="button"
                onClick={() => speakText(item.answer, { lang: ttsLang, rate: ttsRate })}
                className="h-7 px-2 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--brand-navy)' }}
              >
                <Volume2 className="w-3.5 h-3.5" />
                듣기
              </button>
            </div>

            {item.mutations.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex flex-wrap gap-1.5">
                  {item.mutations.map((m, idx) => (
                    <button
                      key={m.label}
                      type="button"
                      onClick={() => {
                        setActiveMutationIdx(idx);
                        setMutationRevealed(false);
                      }}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border cursor-pointer"
                      style={{
                        backgroundColor:
                          activeMutationIdx === idx ? 'var(--brand-navy)' : 'var(--bg-surface)',
                        color: activeMutationIdx === idx ? '#fff' : 'var(--text-primary)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <Shuffle className="w-3 h-3" />
                      {m.label}
                    </button>
                  ))}
                </div>

                {activeMutationIdx !== null && item.mutations[activeMutationIdx] && (
                  <div
                    className="p-2.5 rounded-lg border space-y-1.5"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  >
                    <div className="text-xs font-semibold">
                      {item.mutations[activeMutationIdx].promptKo}
                    </div>
                    {mutationRevealed ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-bold" style={{ color: 'var(--brand-teal)' }}>
                          {item.mutations[activeMutationIdx].answer}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            speakText(item.mutations[activeMutationIdx].answer, {
                              lang: ttsLang,
                              rate: ttsRate,
                            })
                          }
                          className="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                          style={{ backgroundColor: 'var(--brand-teal-soft)', color: 'var(--brand-teal)' }}
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setMutationRevealed(true);
                          speakText(item.mutations[activeMutationIdx].answer, {
                            lang: ttsLang,
                            rate: ttsRate,
                          });
                        }}
                        className="text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        style={{ color: 'var(--brand-navy)' }}
                      >
                        <Sparkles className="w-3 h-3" />
                        입으로 변형해 보고 탭하여 확인 →
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Action Bar */}
      <div className="shrink-0 flex items-center gap-2 pt-1">
        {safeIdx > 0 && (
          <button
            type="button"
            id="btn-chunk-prev"
            onClick={() => setItemIdx(Math.max(0, safeIdx - 1))}
            className="h-11 px-3.5 rounded-xl text-xs font-semibold border cursor-pointer shrink-0"
            style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
          >
            이전
          </button>
        )}
        {volumeMode === 'all' && !isLast && (
          <button
            type="button"
            id="btn-chunk-skip-to-speak"
            onClick={onCompleteStep}
            className="h-11 px-3 rounded-xl text-xs font-bold border cursor-pointer shrink-0"
            style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
          >
            즉답으로 →
          </button>
        )}
        <button
          type="button"
          id="btn-chunk-next"
          onClick={handleNext}
          className="flex-1 h-11 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition-transform active:scale-[0.99]"
          style={{ backgroundColor: isCorrect ? 'var(--brand-teal)' : 'var(--brand-navy)' }}
        >
          <span>{isLast ? actionLabel : `다음 청크 (${safeIdx + 2}/${activeList.length}) →`}</span>
        </button>
      </div>
    </div>
  );
}
