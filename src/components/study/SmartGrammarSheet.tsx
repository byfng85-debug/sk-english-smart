import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  Plus,
  StickyNote,
  Trash2,
  Volume2,
} from 'lucide-react';
import { speakText } from '../../lib/speech';
import type { ScanAnnotation, UnitModule } from '../../types/schema';

interface SmartGrammarSheetProps {
  unit: UnitModule;
  notes: ScanAnnotation[];
  onAddNote: (note: Omit<ScanAnnotation, 'id' | 'createdAt'>) => void;
  onDeleteNote: (id: string) => void;
  ttsLang: 'en-US' | 'en-GB';
  ttsRate: number;
}

export function SmartGrammarSheet({
  unit,
  notes,
  onAddNote,
  onDeleteNote,
  ttsLang,
  ttsRate,
}: SmartGrammarSheetProps) {
  const [tab, setTab] = useState<'rules' | 'notes'>('rules');
  const [expr, setExpr] = useState('');
  const [memo, setMemo] = useState('');

  const unitNotes = useMemo(
    () => notes.filter((n) => n.unitId === unit.id).sort((a, b) => b.createdAt - a.createdAt),
    [notes, unit.id],
  );

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expr.trim() && !memo.trim()) return;
    onAddNote({
      unitId: unit.id,
      pageSide: 'explanation',
      x: 0,
      y: 0,
      w: 0,
      h: 0,
      color: 'amber',
      expression: expr.trim(),
      note: memo.trim(),
    });
    setExpr('');
    setMemo('');
  };

  return (
    <div className="h-full flex flex-col min-h-0 surface-card rounded-2xl overflow-hidden">
      {/* Header Toolbar */}
      <div
        className="shrink-0 px-3 py-2 border-b flex items-center justify-between gap-2"
        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
      >
        <div
          className="flex items-center p-0.5 rounded-lg text-[11px] font-bold"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          <button
            type="button"
            id="sheet-tab-rules"
            onClick={() => setTab('rules')}
            className="px-2.5 py-1 rounded-md flex items-center gap-1 transition-all cursor-pointer"
            style={{
              backgroundColor: tab === 'rules' ? 'var(--bg-surface)' : 'transparent',
              color: tab === 'rules' ? 'var(--brand-navy)' : 'var(--text-secondary)',
            }}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>핵심 문법 요약</span>
          </button>
          <button
            type="button"
            id="sheet-tab-notes"
            onClick={() => setTab('notes')}
            className="px-2.5 py-1 rounded-md flex items-center gap-1 transition-all cursor-pointer"
            style={{
              backgroundColor: tab === 'notes' ? 'var(--bg-surface)' : 'transparent',
              color: tab === 'notes' ? 'var(--brand-navy)' : 'var(--text-secondary)',
            }}
          >
            <StickyNote className="w-3.5 h-3.5" />
            <span>표현 노트 ({unitNotes.length})</span>
          </button>
        </div>

        <span className="text-[11px] font-mono-num font-bold" style={{ color: 'var(--text-muted)' }}>
          Unit {unit.unitNumber}
        </span>
      </div>

      {/* Scrollable Clean Typography Body */}
      <div className="flex-1 min-h-0 scroll-pane p-3 space-y-2.5">
        {tab === 'rules' ? (
          <>
            {/* Unit One-Line Summary */}
            <div
              className="p-3 rounded-xl border space-y-1"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
            >
              <div className="text-xs font-extrabold" style={{ color: 'var(--brand-navy)' }}>
                Unit {unit.unitNumber}. {unit.title}
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {unit.grammarSummary}
              </p>
            </div>

            {/* A / B / C Core Grammar Rules */}
            {(unit.sections ?? []).map((sec) => (
              <div
                key={sec.code}
                className="p-3 rounded-xl border space-y-2"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className="text-[10px] font-mono-num font-extrabold px-2 py-0.5 rounded-md text-white"
                    style={{ backgroundColor: 'var(--brand-navy)' }}
                  >
                    {sec.code}
                  </span>
                  <span className="text-xs font-extrabold">{sec.titleKo}</span>
                </div>

                <div
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-mono-num font-bold"
                  style={{ backgroundColor: 'var(--brand-amber-soft)', color: 'var(--brand-amber)' }}
                >
                  {sec.formula}
                </div>

                <div className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  <span className="font-bold mr-1">패턴:</span>
                  <span className="font-mono-num">{sec.patternEn}</span>
                </div>

                <div
                  className="p-2 rounded-lg flex items-center justify-between gap-2"
                  style={{ backgroundColor: 'var(--bg-canvas)' }}
                >
                  <div className="min-w-0">
                    <div
                      className="text-[10px] font-bold flex items-center gap-1"
                      style={{ color: 'var(--brand-teal)' }}
                    >
                      <Briefcase className="w-3 h-3" />
                      <span>실무 예문</span>
                    </div>
                    <div className="text-xs font-bold leading-snug mt-0.5">
                      {sec.businessBridgeEn}
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {sec.businessBridgeKo}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakText(sec.businessBridgeEn, { lang: ttsLang, rate: ttsRate })}
                    aria-label="실무 예문 듣기"
                    className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
                    style={{ backgroundColor: 'var(--brand-teal-soft)', color: 'var(--brand-teal)' }}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}

            {/* Quick Trap Comparison Reference */}
            {unit.traps.length > 0 && (
              <div
                className="p-3 rounded-xl border space-y-2"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
              >
                <div
                  className="text-[11px] font-extrabold flex items-center gap-1"
                  style={{ color: 'var(--brand-crimson)' }}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>자주 틀리는 포인트 한눈에 보기</span>
                </div>
                <div className="space-y-1.5">
                  {unit.traps.map((t) => (
                    <div
                      key={t.id}
                      className="p-2 rounded-lg text-[11px] space-y-0.5 border"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    >
                      <div className="line-through opacity-65">{t.wrong}</div>
                      <div className="font-bold flex items-center justify-between gap-2" style={{ color: 'var(--brand-teal)' }}>
                        <span>{t.correct}</span>
                        <button
                          type="button"
                          onClick={() => speakText(t.correct, { lang: ttsLang, rate: ttsRate })}
                          className="shrink-0 p-1 cursor-pointer"
                          aria-label="정답 듣기"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          /* Expression Quick Note Pinboard */
          <div className="space-y-3">
            <form onSubmit={handleSaveNote} className="space-y-2">
              <div className="text-xs font-bold">Unit {unit.unitNumber} 내 표현 메모 추가</div>
              <input
                type="text"
                value={expr}
                onChange={(e) => setExpr(e.target.value)}
                placeholder="영어 표현 (예: be free from cross-contamination)"
                className="w-full px-3 py-2 rounded-xl text-xs border outline-none focus:border-blue-600"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
              />
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                  placeholder="한국어 뜻 · 실무 팁"
                  className="flex-1 px-3 py-2 rounded-xl text-xs border outline-none focus:border-blue-600"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
                />
                <button
                  type="submit"
                  disabled={!expr.trim() && !memo.trim()}
                  className="h-9 px-3 rounded-xl text-xs font-bold text-white flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  style={{ backgroundColor: 'var(--brand-navy)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>저장</span>
                </button>
              </div>
            </form>

            {unitNotes.length === 0 ? (
              <div
                className="p-4 rounded-xl border border-dashed text-center text-xs"
                style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
              >
                아직 저장된 표현 메모가 없습니다.
                <br />
                학습 중 헷갈리는 숙어나 실무 표현을 바로 적어 두세요.
              </div>
            ) : (
              <div className="space-y-1.5">
                {unitNotes.map((n) => (
                  <div
                    key={n.id}
                    className="p-2.5 rounded-xl border flex items-start justify-between gap-2"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
                  >
                    <div className="min-w-0 space-y-0.5">
                      {n.expression && <div className="text-xs font-bold">{n.expression}</div>}
                      {n.note && (
                        <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                          {n.note}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {n.expression && (
                        <button
                          type="button"
                          onClick={() => speakText(n.expression!, { lang: ttsLang, rate: ttsRate })}
                          className="p-1.5 rounded-lg cursor-pointer"
                          style={{ backgroundColor: 'var(--brand-teal-soft)', color: 'var(--brand-teal)' }}
                          aria-label="표현 발음 듣기"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteNote(n.id)}
                        className="p-1.5 text-rose-500 cursor-pointer"
                        aria-label="메모 삭제"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
