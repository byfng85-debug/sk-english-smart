import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  FileText,
  Hand,
  Highlighter,
  RotateCcw,
  StickyNote,
  Trash2,
  Volume2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { speakText } from '../../lib/speech';
import type { HighlightColor, ScanAnnotation, UnitModule } from '../../types/schema';

interface ScanViewerProps {
  unit: UnitModule;
  annotations: ScanAnnotation[];
  onAddAnnotation: (ann: Omit<ScanAnnotation, 'id' | 'createdAt'>) => void;
  onUpdateAnnotation: (id: string, patch: Partial<Pick<ScanAnnotation, 'note' | 'expression' | 'color'>>) => void;
  onDeleteAnnotation: (id: string) => void;
  ttsLang: 'en-US' | 'en-GB';
}

const HIGHLIGHT_STYLES: Record<HighlightColor, { bg: string; border: string; label: string; dot: string }> = {
  amber: {
    bg: 'rgba(250, 204, 21, 0.34)',
    border: 'rgba(202, 138, 4, 0.8)',
    label: '핵심',
    dot: '#F59E0B',
  },
  teal: {
    bg: 'rgba(45, 212, 191, 0.30)',
    border: 'rgba(15, 118, 110, 0.8)',
    label: '암기',
    dot: '#14B8A6',
  },
  rose: {
    bg: 'rgba(251, 113, 133, 0.32)',
    border: 'rgba(225, 29, 72, 0.8)',
    label: '취약',
    dot: '#F43F5E',
  },
};

