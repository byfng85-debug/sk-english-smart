import { useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, Volume2 } from 'lucide-react';
import { speakText } from '../../lib/speech';
import type { TrapItem } from '../../types/schema';
import { CardNavigatorStrip, type NavItemStatus } from './CardNavigatorStrip';

interface StepTrapContrastProps {
  traps: TrapItem[];
  ttsLang: 'en-US' | 'en-GB';
  ttsRate: number;
  onCompleteStep: () => void;
  actionLabel?: string;
}

export function StepTrapContrast({
  traps,
  ttsLang,
  ttsRate,
  onCompleteStep,
  actionLabel = '2단계 청크 조립으로 →',
}: StepTrapContrastProps) {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});

  const item = traps[index];
  if (!item) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-4 text-center gap-3">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          등록된 오답 대비 카드가 없습니다.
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

  const isLast = index >= traps.length - 1;

  const handleSelectTrap = (nextIdx: number) => {
    setIndex(nextIdx);
    const target = traps[nextIdx];
    setRevealed(Boolean(target && checkedIds[target.id]));
  };

  const handleNext = () => {
    if (!revealed) {
      setRevealed(true);
      setCheckedIds((prev) => ({ ...prev, [item.id]: true }));
      speakText(item.correct, { lang: ttsLang, rate: ttsRate });
      return;
    }
    if (isLast) {
      onCompleteStep();
    } else {
      handleSelectTrap(index + 1);
    }
  };

  const navStatuses: NavItemStatus[] = traps.map((t) => (checkedIds[t.id] ? 'done' : 'idle'));

  return (
    <div className="h-full flex flex-col justify-between min-h-0 gap-2">
      {/* Top Meta Row + Clickable Card Strip */}
      <div className="shrink-0 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md shrink-0"
              style={{
                backgroundColor: item.domain === 'b2b' ? 'var(--brand-navy)' : 'var(--brand-teal)',
                color: '#fff',
              }}
            >
              {item.domain === 'b2b' ? 'B2B 무역' : '일상 회화'}
            </span>
            {item.sectionRef && (
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-md truncate"
                style={{ backgroundColor: 'var(--brand-amber-soft)', color: 'var(--brand-amber)' }}
              >
                📖 {item.sectionRef}
              </span>
            )}
            <span
              className="text-[11px] font-semibold px-2 py-0.5 rounded-md truncate hidden sm:inline"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
            >
              {item.tag}
            </span>
          </div>
          <span className="text-xs font-mono-num font-semibold" style={{ color: 'var(--text-muted)' }}>
            {index + 1} / {traps.length}
          </span>
        </div>

        <CardNavigatorStrip
          total={traps.length}
          currentIndex={index}
          statuses={navStatuses}
          onSelect={handleSelectTrap}
          labelPrefix="오답"
        />
      </div>

      {/* Main Contrast Card (fits without scroll) */}
      <div className="flex-1 min-h-0 flex flex-col justify-center gap-2.5">
        <div className="text-sm sm:text-base font-bold leading-snug">
          {item.korean}
        </div>

        {/* Wrong Trap Box */}
        <div
          className="p-3 rounded-xl border space-y-1"
          style={{
            backgroundColor: 'var(--brand-crimson-soft)',
            borderColor: 'rgba(190, 18, 60, 0.22)',
          }}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: 'var(--brand-crimson)' }}>
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>흔한 오답 (Trap)</span>
          </div>
          <p className="text-sm sm:text-[15px] font-medium line-through decoration-rose-500/70">
            {item.wrong}
          </p>
        </div>

        {/* Correct Answer Reveal Box */}
        {revealed ? (
          <div
            className="p-3 rounded-xl border space-y-2 transition-all"
            style={{
              backgroundColor: 'var(--brand-teal-soft)',
              borderColor: 'rgba(15, 118, 110, 0.25)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: 'var(--brand-teal)' }}>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>자연스러운 실전 정답</span>
              </div>
              <button
                type="button"
                onClick={() => speakText(item.correct, { lang: ttsLang, rate: ttsRate })}
                className="h-7 px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--brand-teal)' }}
              >
                <Volume2 className="w-3.5 h-3.5" />
                발음 듣기
              </button>
            </div>
            <p className="text-[15px] sm:text-base font-bold leading-snug">{item.correct}</p>
            <p className="text-xs leading-relaxed pt-1 border-t" style={{ borderColor: 'rgba(15,118,110,0.16)', color: 'var(--text-secondary)' }}>
              {item.whyKo}
            </p>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleNext}
            className="p-4 rounded-xl border border-dashed text-center space-y-1 cursor-pointer transition-colors hover:opacity-90"
            style={{
              borderColor: 'var(--border-hairline)',
              backgroundColor: 'var(--bg-subtle)',
            }}
          >
            <div className="text-xs font-bold" style={{ color: 'var(--brand-navy)' }}>
              어디가 어색한지 머릿속으로 2초 고쳐 본 뒤 탭하세요
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              정답 문장 + 원어민 발음 자동 재생
            </div>
          </button>
        )}
      </div>

      {/* Bottom Thumb-Zone Action */}
      <div className="shrink-0 flex items-center gap-2 pt-1">
        {index > 0 && (
          <button
            type="button"
            onClick={() => {
              setIndex((i) => Math.max(0, i - 1));
              setRevealed(true);
            }}
            className="h-11 px-3.5 rounded-xl text-xs font-semibold border cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
          >
            이전
          </button>
        )}
        <button
          type="button"
          id="btn-trap-next"
          onClick={handleNext}
          className="flex-1 h-11 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-1.5 shadow-xs transition-transform active:scale-[0.99] cursor-pointer"
          style={{ backgroundColor: revealed ? 'var(--brand-teal)' : 'var(--brand-navy)' }}
        >
          <span>{!revealed ? '정답 및 해설 확인' : isLast ? actionLabel : '다음 오답 대비 →'}</span>
          {!revealed && <ArrowRight className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}
