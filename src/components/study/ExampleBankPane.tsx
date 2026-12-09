import { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Play, Square, Volume2 } from 'lucide-react';
import { speakText, stopSpeaking } from '../../lib/speech';
import type { DomainType, UnitModule } from '../../types/schema';

interface ExampleBankPaneProps {
  unit: UnitModule;
  ttsLang: 'en-US' | 'en-GB';
  ttsRate: number;
}

interface ExampleRow {
  id: string;
  en: string;
  ko: string;
  domain: DomainType;
  badge?: string;
}

export function ExampleBankPane({ unit, ttsLang, ttsRate }: ExampleBankPaneProps) {
  const [filter, setFilter] = useState<'all' | 'b2b' | 'daily'>('all');
  const [blindEn, setBlindEn] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [autoPlaying, setAutoPlaying] = useState(false);

  const autoPlayRef = useRef(false);

  // Build a rich, deduplicated list of ALL practical example sentences in this unit
  const allExamples = useMemo<ExampleRow[]>(() => {
    const seen = new Set<string>();
    const list: ExampleRow[] = [];

    const pushUnique = (row: ExampleRow) => {
      const key = row.en.trim().toLowerCase().replace(/[.?!]+$/, '');
      if (!key || seen.has(key)) return;
      seen.add(key);
      list.push(row);
    };

    // 1. Core speak drills (highest utility for instant speaking)
    for (const d of unit.speakDrills) {
      pushUnique({
        id: d.id,
        en: d.target,
        ko: d.korean,
        domain: d.domain,
        badge: d.sectionRef?.split('·')[0]?.trim() || d.tag,
      });
    }

    // 2. Chunk base sentences + live mutations (shows full sentence variations!)
    for (const c of unit.chunks) {
      pushUnique({
        id: c.id,
        en: c.answer,
        ko: c.korean,
        domain: c.domain,
        badge: c.sectionRef?.split('·')[0]?.trim() || c.tag,
      });
      c.mutations.forEach((m, idx) => {
        pushUnique({
          id: `${c.id}-m${idx}`,
          en: m.answer,
          ko: m.promptKo,
          domain: c.domain,
          badge: m.label,
        });
      });
    }

    // 3. Corrected trap sentences
    for (const t of unit.traps) {
      pushUnique({
        id: t.id,
        en: t.correct,
        ko: t.korean,
        domain: t.domain,
        badge: t.sectionRef?.split('·')[0]?.trim() || t.tag,
      });
    }

    // 4. Output prompt sample sentences
    for (const o of unit.outputPrompts) {
      if (o.sample) {
        pushUnique({
          id: o.id,
          en: o.sample,
          ko: o.situationKo,
          domain: o.domain,
          badge: '실전 응용',
        });
      }
    }

    return list;
  }, [unit]);

  const filtered = useMemo(
    () => (filter === 'all' ? allExamples : allExamples.filter((e) => e.domain === filter)),
    [allExamples, filter],
  );

  // Stop playback when unit changes or unmounts
  useEffect(() => {
    autoPlayRef.current = false;
    setAutoPlaying(false);
    setPlayingId(null);
    setRevealedIds({});
    stopSpeaking();
    return () => {
      autoPlayRef.current = false;
      stopSpeaking();
    };
  }, [unit.id]);

  const handlePlayOne = (row: ExampleRow) => {
    autoPlayRef.current = false;
    setAutoPlaying(false);
    setPlayingId(row.id);
    speakText(row.en, {
      lang: ttsLang,
      rate: ttsRate,
      onEnd: () => {
        setPlayingId((cur) => (cur === row.id ? null : cur));
      },
    });
  };

  const handleToggleAutoPlay = () => {
    if (autoPlaying) {
      autoPlayRef.current = false;
      setAutoPlaying(false);
      setPlayingId(null);
      stopSpeaking();
      return;
    }
    if (filtered.length === 0) return;

    autoPlayRef.current = true;
    setAutoPlaying(true);

    const playAt = (index: number) => {
      if (!autoPlayRef.current || index >= filtered.length) {
        autoPlayRef.current = false;
        setAutoPlaying(false);
        setPlayingId(null);
        return;
      }
      const row = filtered[index];
      setPlayingId(row.id);
      speakText(row.en, {
        lang: ttsLang,
        rate: ttsRate,
        onEnd: () => {
          if (!autoPlayRef.current) return;
          window.setTimeout(() => playAt(index + 1), 450);
        },
      });
    };

    playAt(0);
  };

  return (
    <div className="h-full flex flex-col min-h-0 surface-card rounded-2xl overflow-hidden">
      {/* Header Toolbar */}
      <div
        className="shrink-0 px-3 py-2 border-b flex flex-wrap items-center justify-between gap-1.5"
        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
      >
        <div className="flex items-center gap-1 p-0.5 rounded-lg text-[11px] font-bold" style={{ backgroundColor: 'var(--bg-subtle)' }}>
          {(
            [
              { id: 'all', label: `전체 ${allExamples.length}` },
              { id: 'b2b', label: 'B2B' },
              { id: 'daily', label: '일상' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              id={`examples-filter-${f.id}`}
              onClick={() => setFilter(f.id)}
              className="px-2 py-1 rounded-md transition-all cursor-pointer"
              style={{
                backgroundColor: filter === f.id ? 'var(--bg-surface)' : 'transparent',
                color: filter === f.id ? 'var(--brand-navy)' : 'var(--text-secondary)',
              }}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            id="btn-examples-blind"
            onClick={() => {
              setBlindEn((v) => !v);
              setRevealedIds({});
            }}
            title={blindEn ? '영어 문장 모두 표시' : '영어 가리고 한국어만 보고 떠올리기'}
            className="h-7 px-2 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer"
            style={{
              borderColor: blindEn ? 'var(--brand-amber)' : 'var(--border-hairline)',
              backgroundColor: blindEn ? 'var(--brand-amber-soft)' : 'transparent',
              color: blindEn ? 'var(--brand-amber)' : 'var(--text-secondary)',
            }}
          >
            {blindEn ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            <span>{blindEn ? '가림 중' : '영어 가리기'}</span>
          </button>

          <button
            type="button"
            id="btn-examples-autoplay"
            onClick={handleToggleAutoPlay}
            className="h-7 px-2.5 rounded-lg text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer"
            style={{ backgroundColor: autoPlaying ? 'var(--brand-crimson)' : 'var(--brand-teal)' }}
          >
            {autoPlaying ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3 fill-current" />}
            <span>{autoPlaying ? '정지' : '연속 듣기'}</span>
          </button>
        </div>
      </div>

      {/* Scrollable Clean Sentence List */}
      <div className="flex-1 min-h-0 scroll-pane p-2.5 space-y-1.5">
        {filtered.map((row, idx) => {
          const isPlaying = playingId === row.id;
          const isHidden = blindEn && !revealedIds[row.id];

          return (
            <div
              key={row.id}
              onClick={() => {
                if (isHidden) {
                  setRevealedIds((prev) => ({ ...prev, [row.id]: true }));
                }
                handlePlayOne(row);
              }}
              className="p-2.5 rounded-xl border flex items-start justify-between gap-2 transition-colors cursor-pointer"
              style={{
                backgroundColor: isPlaying ? 'var(--brand-teal-soft)' : 'var(--bg-canvas)',
                borderColor: isPlaying ? 'var(--brand-teal)' : 'var(--border-hairline)',
              }}
            >
              <div className="min-w-0 space-y-0.5 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-mono-num font-bold" style={{ color: 'var(--text-muted)' }}>
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span
                    className="text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded"
                    style={{
                      backgroundColor: row.domain === 'b2b' ? 'var(--brand-navy)' : 'var(--brand-teal)',
                      color: '#fff',
                    }}
                  >
                    {row.domain === 'b2b' ? 'B2B' : '일상'}
                  </span>
                  {row.badge && (
                    <span className="text-[10px] font-semibold truncate" style={{ color: 'var(--text-muted)' }}>
                      {row.badge}
                    </span>
                  )}
                </div>

                {isHidden ? (
                  <div
                    className="text-xs font-semibold italic py-0.5"
                    style={{ color: 'var(--brand-amber)' }}
                  >
                    탭해서 영어 정답 확인 & 듣기
                  </div>
                ) : (
                  <div className="text-xs sm:text-[13px] font-bold leading-snug">{row.en}</div>
                )}

                <div className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                  {row.ko}
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isHidden) {
                    setRevealedIds((prev) => ({ ...prev, [row.id]: true }));
                  }
                  handlePlayOne(row);
                }}
                aria-label="예문 발음 듣기"
                className="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer mt-0.5"
                style={{
                  backgroundColor: isPlaying ? 'var(--brand-teal)' : 'var(--bg-surface)',
                  color: isPlaying ? '#fff' : 'var(--brand-teal)',
                }}
              >
                <Volume2 className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
