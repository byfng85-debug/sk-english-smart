import { useRef, useState } from 'react';
import { BookmarkCheck, Lightbulb, Mic, MicOff, Trash2, Volume2 } from 'lucide-react';
import { isSttSupported, speakText, startSpeechRecognition, type SttSession } from '../../lib/speech';
import type { OutputPromptItem, SavedSentence, UnitModule } from '../../types/schema';

interface StepMySentenceProps {
  unit: UnitModule;
  prompt?: OutputPromptItem;
  savedSentences: SavedSentence[];
  ttsLang: 'en-US' | 'en-GB';
  ttsRate: number;
  onSaveSentence: (entry: Omit<SavedSentence, 'id' | 'createdAt'>) => void;
  onDeleteSentence: (id: string) => void;
  onCompleteStep: () => void;
  onSkip?: () => void;
  submitLabel?: string;
}

export function StepMySentence({
  unit,
  prompt,
  savedSentences,
  ttsLang,
  ttsRate,
  onSaveSentence,
  onDeleteSentence,
  onCompleteStep,
  onSkip,
  submitLabel = '저장 & 완료',
}: StepMySentenceProps) {
  const activePrompt = prompt ?? unit.outputPrompts[0];
  const [sentence, setSentence] = useState('');
  const [koreanNote, setKoreanNote] = useState('');
  const [showSample, setShowSample] = useState(false);
  const [dictating, setDictating] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const sttRef = useRef<SttSession | null>(null);
  const unitSentences = savedSentences.filter((s) => s.unitId === unit.id).slice(0, 3);

  const handleToggleDictate = () => {
    if (dictating) {
      sttRef.current?.stop();
      setDictating(false);
      return;
    }
    setDictating(true);
    const session = startSpeechRecognition({
      lang: ttsLang,
      onInterim: (txt) => setSentence(txt),
      onFinal: (txt) => setSentence(txt),
      onEnd: () => setDictating(false),
      onError: () => setDictating(false),
    });
    sttRef.current = session;
    if (!session) setDictating(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sentence.trim()) return;
    onSaveSentence({
      unitId: unit.id,
      unitNumber: unit.unitNumber,
      promptId: activePrompt?.id,
      domain: activePrompt?.domain ?? 'b2b',
      sentence: sentence.trim(),
      koreanNote: koreanNote.trim() || activePrompt?.situationKo || `Unit ${unit.unitNumber} 실전 문장`,
    });
    setSentence('');
    setKoreanNote('');
    setJustSaved(true);
    window.setTimeout(() => {
      onCompleteStep();
    }, 350);
  };

  return (
    <div className="h-full flex flex-col justify-between min-h-0 gap-2.5">
      {/* Situation Prompt */}
      <div
        className="shrink-0 p-3 rounded-xl border space-y-2"
        style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md"
            style={{ backgroundColor: 'var(--brand-navy)', color: '#fff' }}
          >
            4단계 · 내 실무 문장 1줄
          </span>
          {activePrompt?.sample && (
            <button
              type="button"
              onClick={() => setShowSample((v) => !v)}
              className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
              style={{ color: 'var(--brand-amber)' }}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              {showSample ? '예시 닫기' : '모범 예시 보기'}
            </button>
          )}
        </div>
        <p className="text-xs sm:text-sm font-bold leading-snug">
          {activePrompt?.situationKo ??
            `Unit ${unit.unitNumber} (${unit.title}) 패턴으로 오늘 업무에 쓸 1문장을 만들어 보세요.`}
        </p>

        {activePrompt?.starter && (
          <button
            type="button"
            onClick={() => setSentence(activePrompt.starter.replace(/\.\.\.$/, ' '))}
            className="text-[11px] font-mono-num px-2.5 py-1 rounded-lg border cursor-pointer hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--brand-navy)',
            }}
          >
            + 시작 문구 넣기: "{activePrompt.starter}"
          </button>
        )}

        {showSample && activePrompt?.sample && (
          <div
            className="p-2 rounded-lg text-xs flex items-center justify-between gap-2"
            style={{ backgroundColor: 'var(--brand-teal-soft)', color: 'var(--brand-teal)' }}
          >
            <span className="font-semibold">{activePrompt.sample}</span>
            <button
              type="button"
              onClick={() => speakText(activePrompt.sample, { lang: ttsLang, rate: ttsRate })}
              className="shrink-0 w-7 h-7 rounded-md flex items-center justify-center cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface)' }}
            >
              <Volume2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Composer Form */}
      <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col justify-between gap-2">
        <div className="space-y-2">
          <div className="relative">
            <textarea
              id="input-my-sentence"
              rows={2}
              value={sentence}
              onChange={(e) => setSentence(e.target.value)}
              placeholder="예: The revised B/L from Mulder is ready for DSF customs clearance."
              className="w-full p-3 pr-20 rounded-xl text-sm font-medium border outline-none focus:border-blue-600 resize-none"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            />
            <div className="absolute right-2 top-2 flex items-center gap-1">
              {sentence.trim() && (
                <button
                  type="button"
                  onClick={() => speakText(sentence.trim(), { lang: ttsLang, rate: ttsRate })}
                  title="내가 쓴 문장 발음 듣기"
                  className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
                  style={{ backgroundColor: 'var(--brand-teal-soft)', color: 'var(--brand-teal)' }}
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              )}
              {isSttSupported() && (
                <button
                  type="button"
                  onClick={handleToggleDictate}
                  title="음성으로 받아쓰기"
                  className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
                  style={{
                    backgroundColor: dictating ? 'var(--brand-crimson)' : 'var(--bg-subtle)',
                    color: dictating ? '#fff' : 'var(--text-secondary)',
                  }}
                >
                  {dictating ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
              )}
            </div>
          </div>

          <input
            type="text"
            value={koreanNote}
            onChange={(e) => setKoreanNote(e.target.value)}
            placeholder="상황 메모 (선택 · 예: DSF 통관 안내 이메일용)"
            className="w-full px-3 py-2 rounded-xl text-xs border outline-none focus:border-blue-600"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          />
        </div>

        {/* Recent Saved Sentences for this Unit */}
        {unitSentences.length > 0 && (
          <div className="scroll-pane max-h-24 space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              저장된 Unit {unit.unitNumber} 내 문장 ({unitSentences.length})
            </div>
            {unitSentences.map((s) => (
              <div
                key={s.id}
                className="px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-2 text-xs"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-hairline)' }}
              >
                <span className="truncate font-medium">{s.sentence}</span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => speakText(s.sentence, { lang: ttsLang, rate: ttsRate })}
                    className="p-1 cursor-pointer"
                    style={{ color: 'var(--brand-teal)' }}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSentence(s.id)}
                    className="p-1 text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2">
          {onSkip && (
            <button
              type="button"
              id="btn-skip-my-sentence"
              onClick={onSkip}
              className="h-11 px-4 rounded-xl text-xs font-bold border cursor-pointer shrink-0"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
            >
              건너뛰기 →
            </button>
          )}
          <button
            type="submit"
            id="btn-save-my-sentence"
            disabled={!sentence.trim()}
            className="flex-1 h-11 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-40 transition-transform active:scale-[0.99]"
            style={{ backgroundColor: justSaved ? 'var(--brand-teal)' : 'var(--brand-navy)' }}
          >
            <BookmarkCheck className="w-4 h-4" />
            <span>{justSaved ? '저장 완료!' : submitLabel}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
