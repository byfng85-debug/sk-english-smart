import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Eye,
  Keyboard,
  Mic,
  MicOff,
  RotateCcw,
  Timer,
  Volume2,
} from 'lucide-react';
import {
  evaluateSpeech,
  isSttSupported,
  speakText,
  startSpeechRecognition,
  type SpeechEvaluation,
  type SttSession,
} from '../../lib/speech';
import { formatNextDueKo, scheduleSrsCard } from '../../lib/srs';
import type { SpeakDrillItem, SrsCardState, SrsRating } from '../../types/schema';
import { CardNavigatorStrip, type NavItemStatus } from './CardNavigatorStrip';

interface StepInstantSpeakProps {
  drills: Array<{ drill: SpeakDrillItem; unitId: string; unitNumber?: number }>;
  srsCards: Record<string, SrsCardState>;
  ttsLang: 'en-US' | 'en-GB';
  ttsRate: number;
  preferredInput: 'voice' | 'type';
  onToggleInputMode: (mode: 'voice' | 'type') => void;
  onRateCard: (cardId: string, unitId: string, rating: SrsRating, score?: number) => void;
  onCompleteStep: () => void;
  compact?: boolean;
}

export function StepInstantSpeak({
  drills,
  srsCards,
  ttsLang,
  ttsRate,
  preferredInput,
  onToggleInputMode,
  onRateCard,
  onCompleteStep,
  compact = false,
}: StepInstantSpeakProps) {
  const [idx, setIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(3.0);
  const [timerRunning, setTimerRunning] = useState(true);
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [typedText, setTypedText] = useState('');
  const [sttError, setSttError] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<SpeechEvaluation | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);
  const [sessionRatings, setSessionRatings] = useState<Record<string, SrsRating>>({});

  const sttRef = useRef<SttSession | null>(null);
  const current = drills[idx];
  const sttAvailable = isSttSupported();
  const useTyping = preferredInput === 'type' || !sttAvailable;

  // Reset per card & run 3-second countdown
  useEffect(() => {
    sttRef.current?.abort();
    sttRef.current = null;
    setListening(false);
    setInterimText('');
    setTypedText('');
    setSttError(null);
    setEvaluation(null);
    setShowHint(false);
    setShowAnswer(false);
    const limit = current?.drill.timeLimitSec ?? 3;
    setTimeLeft(limit);
    setTimerRunning(true);
  }, [idx, current?.drill.id]);

  useEffect(() => {
    if (!timerRunning || evaluation || showAnswer) return;
    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 0.1) {
          setTimerRunning(false);
          return 0;
        }
        return Number((prev - 0.1).toFixed(1));
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [timerRunning, evaluation, showAnswer]);

  useEffect(() => {
    return () => {
      sttRef.current?.abort();
    };
  }, []);

  if (!current) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-4 gap-3 text-center">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          모든 3초 즉답 카드를 완료했습니다!
        </p>
        <button
          type="button"
          onClick={onCompleteStep}
          className="px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer"
          style={{ backgroundColor: 'var(--brand-teal)' }}
        >
          다음 단계로 →
        </button>
      </div>
    );
  }

  const { drill, unitId } = current;
  const existingCard = srsCards[drill.id];
  const limitSec = drill.timeLimitSec ?? 3;
  const progressPct = Math.max(0, Math.min(100, (timeLeft / limitSec) * 100));

  // Preview next SRS due label for each rating button
  const previewDue = (r: SrsRating) => {
    const next = scheduleSrsCard(existingCard, drill.id, unitId, r, evaluation?.score);
    return formatNextDueKo(next.dueAt);
  };

  const handleToggleMic = () => {
    if (listening) {
      sttRef.current?.stop();
      setListening(false);
      return;
    }

    setSttError(null);
    setInterimText('');
    setTimerRunning(false);
    setListening(true);

    const session = startSpeechRecognition({
      lang: ttsLang,
      onInterim: (text) => setInterimText(text),
      onFinal: (finalText) => {
        setInterimText(finalText);
        const res = evaluateSpeech(finalText, drill.target, drill.acceptable);
        setEvaluation(res);
        setShowAnswer(true);
      },
      onError: (msg) => {
        setSttError(msg);
        setListening(false);
      },
      onEnd: () => {
        setListening(false);
      },
    });
    sttRef.current = session;
    if (!session) setListening(false);
  };

  const handleGradeTyped = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedText.trim()) return;
    setTimerRunning(false);
    const res = evaluateSpeech(typedText.trim(), drill.target, drill.acceptable);
    setEvaluation(res);
    setShowAnswer(true);
  };

  const handleRate = (rating: SrsRating) => {
    sttRef.current?.abort();
    setSessionRatings((prev) => ({ ...prev, [drill.id]: rating }));
    onRateCard(drill.id, unitId, rating, evaluation?.score);
    if (idx >= drills.length - 1) {
      onCompleteStep();
    } else {
      setIdx((i) => i + 1);
    }
  };

  const navStatuses: NavItemStatus[] = drills.map((d) => {
    const r = sessionRatings[d.drill.id];
    if (r === 'instant') return 'done';
    if (r === 'fuzzy') return 'warn';
    if (r === 'blocked') return 'bad';
    return 'idle';
  });

  const handleJumpTo = (nextIdx: number) => {
    sttRef.current?.abort();
    setIdx(nextIdx);
  };

  return (
    <div className="h-full flex flex-col justify-between min-h-0 gap-2">
      {/* Top Bar: Domain + Timer + Mode Switch + Clickable Number Navigator */}
      <div className="shrink-0 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md shrink-0"
              style={{
                backgroundColor: drill.domain === 'b2b' ? 'var(--brand-navy)' : 'var(--brand-teal)',
                color: '#fff',
              }}
            >
              {drill.domain === 'b2b' ? 'B2B' : '일상'}
            </span>
            {drill.sectionRef ? (
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-md truncate"
                style={{ backgroundColor: 'var(--brand-amber-soft)', color: 'var(--brand-amber)' }}
              >
                📖 {drill.sectionRef}
              </span>
            ) : (
              <span
                className="text-[11px] font-semibold px-2 py-0.5 rounded-md truncate"
                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
              >
                {current.unitNumber ? `U${current.unitNumber} · ` : ''}
                {drill.tag}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleInputMode(useTyping ? 'voice' : 'type')}
              title={useTyping ? '마이크 말하기 모드로 전환' : '조용한 곳에서 타이핑 채점 모드로 전환'}
              className="h-6 px-2 rounded-md text-[10px] font-semibold flex items-center gap-1 border cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
            >
              {useTyping ? <Mic className="w-3 h-3" /> : <Keyboard className="w-3 h-3" />}
              <span>{useTyping ? '마이크' : '타이핑'}</span>
            </button>
            <span className="text-xs font-mono-num font-bold" style={{ color: 'var(--text-muted)' }}>
              {idx + 1}/{drills.length}
            </span>
          </div>
        </div>

        {/* 3-Second Countdown Progress Bar */}
        <div className="flex items-center gap-2">
          <Timer
            className="w-3.5 h-3.5 shrink-0"
            style={{ color: timeLeft === 0 ? 'var(--brand-crimson)' : 'var(--brand-amber)' }}
          />
          <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <div
              className="h-full rounded-full transition-all duration-100"
              style={{
                width: `${progressPct}%`,
                backgroundColor:
                  progressPct > 40 ? 'var(--brand-teal)' : progressPct > 15 ? '#F59E0B' : 'var(--brand-crimson)',
              }}
            />
          </div>
          <span
            className="text-[11px] font-mono-num font-bold w-8 text-right"
            style={{ color: timeLeft === 0 ? 'var(--brand-crimson)' : 'var(--text-secondary)' }}
          >
            {timeLeft.toFixed(1)}s
          </span>
        </div>

        <CardNavigatorStrip
          total={drills.length}
          currentIndex={idx}
          statuses={navStatuses}
          onSelect={handleJumpTo}
          labelPrefix="즉답"
        />
      </div>

      {/* Center Prompt + Speech / Diff Card */}
      <div className="flex-1 min-h-0 flex flex-col justify-center gap-2.5">
        <div
          className={`${compact ? 'p-3' : 'p-4'} rounded-2xl border space-y-2`}
          style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
        >
          <div className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
            3초 안에 영어로 즉시 말해 보세요
          </div>
          <div className={`${compact ? 'text-base' : 'text-lg'} font-bold leading-snug tracking-tight`}>
            {drill.korean}
          </div>

          {showHint && !showAnswer && (
            <div
              className="text-xs font-mono-num px-2.5 py-1.5 rounded-lg"
              style={{ backgroundColor: 'var(--brand-amber-soft)', color: 'var(--brand-amber)' }}
            >
              힌트: {drill.hint}
            </div>
          )}

          {/* Voice or Typing Input Area */}
          {!evaluation && (
            <div className="pt-1">
              {useTyping ? (
                <form onSubmit={handleGradeTyped} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={typedText}
                    onChange={(e) => setTypedText(e.target.value)}
                    placeholder="영어로 입력 후 Enter (예: Mulder's granola...)"
                    className="flex-1 h-10 px-3 rounded-xl text-sm border outline-none focus:border-blue-600"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  />
                  <button
                    type="submit"
                    className="h-10 px-3.5 rounded-xl text-xs font-bold text-white cursor-pointer shrink-0"
                    style={{ backgroundColor: 'var(--brand-navy)' }}
                  >
                    채점
                  </button>
                </form>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="relative shrink-0">
                      {listening && (
                        <span
                          className="absolute inset-0 rounded-full animate-mic-ring"
                          style={{ backgroundColor: 'var(--brand-crimson)' }}
                        />
                      )}
                      <button
                        type="button"
                        id="btn-speak-mic"
                        onClick={handleToggleMic}
                        className="relative w-12 h-12 rounded-full flex items-center justify-center text-white shadow-sm transition-transform active:scale-95 cursor-pointer"
                        style={{
                          backgroundColor: listening ? 'var(--brand-crimson)' : 'var(--brand-navy)',
                        }}
                        aria-label={listening ? '녹음 중지' : '마이크 말하기 시작'}
                      >
                        {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                      </button>
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold">
                        {listening ? '듣고 있습니다... 영어로 말씀하세요' : '마이크를 탭해 3초 즉답 채점'}
                      </div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                        {interimText || '브라우저 무료 Web Speech STT (외부 과금 0원)'}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {sttError && (
                <div className="mt-1.5 text-[11px] font-medium" style={{ color: 'var(--brand-crimson)' }}>
                  {sttError}
                </div>
              )}
            </div>
          )}

          {/* STT Word Diff Result */}
          {evaluation && (
            <div
              className="p-2.5 rounded-xl border space-y-2"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span
                    className="text-xs font-mono-num font-extrabold px-2 py-0.5 rounded-md"
                    style={{
                      backgroundColor:
                        evaluation.verdict === 'excellent'
                          ? 'var(--brand-teal-soft)'
                          : evaluation.verdict === 'close'
                            ? 'var(--brand-amber-soft)'
                            : 'var(--brand-crimson-soft)',
                      color:
                        evaluation.verdict === 'excellent'
                          ? 'var(--brand-teal)'
                          : evaluation.verdict === 'close'
                            ? 'var(--brand-amber)'
                            : 'var(--brand-crimson)',
                    }}
                  >
                    일치율 {evaluation.score}%
                  </span>
                  <span className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    {evaluation.verdict === 'excellent'
                      ? '완벽한 즉답!'
                      : evaluation.verdict === 'close'
                        ? '거의 맞았어요'
                        : '누락된 단어를 확인하세요'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEvaluation(null);
                    setInterimText('');
                    setTypedText('');
                  }}
                  className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <RotateCcw className="w-3 h-3" />
                  다시 말하기
                </button>
              </div>

              {/* Word-by-word Diff Chips */}
              <div className="flex flex-wrap gap-1 text-xs leading-relaxed">
                {evaluation.tokens.map((tok, i) => (
                  <span
                    key={`${tok.word}-${i}`}
                    className="px-1.5 py-0.5 rounded font-semibold"
                    style={
                      tok.status === 'match'
                        ? { backgroundColor: 'var(--brand-teal-soft)', color: 'var(--brand-teal)' }
                        : tok.status === 'missing'
                          ? {
                              backgroundColor: 'var(--brand-amber-soft)',
                              color: 'var(--brand-amber)',
                              textDecoration: 'underline dotted',
                            }
                          : {
                              backgroundColor: 'var(--brand-crimson-soft)',
                              color: 'var(--brand-crimson)',
                              textDecoration: 'line-through',
                            }
                    }
                  >
                    {tok.word}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Target Answer + Native TTS */}
          {showAnswer ? (
            <div
              className="p-2.5 rounded-xl flex items-center justify-between gap-2"
              style={{ backgroundColor: 'var(--brand-teal-soft)' }}
            >
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--brand-teal)' }}>
                  모범 정답
                </div>
                <div className="text-sm font-bold leading-snug">{drill.target}</div>
              </div>
              <button
                type="button"
                onClick={() => speakText(drill.target, { lang: ttsLang, rate: ttsRate })}
                className="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--brand-teal)' }}
                aria-label="모범 발음 듣기"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-lg cursor-pointer"
                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
              >
                {showHint ? '힌트 숨기기' : '첫 단어 힌트'}
              </button>
              <button
                type="button"
                id="btn-reveal-speak-answer"
                onClick={() => {
                  setShowAnswer(true);
                  setTimerRunning(false);
                  speakText(drill.target, { lang: ttsLang, rate: ttsRate });
                }}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer"
                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--brand-navy)' }}
              >
                <Eye className="w-3 h-3" />
                정답 · 발음 보기
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Thumb-Zone SRS Rating Bar */}
      <div className="shrink-0 space-y-1">
        <div className="text-[10px] font-semibold text-center" style={{ color: 'var(--text-muted)' }}>
          스스로 체감한 즉답 속도를 탭하면 망각곡선(SRS)에 자동 예약됩니다
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            id="btn-srs-blocked"
            onClick={() => handleRate('blocked')}
            className="h-12 rounded-xl border flex flex-col items-center justify-center leading-tight cursor-pointer transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--brand-crimson-soft)',
              borderColor: 'rgba(190,18,60,0.28)',
              color: 'var(--brand-crimson)',
            }}
          >
            <span className="text-xs font-extrabold">막힘</span>
            <span className="text-[10px] font-mono-num opacity-80">{previewDue('blocked')}</span>
          </button>

          <button
            type="button"
            id="btn-srs-fuzzy"
            onClick={() => handleRate('fuzzy')}
            className="h-12 rounded-xl border flex flex-col items-center justify-center leading-tight cursor-pointer transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--brand-amber-soft)',
              borderColor: 'rgba(180,83,9,0.28)',
              color: 'var(--brand-amber)',
            }}
          >
            <span className="text-xs font-extrabold">애매함</span>
            <span className="text-[10px] font-mono-num opacity-80">{previewDue('fuzzy')}</span>
          </button>

          <button
            type="button"
            id="btn-srs-instant"
            onClick={() => handleRate('instant')}
            className="h-12 rounded-xl flex flex-col items-center justify-center leading-tight text-white shadow-xs cursor-pointer transition-transform active:scale-95"
            style={{ backgroundColor: 'var(--brand-teal)' }}
          >
            <span className="text-xs font-extrabold flex items-center gap-0.5">
              <Check className="w-3.5 h-3.5" />
              1초 즉답
            </span>
            <span className="text-[10px] font-mono-num opacity-90">{previewDue('instant')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
