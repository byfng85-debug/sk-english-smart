import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Cloud,
  Download,
  FileSpreadsheet,
  Play,
  StickyNote,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type { SyncStatus } from '../../lib/firebaseSync';
import {
  exportFullBackupJson,
  exportSentencesAndSrsCsv,
  getSampleCsvTemplate,
  parseImportPayload,
  triggerFileDownload,
} from '../../lib/importExport';
import { speakText } from '../../lib/speech';
import { buildMixedSpeakQueue, computeUnitMastery } from '../../lib/srs';
import type {
  AppPersistedState,
  UnitModule,
  UserSettings,
} from '../../types/schema';

interface ReviewDashboardProps {
  state: AppPersistedState;
  units: UnitModule[];
  syncStatus: SyncStatus;
  syncMessage: string;
  initialFocusSync?: boolean;
  onStartWeakReview: () => void;
  onOpenUnit: (unitId: string) => void;
  onImportUnits: (units: UnitModule[]) => void;
  onRestoreBackup: (backup: Partial<AppPersistedState>) => void;
  onDeleteSentence: (id: string) => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
}

export function ReviewDashboard({
  state,
  units,
  syncStatus,
  syncMessage,
  initialFocusSync = false,
  onStartWeakReview,
  onOpenUnit,
  onImportUnits,
  onRestoreBackup,
  onDeleteSentence,
  onUpdateSettings,
}: ReviewDashboardProps) {
  const [subTab, setSubTab] = useState<'overview' | 'library' | 'data'>(
    initialFocusSync ? 'data' : 'overview',
  );
  const [importNotice, setImportNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [fbJsonInput, setFbJsonInput] = useState(state.settings.firebaseConfigJson ?? '');
  const [passInput, setPassInput] = useState(state.settings.syncPassphrase ?? '');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const unitStats = useMemo(
    () => units.map((u) => computeUnitMastery(u, state.srsCards)),
    [units, state.srsCards],
  );

  const weakUnits = useMemo(
    () =>
      [...unitStats]
        .filter((s) => s.lapseCount > 0 || (s.practicedCards > 0 && s.masteryPercent < 70))
        .sort((a, b) => b.weakScore - a.weakScore),
    [unitStats],
  );

  const weakDrills = useMemo(
    () => buildMixedSpeakQueue(units, state.srsCards, { weakOnly: true, limit: 8 }),
    [units, state.srsCards],
  );

  const totalPracticed = Object.keys(state.srsCards).length;
  const avgMastery =
    unitStats.length > 0
      ? Math.round(unitStats.reduce((sum, s) => sum + s.masteryPercent, 0) / unitStats.length)
      : 0;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = parseImportPayload(file.name, text);
      if (res.kind === 'full_backup' && res.backupState) {
        onRestoreBackup(res.backupState);
      } else if (res.kind === 'units' && res.units) {
        onImportUnits(res.units);
      }
      setImportNotice({ kind: 'ok', text: res.summary });
    } catch (err: any) {
      setImportNotice({ kind: 'err', text: err?.message || '파일을 읽을 수 없습니다.' });
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveFirebaseSync = (enable: boolean) => {
    onUpdateSettings({
      firebaseConfigJson: fbJsonInput.trim(),
      syncPassphrase: passInput.trim(),
      syncEnabled: enable,
    });
  };

  return (
    <div className="h-full min-h-0 flex flex-col p-2.5 sm:p-4 gap-2.5">
      {/* Sub-navigation tabs */}
      <div className="shrink-0 max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex items-center p-1 rounded-xl text-xs font-bold"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          {[
            { id: 'overview', label: '숙련도 히트맵 · 취약 복습' },
            { id: 'library', label: `내 문장(${state.sentences.length}) · 메모(${state.annotations.length})` },
            { id: 'data', label: '백업 · 임포트 · Firebase 동기화' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              id={`analytics-tab-${t.id}`}
              onClick={() => setSubTab(t.id as typeof subTab)}
              className="px-3 py-1.5 rounded-lg transition-all cursor-pointer"
              style={{
                backgroundColor: subTab === t.id ? 'var(--bg-surface)' : 'transparent',
                color: subTab === t.id ? 'var(--brand-navy)' : 'var(--text-secondary)',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          id="btn-mixed-weak-review"
          onClick={onStartWeakReview}
          className="h-9 px-3.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer shadow-xs"
          style={{ backgroundColor: 'var(--brand-teal)' }}
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>{weakDrills.length > 0 ? `취약 문법 ${weakDrills.length}장 집중 복습` : '전 단원 혼합 복습 시작'}</span>
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 scroll-pane">
        <div className="max-w-5xl mx-auto space-y-3 pb-4">
          {subTab === 'overview' && (
            <>
              {/* KPI Strip */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="surface-card rounded-2xl p-3">
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    평균 유닛 숙련도
                  </div>
                  <div className="text-xl font-extrabold font-mono-num mt-0.5" style={{ color: 'var(--brand-navy)' }}>
                    {avgMastery}%
                  </div>
                </div>
                <div className="surface-card rounded-2xl p-3">
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    SRS 학습 카드
                  </div>
                  <div className="text-xl font-extrabold font-mono-num mt-0.5" style={{ color: 'var(--brand-teal)' }}>
                    {totalPracticed}장
                  </div>
                </div>
                <div className="surface-card rounded-2xl p-3">
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    취약 필터링 카드
                  </div>
                  <div className="text-xl font-extrabold font-mono-num mt-0.5" style={{ color: 'var(--brand-crimson)' }}>
                    {weakDrills.length}장
                  </div>
                </div>
              </div>

              {/* Unit Mastery Heatmap */}
              <section className="surface-card rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold">유닛별 숙련도 히트맵</h2>
                  <div className="flex items-center gap-2 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-slate-200 dark:bg-slate-700" /> 미학습
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-amber-400" /> 체화 중
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-teal-600" /> 숙달(75%+)
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                  {unitStats.map((st) => {
                    const bg =
                      st.masteryPercent >= 75
                        ? 'var(--brand-teal-soft)'
                        : st.lapseCount > 0
                          ? 'var(--brand-crimson-soft)'
                          : st.practicedCards > 0
                            ? 'var(--brand-amber-soft)'
                            : 'var(--bg-canvas)';
                    return (
                      <button
                        key={st.unitId}
                        type="button"
                        onClick={() => onOpenUnit(st.unitId)}
                        className="p-3 rounded-xl border text-left space-y-1.5 transition-transform hover:-translate-y-0.5 cursor-pointer"
                        style={{ backgroundColor: bg, borderColor: 'var(--border-hairline)' }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold font-mono-num">U{st.unitNumber}</span>
                          <span className="text-xs font-extrabold font-mono-num">{st.masteryPercent}%</span>
                        </div>
                        <div className="text-xs font-bold truncate">{st.title}</div>
                        <div className="text-[10px] font-mono-num flex items-center justify-between" style={{ color: 'var(--text-secondary)' }}>
                          <span>연습 {st.practicedCards}/{st.totalCards}</span>
                          <span>막힘 {st.lapseCount}회</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Weak Grammar Auto-Filter */}
              <section className="surface-card rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4" style={{ color: 'var(--brand-crimson)' }} />
                    <h2 className="text-sm font-extrabold">취약 문법 자동 필터링</h2>
                  </div>
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    막힘(lapses) · 낮은 일치율 자동 감지
                  </span>
                </div>

                {weakUnits.length === 0 ? (
                  <p className="text-xs py-2" style={{ color: 'var(--text-secondary)' }}>
                    아직 취약으로 분류된 유닛이 없습니다. 오늘의 10분 루틴에서 3초 즉답을 진행하면 오답률이 높은 문법이 이곳에 자동 표시됩니다.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {weakUnits.map((wu) => (
                      <div
                        key={wu.unitId}
                        className="p-2.5 rounded-xl border flex items-center justify-between gap-2"
                        style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold">
                            Unit {wu.unitNumber} · {wu.title}
                          </div>
                          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                            막힘 {wu.lapseCount}회 · 복습 대기 {wu.dueCards}장 · 숙련도 {wu.masteryPercent}%
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenUnit(wu.unitId)}
                          className="shrink-0 h-8 px-3 rounded-lg text-xs font-bold text-white cursor-pointer"
                          style={{ backgroundColor: 'var(--brand-navy)' }}
                        >
                          바로 보강
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {subTab === 'library' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {/* Saved Business Sentences */}
              <section className="surface-card rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center gap-1.5 text-sm font-extrabold">
                  <Bookmark className="w-4 h-4" style={{ color: 'var(--brand-navy)' }} />
                  <span>내 실무 문장 아카이브 ({state.sentences.length})</span>
                </div>
                {state.sentences.length === 0 ? (
                  <p className="text-xs py-4" style={{ color: 'var(--text-muted)' }}>
                    4단계에서 작성한 나만의 B2B·일상 영어 문장이 이곳에 누적됩니다.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {state.sentences.map((s) => (
                      <div
                        key={s.id}
                        className="p-3 rounded-xl border flex items-start justify-between gap-2"
                        style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="text-[10px] font-bold" style={{ color: 'var(--brand-teal)' }}>
                            Unit {s.unitNumber} · {s.koreanNote}
                          </div>
                          <div className="text-xs sm:text-sm font-semibold">{s.sentence}</div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              speakText(s.sentence, {
                                lang: state.settings.ttsLang,
                                rate: state.settings.ttsRate,
                              })
                            }
                            className="p-1.5 rounded-lg cursor-pointer"
                            style={{ backgroundColor: 'var(--brand-teal-soft)', color: 'var(--brand-teal)' }}
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSentence(s.id)}
                            className="p-1.5 text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Expression Notes */}
              <section className="surface-card rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center gap-1.5 text-sm font-extrabold">
                  <StickyNote className="w-4 h-4 text-amber-600" />
                  <span>내 표현 노트 ({state.annotations.length})</span>
                </div>
                {state.annotations.length === 0 ? (
                  <p className="text-xs py-4" style={{ color: 'var(--text-muted)' }}>
                    유닛 학습의 [핵심 요약 · 표현 노트]에서 저장한 영어 표현과 메모가 이곳에 정리됩니다.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {state.annotations.map((ann) => (
                      <div
                        key={ann.id}
                        className="p-3 rounded-xl border flex items-start justify-between gap-2"
                        style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="text-[10px] font-bold" style={{ color: 'var(--brand-amber)' }}>
                            {ann.unitId.toUpperCase()} · 표현 노트
                          </div>
                          <div className="text-xs font-bold">{ann.expression || '(표현 미입력)'}</div>
                          {ann.note && (
                            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                              {ann.note}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {ann.expression && (
                            <button
                              type="button"
                              onClick={() =>
                                speakText(ann.expression!, {
                                  lang: state.settings.ttsLang,
                                  rate: state.settings.ttsRate,
                                })
                              }
                              className="p-1.5 rounded-lg cursor-pointer"
                              style={{ backgroundColor: 'var(--brand-teal-soft)', color: 'var(--brand-teal)' }}
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenUnit(ann.unitId)}
                            className="text-[11px] font-bold px-2 py-1 rounded-lg cursor-pointer"
                            style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--brand-navy)' }}
                          >
                            유닛 열기
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {subTab === 'data' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {/* JSON & CSV Backup / Restore / Unit Import */}
              <section className="surface-card rounded-2xl p-4 space-y-3">
                <div className="space-y-0.5">
                  <h2 className="text-sm font-extrabold">JSON · CSV 원클릭 백업 및 유닛 임포트</h2>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    전체 학습 데이터 백업/복원은 물론, CONTENT_SCHEMA.md 형식의 신규 유닛 JSON이나 기존 CSV 드릴을 바로 추가합니다.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    id="btn-export-json"
                    onClick={() =>
                      triggerFileDownload(
                        exportFullBackupJson(state),
                        `sk-english-v3-backup-${new Date().toISOString().slice(0, 10)}.json`,
                        'application/json',
                      )
                    }
                    className="h-10 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>JSON 전체 백업</span>
                  </button>

                  <button
                    type="button"
                    id="btn-export-csv"
                    onClick={() =>
                      triggerFileDownload(
                        exportSentencesAndSrsCsv(state, units),
                        `sk-english-v3-drills-${new Date().toISOString().slice(0, 10)}.csv`,
                        'text/csv;charset=utf-8',
                      )
                    }
                    className="h-10 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>CSV 내보내기</span>
                  </button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    id="btn-import-file"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 h-10 px-3 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{ backgroundColor: 'var(--brand-navy)' }}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>JSON / CSV 파일 불러오기</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      triggerFileDownload(getSampleCsvTemplate(), 'sk-english-sample.csv', 'text/csv;charset=utf-8')
                    }
                    className="h-10 px-3 rounded-xl text-xs font-semibold border cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
                  >
                    CSV 샘플
                  </button>
                </div>

                {importNotice && (
                  <div
                    className="p-2.5 rounded-xl text-xs font-semibold"
                    style={{
                      backgroundColor:
                        importNotice.kind === 'ok' ? 'var(--brand-teal-soft)' : 'var(--brand-crimson-soft)',
                      color: importNotice.kind === 'ok' ? 'var(--brand-teal)' : 'var(--brand-crimson)',
                    }}
                  >
                    {importNotice.text}
                  </div>
                )}

                {/* Voice Settings (Free Browser TTS) */}
                <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--border-hairline)' }}>
                  <div className="text-xs font-bold">브라우저 무료 TTS 음성 설정</div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {(['en-US', 'en-GB'] as const).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => onUpdateSettings({ ttsLang: lang })}
                        className="px-2.5 py-1 rounded-lg font-bold border cursor-pointer"
                        style={{
                          backgroundColor:
                            state.settings.ttsLang === lang ? 'var(--brand-navy)' : 'var(--bg-canvas)',
                          color: state.settings.ttsLang === lang ? '#fff' : 'var(--text-secondary)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        {lang === 'en-US' ? '미국식 (en-US)' : '영국식 (en-GB)'}
                      </button>
                    ))}
                    {[0.85, 1.0, 1.15].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => onUpdateSettings({ ttsRate: r })}
                        className="px-2 py-1 rounded-lg font-mono-num font-bold border cursor-pointer"
                        style={{
                          backgroundColor:
                            state.settings.ttsRate === r ? 'var(--brand-teal)' : 'var(--bg-canvas)',
                          color: state.settings.ttsRate === r ? '#fff' : 'var(--text-secondary)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        {r}x
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {/* Optional Firebase Spark (0원) Real-time Sync */}
              <section className="surface-card rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-sm font-extrabold">
                    <Cloud className="w-4 h-4" style={{ color: 'var(--brand-teal)' }} />
                    <span>Firebase Spark (0원) 실시간 동기화</span>
                  </div>
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor:
                        syncStatus === 'synced' ? 'var(--brand-teal-soft)' : 'var(--bg-subtle)',
                      color: syncStatus === 'synced' ? 'var(--brand-teal)' : 'var(--text-muted)',
                    }}
                  >
                    {syncStatus === 'synced'
                      ? '연결됨'
                      : syncStatus === 'connecting'
                        ? '연결 중...'
                        : syncStatus === 'error'
                          ? '오류'
                          : '오프라인 전용'}
                  </span>
                </div>

                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  설정하지 않아도 IndexedDB에 100% 오프라인 저장됩니다. Galaxy Z Fold 7과 PC를 실시간 동기화하려면 무료 Firebase Spark 프로젝트의 Web Config JSON과 8자 이상 패스프레이즈를 입력하세요.
                </p>

                <textarea
                  rows={4}
                  value={fbJsonInput}
                  onChange={(e) => setFbJsonInput(e.target.value)}
                  placeholder='{"apiKey":"...","authDomain":"...","projectId":"...","appId":"..."}'
                  className="w-full p-2.5 rounded-xl text-[11px] font-mono-num border outline-none focus:border-blue-600 resize-none"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
                />

                <input
                  type="password"
                  value={passInput}
                  onChange={(e) => setPassInput(e.target.value)}
                  placeholder="동기화 패스프레이즈 (8자 이상 · Fold 7과 PC 동일 입력)"
                  className="w-full px-3 py-2 rounded-xl text-xs border outline-none focus:border-blue-600"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
                />

                {syncMessage && (
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--brand-amber)' }}>
                    {syncMessage}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSaveFirebaseSync(true)}
                    className="flex-1 h-10 rounded-xl text-xs font-bold text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--brand-teal)' }}
                  >
                    실시간 동기화 연결
                  </button>
                  {state.settings.syncEnabled && (
                    <button
                      type="button"
                      onClick={() => handleSaveFirebaseSync(false)}
                      className="h-10 px-3 rounded-xl text-xs font-bold border cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
                    >
                      연결 해제
                    </button>
                  )}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
