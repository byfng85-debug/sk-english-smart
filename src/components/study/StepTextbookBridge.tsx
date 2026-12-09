import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import { speakText } from '../../lib/speech';
import type { TextbookSectionBridge } from '../../types/schema';

interface StepTextbookBridgeProps {
  sections: TextbookSectionBridge[];
  ttsLang: 'en-US' | 'en-GB';
  ttsRate: number;
  onCompleteStep: () => void;
  actionLabel?: string;
}

export function StepTextbookBridge({
  sections,
  ttsLang,
  ttsRate,
  onCompleteStep,
  actionLabel = '1단계 오답 대비로 →',
}: StepTextbookBridgeProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [passedCodes, setPassedCodes] = useState<string[]>([]);

  const item = sections[activeIdx];

  useEffect(() => {
    setSelectedOpt(null);
  }, [activeIdx, item?.code]);

  if (!item) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-4 gap-3 text-center">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          등록된 교재 A·B·C 뼈대 카드가 없습니다.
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

  const isCorrectChoice = selectedOpt === item.miniCheck.answerIndex;
  const isAnswered = selectedOpt !== null;
  const isLast = activeIdx >= sections.length - 1;

  const handleChooseOption = (optIdx: number) => {
    setSelectedOpt(optIdx);
    if (optIdx === item.miniCheck.answerIndex) {
      setPassedCodes((prev) => (prev.includes(item.code) ? prev : [...prev, item.code]));
      speakText(item.businessBridgeEn, { lang: ttsLang, rate: ttsRate });
    }
  };

  const handleNext = () => {
    if (isLast) {
      onCompleteStep();
    } else {
      setActiveIdx((i) => i + 1);
    }
  };

  return (
    <div className="h-full flex flex-col justify-between min-h-0 gap-2">
      {/* Section Tabs (A / B / C) matching the left textbook scan */}
      <div className="shrink-0 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {sections.map((sec, idx) => {
            const active = idx === activeIdx;
            const passed = passedCodes.includes(sec.code);
            return (
              <button
                key={sec.code}
                type="button"
                id={`bridge-sec-${sec.code}`}
                onClick={() => setActiveIdx(idx)}
                className="h-7 px-2.5 rounded-lg text-xs font-extrabold flex items-center gap-1 border transition-all cursor-pointer"
                style={{
                  backgroundColor: active
                    ? 'var(--brand-navy)'
                    : passed
                      ? 'var(--brand-teal-soft)'
                      : 'var(--bg-subtle)',
                  color: active ? '#fff' : passed ? 'var(--brand-teal)' : 'var(--text-secondary)',
                  borderColor: active ? 'var(--brand-navy)' : 'var(--border-hairline)',
                }}
              >
                {passed && !active && <CheckCircle2 className="w-3 h-3" />}
                <span>{sec.code}</span>
              </button>
            );
          })}
        </div>
        <span className="text-[11px] font-semibold truncate" style={{ color: 'var(--text-muted)' }}>
          교재 좌측 스캔 {item.code} 핵심
        </span>
      </div>

      {/* Main Zero-Scroll Body */}
      <div className="flex-1 min-h-0 flex flex-col justify-center gap-2">
        {/* 1. Core Textbook Formula + B2B Bridge Card */}
        <div
          className="p-3 rounded-2xl border space-y-2"
          style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs sm:text-sm font-extrabold tracking-tight flex items-center gap-1.5 min-w-0">
              <BookOpen className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--brand-navy)' }} />
              <span className="truncate">
                {item.code}. {item.titleKo}
              </span>
            </div>
          </div>

          {/* Core Rule Formula */}
          <div
            className="px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-mono-num font-bold"
            style={{ backgroundColor: 'var(--brand-amber-soft)', color: 'var(--brand-amber)' }}
          >
            공식: {item.formula}
          </div>

          {/* Bridge: Textbook Skeleton -> Real B2B Application */}
          <div className="space-y-1.5 pt-0.5">
            <div className="text-[11px] flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
              <span className="font-bold shrink-0">교재 패턴</span>
              <span className="font-mono-num truncate">{item.patternEn}</span>
            </div>

            <div
              className="p-2.5 rounded-xl border flex items-center justify-between gap-2"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            >
              <div className="min-w-0">
                <div
                  className="text-[10px] font-bold flex items-center gap-1 mb-0.5"
                  style={{ color: 'var(--brand-teal)' }}
                >
                  <Briefcase className="w-3 h-3" />
                  <span>실무 바로 적용</span>
                </div>
                <div className="text-xs sm:text-[13px] font-bold leading-snug">
                  {item.businessBridgeEn}
                </div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {item.businessBridgeKo}
                </div>
              </div>
              <button
                type="button"
                onClick={() => speakText(item.businessBridgeEn, { lang: ttsLang, rate: ttsRate })}
                aria-label="실무 브릿지 발음 듣기"
                className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
                style={{ backgroundColor: 'var(--brand-teal-soft)', color: 'var(--brand-teal)' }}
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* 2. 5-Second Mini Check (Remixed B2B/Daily Micro-Drill) */}
        <div
          className="p-3 rounded-2xl border space-y-2"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md flex items-center gap-1"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--brand-navy)' }}
            >
              <Sparkles className="w-3 h-3" />
              5초 미니 체크 ({item.code})
            </span>
            <span className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
              {item.miniCheck.promptKo}
            </span>
          </div>

          <div className="text-xs sm:text-sm font-bold leading-snug">
            {item.miniCheck.question}
          </div>

          <div className={`grid gap-1.5 ${item.miniCheck.options.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
            {item.miniCheck.options.map((opt, idx) => {
              const isPicked = selectedOpt === idx;
              const isRight = idx === item.miniCheck.answerIndex;
              let bg = 'var(--bg-canvas)';
              let border = 'var(--border-hairline)';
              let color = 'var(--text-primary)';

              if (isAnswered) {
                if (isRight) {
                  bg = 'var(--brand-teal-soft)';
                  border = 'var(--brand-teal)';
                  color = 'var(--brand-teal)';
                } else if (isPicked) {
                  bg = 'var(--brand-crimson-soft)';
                  border = 'var(--brand-crimson)';
                  color = 'var(--brand-crimson)';
                }
              }

              return (
                <button
                  key={opt}
                  type="button"
                  id={`minicheck-opt-${idx}`}
                  onClick={() => handleChooseOption(idx)}
                  className="min-h-10 px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer active:scale-[0.98]"
                  style={{ backgroundColor: bg, borderColor: border, color }}
                >
                  {isAnswered && isRight && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                  {isAnswered && isPicked && !isRight && <XCircle className="w-3.5 h-3.5 shrink-0" />}
                  <span className="truncate">{opt}</span>
                </button>
              );
            })}
          </div>

          {isAnswered && (
            <div
              className="text-[11px] leading-snug px-2.5 py-1.5 rounded-lg font-medium"
              style={{
                backgroundColor: isCorrectChoice ? 'var(--brand-teal-soft)' : 'var(--brand-amber-soft)',
                color: isCorrectChoice ? 'var(--brand-teal)' : 'var(--brand-amber)',
              }}
            >
              {isCorrectChoice ? '정확합니다! ' : '체크 포인트: '}
              {item.miniCheck.explainKo}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Thumb-Zone CTA */}
      <div className="shrink-0 flex items-center gap-2 pt-0.5">
        {activeIdx > 0 && (
          <button
            type="button"
            onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
            className="h-11 px-3.5 rounded-xl text-xs font-semibold border cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
          >
            이전
          </button>
        )}
        <button
          type="button"
          id="btn-bridge-next"
          onClick={handleNext}
          className="flex-1 h-11 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-1.5 shadow-xs transition-transform active:scale-[0.99] cursor-pointer"
          style={{
            backgroundColor: isCorrectChoice || isLast ? 'var(--brand-teal)' : 'var(--brand-navy)',
          }}
        >
          <span>
            {isLast
              ? actionLabel
              : `다음 규칙 (${sections[activeIdx + 1].code}) →`}
          </span>
          {!isLast && <ArrowRight className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}
