import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  ExternalLink,
  Headphones,
  Mic,
  Pause,
  Play,
  Repeat,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { VoiceRecorder, type RecordingResult } from '../../lib/recorder';
import { speakText } from '../../lib/speech';
import type { SavedShadowLoop, UnitModule } from '../../types/schema';

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface ShadowingStudioProps {
  units: UnitModule[];
  selectedUnitId: string;
  onSelectUnitId: (id: string) => void;
  savedLoops: SavedShadowLoop[];
  onSaveLoop: (loop: Omit<SavedShadowLoop, 'id' | 'createdAt'>) => void;
  onDeleteLoop: (id: string) => void;
  ttsLang: 'en-US' | 'en-GB';
  isUnfolded: boolean;
  embedded?: boolean;
}

const SPEEDS = [0.75, 1.0, 1.25] as const;

let ytApiLoadingPromise: Promise<void> | null = null;
function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiLoadingPromise) return ytApiLoadingPromise;

  ytApiLoadingPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    document.head.appendChild(tag);
  });
  return ytApiLoadingPromise;
}

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function ShadowingStudio({
  units,
  selectedUnitId,
  onSelectUnitId,
  savedLoops,
  onSaveLoop,
  onDeleteLoop,
  ttsLang,
  isUnfolded,
  embedded = false,
}: ShadowingStudioProps) {
  const unit = useMemo(
    () => units.find((u) => u.id === selectedUnitId) ?? units[0],
    [units, selectedUnitId],
  );

  const playerContainerId = useMemo(
    () => `yt-shadow-player-${embedded ? 'emb' : 'full'}`,
    [embedded],
  );
  const playerRef = useRef<any>(null);
  const [ytReady, setYtReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(unit?.youtube.startSec ?? 0);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1.0);
  const [loopA, setLoopA] = useState(unit?.youtube.startSec ?? 0);
  const [loopB, setLoopB] = useState(unit?.youtube.endSec ?? 30);
  const [loopEnabled, setLoopEnabled] = useState(true);
  const [activeScript, setActiveScript] = useState(unit?.youtube.clips[0]?.script ?? '');

  // MediaRecorder state for voice comparison
  const recorderRef = useRef<VoiceRecorder | null>(null);
  const [recording, setRecording] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [myTake, setMyTake] = useState<RecordingResult | null>(null);
  const [recError, setRecError] = useState<string | null>(null);
  const [comparing, setComparing] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const unitLoops = useMemo(
    () => savedLoops.filter((l) => l.unitId === unit?.id),
    [savedLoops, unit?.id],
  );

  // Update loop defaults when switching unit
  useEffect(() => {
    if (!unit) return;
    const firstClip = unit.youtube.clips[0];
    const start = firstClip?.startSec ?? unit.youtube.startSec;
    const end = firstClip?.endSec ?? unit.youtube.endSec;
    setLoopA(start);
    setLoopB(end);
    setActiveScript(firstClip?.script ?? unit.speakDrills[0]?.target ?? '');
    if (playerRef.current && ytReady) {
      try {
        playerRef.current.seekTo(start, true);
      } catch {
        // ignore
      }
    }
  }, [unit?.id, ytReady]);

  // Initialize YouTube IFrame API
  useEffect(() => {
    if (!unit) return;
    let disposed = false;

    loadYouTubeIframeApi().then(() => {
      if (disposed || !window.YT?.Player) return;
      const el = document.getElementById(playerContainerId);
      if (!el) return;

      playerRef.current = new window.YT.Player(playerContainerId, {
        videoId: unit.youtube.videoId || 'qxKmr8tlFGc',
        playerVars: {
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          start: unit.youtube.startSec,
        },
        events: {
          onReady: (e: any) => {
            if (disposed) return;
            setYtReady(true);
            e.target.setPlaybackRate(speed);
          },
          onStateChange: (e: any) => {
            if (disposed) return;
            setIsPlaying(e.data === window.YT?.PlayerState?.PLAYING);
          },
        },
      });
    });

    return () => {
      disposed = true;
      try {
        playerRef.current?.destroy?.();
      } catch {
        // ignore
      }
      playerRef.current = null;
      setYtReady(false);
    };
  }, [playerContainerId, unit?.youtube.videoId]);

  // Poll YouTube clock for precise A-B loop enforcement
  useEffect(() => {
    const timer = window.setInterval(() => {
      const p = playerRef.current;
      if (!p || typeof p.getCurrentTime !== 'function') return;
      try {
        const t = p.getCurrentTime();
        if (typeof t === 'number' && Number.isFinite(t)) {
          setCurrentTime(t);
          if (loopEnabled && isPlaying && loopB > loopA + 0.5 && t >= loopB) {
            p.seekTo(loopA, true);
          }
        }
      } catch {
        // ignore
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [loopEnabled, isPlaying, loopA, loopB]);

  useEffect(() => {
    return () => {
      recorderRef.current?.cleanup();
      if (myTake?.url) URL.revokeObjectURL(myTake.url);
    };
  }, [myTake?.url]);

  const jumpToClip = useCallback((start: number, end: number, script?: string) => {
    setLoopA(start);
    setLoopB(Math.max(start + 2, end));
    if (script) setActiveScript(script);
    if (playerRef.current && typeof playerRef.current.seekTo === 'function') {
      try {
        playerRef.current.seekTo(start, true);
        playerRef.current.playVideo();
      } catch {
        // ignore
      }
    }
  }, []);

  const handleSpeedChange = (nextSpeed: (typeof SPEEDS)[number]) => {
    setSpeed(nextSpeed);
    try {
      playerRef.current?.setPlaybackRate?.(nextSpeed);
    } catch {
      // ignore
    }
  };

  const handlePlayPause = () => {
    const p = playerRef.current;
    if (!p) return;
    try {
      if (isPlaying) {
        p.pauseVideo();
      } else {
        if (currentTime < loopA || currentTime >= loopB) {
          p.seekTo(loopA, true);
        }
        p.playVideo();
      }
    } catch {
      // ignore
    }
  };

  const handleToggleRecord = async () => {
    setRecError(null);
    if (recording) {
      const result = await recorderRef.current?.stop();
      setRecording(false);
      setMicLevel(0);
      if (result) {
        if (myTake?.url) URL.revokeObjectURL(myTake.url);
        setMyTake(result);
      }
      return;
    }

    if (!VoiceRecorder.isSupported()) {
      setRecError('이 브라우저는 MediaRecorder 음성 녹음을 지원하지 않습니다.');
      return;
    }

    try {
      // Pause YT while recording user voice cleanly
      playerRef.current?.pauseVideo?.();
      const rec = new VoiceRecorder();
      recorderRef.current = rec;
      await rec.start((lvl) => setMicLevel(lvl));
      setRecording(true);
    } catch {
      setRecError('마이크 권한을 허용해 주세요 (HTTPS 또는 localhost 필요).');
      setRecording(false);
    }
  };

  const handlePlayMyTake = () => {
    if (!myTake) return;
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const audio = new Audio(myTake.url);
    audioRef.current = audio;
    audio.play().catch(() => {});
  };

  // Sequential A/B comparison: Native (TTS or YT clip) -> User recorded voice
  const handleCompareNativeAndMe = () => {
    if (!myTake) return;
    setComparing(true);
    const playMine = () => {
      const audio = new Audio(myTake.url);
      audioRef.current = audio;
      audio.onended = () => setComparing(false);
      audio.onerror = () => setComparing(false);
      audio.play().catch(() => setComparing(false));
    };

    if (activeScript.trim()) {
      speakText(activeScript, {
        lang: ttsLang,
        rate: speed,
        onEnd: () => {
          window.setTimeout(playMine, 350);
        },
      });
    } else if (playerRef.current && ytReady) {
      const clipDurationMs = Math.min(12000, Math.max(2000, (loopB - loopA) * 1000));
      try {
        playerRef.current.seekTo(loopA, true);
        playerRef.current.playVideo();
        window.setTimeout(() => {
          playerRef.current?.pauseVideo?.();
          playMine();
        }, clipDurationMs);
      } catch {
        playMine();
      }
    } else {
      playMine();
    }
  };

  if (!unit) return null;

  const videoUrl = `https://www.youtube.com/watch?v=${unit.youtube.videoId}&t=${Math.floor(loopA)}s`;

  return (
    <div
      className={`h-full min-h-0 flex ${
        !embedded && isUnfolded ? 'flex-row gap-3' : 'flex-col gap-2.5'
      } ${embedded ? '' : 'p-2.5 sm:p-3'}`}
    >
      {/* Left / Top: Video Player + A-B Precision Loop Bar */}
      <div
        className={`${
          !embedded && isUnfolded ? 'w-[54%] h-full' : 'w-full'
        } flex flex-col gap-2 min-h-0`}
      >
        {!embedded && (
          <div className="shrink-0 flex items-center gap-1.5">
            <button
              type="button"
              disabled={units.findIndex((u) => u.id === unit.id) <= 0}
              onClick={() => {
                const idx = units.findIndex((u) => u.id === unit.id);
                if (idx > 0) onSelectUnitId(units[idx - 1].id);
              }}
              className="h-8 px-2.5 rounded-xl text-xs font-bold border cursor-pointer disabled:opacity-35"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            >
              ‹ 이전
            </button>
            <select
              id="shadowing-unit-select"
              value={unit.id}
              onChange={(e) => onSelectUnitId(e.target.value)}
              aria-label="쉐도잉 유닛 선택"
              className="flex-1 h-8 px-2.5 rounded-xl text-xs font-bold border outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  Unit {String(u.unitNumber).padStart(2, '0')} · {u.title} ({u.section})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={units.findIndex((u) => u.id === unit.id) >= units.length - 1}
              onClick={() => {
                const idx = units.findIndex((u) => u.id === unit.id);
                if (idx >= 0 && idx < units.length - 1) onSelectUnitId(units[idx + 1].id);
              }}
              className="h-8 px-2.5 rounded-xl text-xs font-bold border cursor-pointer disabled:opacity-35"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            >
              다음 ›
            </button>
          </div>
        )}

        {/* Responsive 16:9 YouTube IFrame Box */}
        <div className="surface-card rounded-2xl overflow-hidden shrink-0">
          <div className="relative w-full aspect-video bg-slate-950">
            <div id={playerContainerId} className="w-full h-full" />
            {!ytReady && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300 text-xs gap-1.5 pointer-events-none">
                <Headphones className="w-5 h-5 opacity-75" />
                <span>YouTube IFrame 플레이어 준비 중...</span>
              </div>
            )}
          </div>

          {/* A-B Loop Control Bar */}
          <div className="p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  id="btn-yt-playpause"
                  onClick={handlePlayPause}
                  className="h-8 px-3 rounded-lg text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
                  style={{ backgroundColor: 'var(--brand-navy)' }}
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? '일시정지' : '구간 재생'}</span>
                </button>

                <button
                  type="button"
                  id="btn-yt-loop-toggle"
                  onClick={() => setLoopEnabled((v) => !v)}
                  className="h-8 px-2.5 rounded-lg text-xs font-bold border flex items-center gap-1 cursor-pointer"
                  style={{
                    backgroundColor: loopEnabled ? 'var(--brand-teal-soft)' : 'transparent',
                    borderColor: loopEnabled ? 'var(--brand-teal)' : 'var(--border-hairline)',
                    color: loopEnabled ? 'var(--brand-teal)' : 'var(--text-secondary)',
                  }}
                >
                  <Repeat className="w-3.5 h-3.5" />
                  <span>A-B 반복</span>
                </button>
              </div>

              {/* Speed pills */}
              <div className="flex items-center gap-1 p-0.5 rounded-lg" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                {SPEEDS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => handleSpeedChange(sp)}
                    className="px-2 py-1 rounded-md text-[11px] font-mono-num font-bold cursor-pointer"
                    style={{
                      backgroundColor: speed === sp ? 'var(--bg-surface)' : 'transparent',
                      color: speed === sp ? 'var(--brand-navy)' : 'var(--text-secondary)',
                    }}
                  >
                    {sp}x
                  </button>
                ))}
              </div>
            </div>

            {/* Precision A / B Capture & Nudge Controls */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setLoopA(Math.max(0, Math.floor(currentTime)))}
                  className="px-2 py-1 rounded-md font-mono-num font-bold border cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                >
                  A 설정 ({formatSec(loopA)})
                </button>
                <button
                  type="button"
                  onClick={() => setLoopA((a) => Math.max(0, a - 1))}
                  className="px-1.5 py-1 rounded-md font-mono-num cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  -1s
                </button>
                <button
                  type="button"
                  onClick={() => setLoopA((a) => Math.min(loopB - 1, a + 1))}
                  className="px-1.5 py-1 rounded-md font-mono-num cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  +1s
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setLoopB(Math.max(loopA + 2, Math.ceil(currentTime)))}
                  className="px-2 py-1 rounded-md font-mono-num font-bold border cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                >
                  B 설정 ({formatSec(loopB)})
                </button>
                <button
                  type="button"
                  onClick={() => setLoopB((b) => Math.max(loopA + 2, b - 1))}
                  className="px-1.5 py-1 rounded-md font-mono-num cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  -1s
                </button>
                <button
                  type="button"
                  onClick={() => setLoopB((b) => b + 1)}
                  className="px-1.5 py-1 rounded-md font-mono-num cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  +1s
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    onSaveLoop({
                      unitId: unit.id,
                      label: `U${unit.unitNumber} 구간 ${formatSec(loopA)}~${formatSec(loopB)}`,
                      startSec: loopA,
                      endSec: loopB,
                    })
                  }
                  title="현재 A-B 구간 북마크 저장"
                  className="px-2 py-1 rounded-md font-semibold flex items-center gap-1 cursor-pointer"
                  style={{ backgroundColor: 'var(--brand-amber-soft)', color: 'var(--brand-amber)' }}
                >
                  <BookmarkPlus className="w-3 h-3" />
                  <span>구간 저장</span>
                </button>
                <a
                  href={videoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="p-1 rounded-md"
                  style={{ color: 'var(--text-muted)' }}
                  title="YouTube에서 열기"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right / Bottom: Voice Compare Recorder + Unit Preset Clips */}
      <div
        className={`${
          !embedded && isUnfolded ? 'w-[46%] h-full' : 'flex-1'
        } min-h-0 flex flex-col gap-2.5`}
      >
        {/* Voice Shadowing Recorder & A/B Compare Box */}
        <div className="surface-card rounded-2xl p-3 space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold flex items-center gap-1.5">
              <Mic className="w-3.5 h-3.5" style={{ color: 'var(--brand-teal)' }} />
              <span>내 목소리 녹음 & 원어민 바로 비교</span>
            </div>
            <span className="text-[10px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
              MediaRecorder · 0원
            </span>
          </div>

          {activeScript && (
            <div
              className="p-2.5 rounded-xl text-xs font-semibold leading-relaxed flex items-start justify-between gap-2"
              style={{ backgroundColor: 'var(--bg-canvas)' }}
            >
              <span>"{activeScript}"</span>
              <button
                type="button"
                onClick={() => speakText(activeScript, { lang: ttsLang, rate: speed })}
                className="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                style={{ backgroundColor: 'var(--brand-teal-soft)', color: 'var(--brand-teal)' }}
                title="문장 원어민 발음 듣기"
              >
                <Volume2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Live Mic Meter + Record / Playback / Compare Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              id="btn-shadow-record"
              onClick={handleToggleRecord}
              className="h-9 px-3 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95"
              style={{ backgroundColor: recording ? 'var(--brand-crimson)' : 'var(--brand-navy)' }}
            >
              {recording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>{recording ? '녹음 정지' : '따라 말하기 녹음'}</span>
            </button>

            {myTake && (
              <>
                <button
                  type="button"
                  onClick={handlePlayMyTake}
                  className="h-9 px-3 rounded-xl text-xs font-bold border flex items-center gap-1 cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>내 녹음 ({myTake.durationSec}s)</span>
                </button>
                <button
                  type="button"
                  id="btn-shadow-compare"
                  disabled={comparing}
                  onClick={handleCompareNativeAndMe}
                  className="h-9 px-3 rounded-xl text-xs font-bold text-white flex items-center gap-1 cursor-pointer disabled:opacity-60"
                  style={{ backgroundColor: 'var(--brand-teal)' }}
                >
                  <Headphones className="w-3.5 h-3.5" />
                  <span>{comparing ? '비교 재생 중...' : '원어민 → 내 목소리'}</span>
                </button>
              </>
            )}
          </div>

          {recording && (
            <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <div
                className="h-full rounded-full transition-all duration-75"
                style={{ width: `${Math.max(8, micLevel)}%`, backgroundColor: 'var(--brand-crimson)' }}
              />
            </div>
          )}

          {recError && (
            <div className="text-[11px] font-medium" style={{ color: 'var(--brand-crimson)' }}>
              {recError}
            </div>
          )}
        </div>

        {/* Preset Unit Clips + User Saved A-B Bookmarks */}
        <div className="surface-card rounded-2xl p-3 flex-1 min-h-0 flex flex-col gap-2">
          <div className="text-xs font-bold shrink-0">
            Unit {unit.unitNumber} 쉐도잉 문장 구간 ({unit.youtube.clips.length + unitLoops.length})
          </div>
          <div className="scroll-pane flex-1 min-h-0 space-y-1.5 pr-0.5">
            {unit.youtube.clips.map((clip) => {
              const isSelected = loopA === clip.startSec && loopB === clip.endSec;
              return (
                <button
                  key={clip.id}
                  type="button"
                  onClick={() => jumpToClip(clip.startSec, clip.endSec, clip.script)}
                  className="w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer space-y-1"
                  style={{
                    backgroundColor: isSelected ? 'var(--brand-teal-soft)' : 'var(--bg-canvas)',
                    borderColor: isSelected ? 'var(--brand-teal)' : 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">{clip.label}</span>
                    <span className="text-[10px] font-mono-num font-semibold" style={{ color: 'var(--brand-teal)' }}>
                      {formatSec(clip.startSec)} ~ {formatSec(clip.endSec)}
                    </span>
                  </div>
                  <div className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                    {clip.script}
                  </div>
                </button>
              );
            })}

            {unitLoops.map((loop) => (
              <div
                key={loop.id}
                className="p-2 rounded-xl border flex items-center justify-between gap-2"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-hairline)' }}
              >
                <button
                  type="button"
                  onClick={() => jumpToClip(loop.startSec, loop.endSec)}
                  className="flex-1 text-left cursor-pointer"
                >
                  <div className="text-xs font-bold">{loop.label}</div>
                  <div className="text-[10px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                    {formatSec(loop.startSec)} ~ {formatSec(loop.endSec)}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteLoop(loop.id)}
                  className="p-1 text-rose-500 cursor-pointer"
                  aria-label="저장 구간 삭제"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