export function ScanViewer({
  unit,
  annotations,
  onAddAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
  ttsLang,
}: ScanViewerProps) {
  const [pageSide, setPageSide] = useState<'explanation' | 'exercises'>('explanation');
  const [tool, setTool] = useState<'pan' | 'highlight'>('pan');
  const [color, setColor] = useState<HighlightColor>('amber');
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  // Dragging pan or drawing highlight
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const imageBoxRef = useRef<HTMLDivElement | null>(null);
  const panStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);

  const [draftBox, setDraftBox] = useState<{ startX: number; startY: number; curX: number; curY: number } | null>(
    null,
  );
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [exprInput, setExprInput] = useState('');

  const pageAnnotations = useMemo(
    () => annotations.filter((a) => a.unitId === unit.id && a.pageSide === pageSide),
    [annotations, unit.id, pageSide],
  );

  const selectedAnn = useMemo(
    () => pageAnnotations.find((a) => a.id === selectedAnnId) ?? null,
    [pageAnnotations, selectedAnnId],
  );

  const rawImgSrc = pageSide === 'explanation' ? unit.scans.explanation : unit.scans.exercises;
  const imgSrc = /^https?:\/\//.test(rawImgSrc)
    ? rawImgSrc
    : `${import.meta.env.BASE_URL}${rawImgSrc.replace(/^\/+/, '')}`;
  const imgError = failedSrc === imgSrc;
  const effectiveImgSrc = retryCount > 0 ? `${imgSrc}?r=${retryCount}` : imgSrc;

  useEffect(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
    setSelectedAnnId(null);
    setFailedSrc(null);
    setRetryCount(0);
  }, [unit.id, pageSide, imgSrc]);

  useEffect(() => {
    if (selectedAnn) {
      setNoteInput(selectedAnn.note);
      setExprInput(selectedAnn.expression ?? '');
    }
  }, [selectedAnn]);

  const clampScale = (s: number) => Math.max(1, Math.min(3.5, Number(s.toFixed(2))));

  const resetView = () => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  };

  const getNormalizedCoords = (clientX: number, clientY: number) => {
    const el = imageBoxRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.2 : -0.2;
    setScale((prev) => {
      const next = clampScale(prev + delta);
      if (next === 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement).closest('[data-annotation-box="true"]')) return;

    if (tool === 'highlight') {
      const pt = getNormalizedCoords(e.clientX, e.clientY);
      if (!pt) return;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setDraftBox({ startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y });
      return;
    }

    // Pan mode
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: offset.x,
      oy: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (tool === 'highlight' && draftBox) {
      const pt = getNormalizedCoords(e.clientX, e.clientY);
      if (!pt) return;
      setDraftBox((prev) => (prev ? { ...prev, curX: pt.x, curY: pt.y } : null));
      return;
    }

    if (panStartRef.current && scale > 1) {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      setOffset({
        x: panStartRef.current.ox + dx,
        y: panStartRef.current.oy + dy,
      });
    }
  };

  const handlePointerUp = () => {
    if (tool === 'highlight' && draftBox) {
      const x = Math.min(draftBox.startX, draftBox.curX);
      const y = Math.min(draftBox.startY, draftBox.curY);
      const w = Math.abs(draftBox.curX - draftBox.startX);
      const h = Math.abs(draftBox.curY - draftBox.startY);
      setDraftBox(null);

      if (w >= 0.025 && h >= 0.012) {
        onAddAnnotation({
          unitId: unit.id,
          pageSide,
          x,
          y,
          w,
          h,
          color,
          note: '',
          expression: '',
        });
      }
    }
    panStartRef.current = null;
  };

  // Pinch-to-zoom touch handlers for Fold 7
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartRef.current = { dist: Math.hypot(dx, dy), scale };
      panStartRef.current = null;
      setDraftBox(null);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStartRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / Math.max(10, pinchStartRef.current.dist);
      const next = clampScale(pinchStartRef.current.scale * ratio);
      setScale(next);
      if (next === 1) setOffset({ x: 0, y: 0 });
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length < 2) {
      pinchStartRef.current = null;
    }
  };

  return (
    <div className="h-full flex flex-col min-h-0 surface-card rounded-2xl overflow-hidden">
      {/* Compact Toolbar */}
      <div
        className="shrink-0 px-2.5 py-2 border-b flex flex-wrap items-center justify-between gap-1.5"
        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
      >
        {/* Odd / Even page switch */}
        <div
          className="flex items-center p-0.5 rounded-lg text-[11px] font-semibold"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          <button
            type="button"
            id="scan-page-explanation"
            onClick={() => setPageSide('explanation')}
            className="px-2 py-1 rounded-md flex items-center gap-1 transition-all cursor-pointer"
            style={{
              backgroundColor: pageSide === 'explanation' ? 'var(--bg-surface)' : 'transparent',
              color: pageSide === 'explanation' ? 'var(--brand-navy)' : 'var(--text-secondary)',
            }}
          >
            <BookOpen className="w-3 h-3" />
            <span>설명(좌)</span>
          </button>
          <button
            type="button"
            id="scan-page-exercises"
            onClick={() => setPageSide('exercises')}
            className="px-2 py-1 rounded-md flex items-center gap-1 transition-all cursor-pointer"
            style={{
              backgroundColor: pageSide === 'exercises' ? 'var(--bg-surface)' : 'transparent',
              color: pageSide === 'exercises' ? 'var(--brand-navy)' : 'var(--text-secondary)',
            }}
          >
            <FileText className="w-3 h-3" />
            <span>연습(우)</span>
          </button>
        </div>

        {/* Pan / Highlight tool + colors */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            id="scan-tool-pan"
            onClick={() => setTool('pan')}
            title="확대/이동 모드"
            className="h-7 px-2 rounded-lg text-[11px] font-semibold flex items-center gap-1 border cursor-pointer"
            style={{
              borderColor: tool === 'pan' ? 'var(--brand-navy)' : 'var(--border-hairline)',
              backgroundColor: tool === 'pan' ? 'var(--brand-navy)' : 'transparent',
              color: tool === 'pan' ? '#fff' : 'var(--text-secondary)',
            }}
          >
            <Hand className="w-3 h-3" />
            <span className="hidden sm:inline">이동</span>
          </button>
          <button
            type="button"
            id="scan-tool-highlight"
            onClick={() => setTool('highlight')}
            title="드래그하여 형광펜 하이라이트 및 메모 추가"
            className="h-7 px-2 rounded-lg text-[11px] font-semibold flex items-center gap-1 border cursor-pointer"
            style={{
              borderColor: tool === 'highlight' ? 'var(--brand-amber)' : 'var(--border-hairline)',
              backgroundColor: tool === 'highlight' ? 'var(--brand-amber-soft)' : 'transparent',
              color: tool === 'highlight' ? 'var(--brand-amber)' : 'var(--text-secondary)',
            }}
          >
            <Highlighter className="w-3 h-3" />
            <span>형광펜</span>
          </button>

          {tool === 'highlight' && (
            <div className="flex items-center gap-1 pl-1">
              {(Object.keys(HIGHLIGHT_STYLES) as HighlightColor[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`${HIGHLIGHT_STYLES[c].label} 형광펜`}
                  className="w-4 h-4 rounded-full cursor-pointer transition-transform"
                  style={{
                    backgroundColor: HIGHLIGHT_STYLES[c].dot,
                    transform: color === c ? 'scale(1.2)' : 'scale(0.95)',
                    outline: color === c ? '2px solid var(--text-primary)' : 'none',
                    outlineOffset: '1px',
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Zoom controls */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setScale((s) => { const n = clampScale(s - 0.3); if (n === 1) setOffset({ x: 0, y: 0 }); return n; })}
            aria-label="축소"
            className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-black/5 cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono-num w-9 text-center font-semibold" style={{ color: 'var(--text-secondary)' }}>
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setScale((s) => clampScale(s + 0.3))}
            aria-label="확대"
            className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-black/5 cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          {scale > 1 && (
            <button
              type="button"
              onClick={resetView}
              aria-label="배율 초기화"
              className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-black/5 cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Canvas Viewport */}
      <div
        ref={viewportRef}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="relative flex-1 min-h-0 overflow-hidden flex items-center justify-center select-none touch-none"
        style={{
          backgroundColor: 'var(--bg-subtle)',
          cursor: tool === 'highlight' ? 'crosshair' : scale > 1 ? 'grab' : 'default',
        }}
      >
        {imgError ? (
          <div className="p-5 max-w-xs text-center space-y-2.5">
            <div className="text-sm font-bold">스캔 이미지가 아직 로컬에 없습니다</div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              경로: <code className="font-mono-num">{imgSrc}</code>
            </p>
            <div
              className="text-[11px] font-mono-num p-2.5 rounded-lg text-left"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
            >
              python3 scripts/sync-scans-from-drive.py --units {unit.unitNumber}
            </div>
            <button
              type="button"
              onClick={() => {
                setFailedSrc(null);
                setRetryCount((c) => c + 1);
              }}
              className="h-8 px-3 rounded-lg text-xs font-bold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--brand-navy)' }}
            >
              다시 불러오기
            </button>
          </div>
        ) : (
          <div
            ref={imageBoxRef}
            className="relative max-h-full max-w-full flex items-center justify-center"
            style={{
              transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
              transformOrigin: 'center center',
              transition: panStartRef.current || draftBox ? 'none' : 'transform 120ms ease-out',
            }}
          >
            <img
              key={effectiveImgSrc}
              src={effectiveImgSrc}
              alt={`Unit ${unit.unitNumber} ${pageSide === 'explanation' ? '설명 페이지' : '연습문제 페이지'}`}
              draggable={false}
              loading="eager"
              decoding="async"
              onLoad={() => {
                if (failedSrc === imgSrc) setFailedSrc(null);
              }}
              onError={() => {
                if (retryCount < 1) {
                  setRetryCount((c) => c + 1);
                } else {
                  setFailedSrc(imgSrc);
                }
              }}
              className="max-h-[calc(100dvh-165px)] w-auto object-contain rounded shadow-sm pointer-events-none"
            />

            {/* Saved Highlight Overlays */}
            {pageAnnotations.map((ann) => {
              const st = HIGHLIGHT_STYLES[ann.color] ?? HIGHLIGHT_STYLES.amber;
              const isSelected = ann.id === selectedAnnId;
              return (
                <button
                  key={ann.id}
                  type="button"
                  data-annotation-box="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedAnnId(isSelected ? null : ann.id);
                  }}
                  style={{
                    left: `${ann.x * 100}%`,
                    top: `${ann.y * 100}%`,
                    width: `${ann.w * 100}%`,
                    height: `${ann.h * 100}%`,
                    backgroundColor: st.bg,
                    border: isSelected ? `2px solid ${st.border}` : `1px solid ${st.border}`,
                  }}
                  className="absolute rounded-xs cursor-pointer transition-opacity hover:opacity-95"
                  title={ann.note || ann.expression || '클릭하여 메모 편집'}
                >
                  {(ann.note || ann.expression) && (
                    <span
                      className="absolute -top-2 -right-2 w-4 h-4 rounded-full flex items-center justify-center text-white shadow-xs"
                      style={{ backgroundColor: st.dot }}
                    >
                      <StickyNote className="w-2.5 h-2.5" />
                    </span>
                  )}
                </button>
              );
            })}

            {/* Live Draft Highlight Rectangle */}
            {draftBox && (
              <div
                style={{
                  left: `${Math.min(draftBox.startX, draftBox.curX) * 100}%`,
                  top: `${Math.min(draftBox.startY, draftBox.curY) * 100}%`,
                  width: `${Math.abs(draftBox.curX - draftBox.startX) * 100}%`,
                  height: `${Math.abs(draftBox.curY - draftBox.startY) * 100}%`,
                  backgroundColor: HIGHLIGHT_STYLES[color].bg,
                  border: `1.5px dashed ${HIGHLIGHT_STYLES[color].border}`,
                }}
                className="absolute rounded-xs pointer-events-none"
              />
            )}
          </div>
        )}

        {/* Hint pill when highlight mode active */}
        {tool === 'highlight' && !selectedAnn && (
          <div
            className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-[11px] font-medium shadow-sm pointer-events-none"
            style={{ backgroundColor: 'var(--brand-navy)', color: '#fff' }}
          >
            모르는 표현 위를 드래그해 형광펜 표시 · 탭해서 메모 작성
          </div>
        )}

        {/* Selected Annotation Memo Editor Drawer */}
        {selectedAnn && (
          <div
            className="absolute bottom-2.5 left-2.5 right-2.5 surface-card rounded-xl p-3 shadow-lg z-20 space-y-2"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <StickyNote className="w-3.5 h-3.5 text-amber-600" />
                <span>형광펜 메모</span>
              </div>
              <div className="flex items-center gap-1">
                {exprInput.trim() && (
                  <button
                    type="button"
                    onClick={() => speakText(exprInput.trim(), { lang: ttsLang })}
                    className="h-6 px-2 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    style={{ backgroundColor: 'var(--brand-teal-soft)', color: 'var(--brand-teal)' }}
                  >
                    <Volume2 className="w-3 h-3" />
                    듣기
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onDeleteAnnotation(selectedAnn.id);
                    setSelectedAnnId(null);
                  }}
                  aria-label="하이라이트 삭제"
                  className="w-6 h-6 rounded-md flex items-center justify-center text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedAnnId(null)}
                  aria-label="닫기"
                  className="w-6 h-6 rounded-md flex items-center justify-center cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <input
              type="text"
              value={exprInput}
              onChange={(e) => {
                setExprInput(e.target.value);
                onUpdateAnnotation(selectedAnn.id, { expression: e.target.value });
              }}
              placeholder="영어 표현 (예: be afraid of / on schedule)"
              className="w-full px-2.5 py-1.5 rounded-lg text-xs border outline-none focus:border-blue-600"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
            />
            <input
              type="text"
              value={noteInput}
              onChange={(e) => {
                setNoteInput(e.target.value);
                onUpdateAnnotation(selectedAnn.id, { note: e.target.value });
              }}
              placeholder="한국어 메모 (예: 전치사 of 주의!)"
              className="w-full px-2.5 py-1.5 rounded-lg text-xs border outline-none focus:border-blue-600"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
            />
          </div>
        )}
      </div>

      {/* Bottom status strip */}
      <div
        className="shrink-0 px-3 py-1.5 border-t flex items-center justify-between text-[11px]"
        style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
      >
        <span className="truncate">
          Unit {unit.unitNumber} · {pageSide === 'explanation' ? '설명 원문' : '연습문제'} ({imgSrc.split('/').pop()})
        </span>
        <span className="font-mono-num shrink-0">하이라이트 {pageAnnotations.length}개</span>
      </div>
    </div>
  );
}
