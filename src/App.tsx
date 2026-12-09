import { useMemo, useState } from 'react';
import { Award, X } from 'lucide-react';
import { ReviewDashboard } from './components/analytics/ReviewDashboard';
import { LinearCourseHome } from './components/course/LinearCourseHome';
import { BottomTabBar } from './components/layout/BottomTabBar';
import { TopBar } from './components/layout/TopBar';
import { ShadowingStudio } from './components/shadowing/ShadowingStudio';
import { SplitBookStudy } from './components/study/SplitBookStudy';
import { StepInstantSpeak } from './components/study/StepInstantSpeak';
import { useAppStore } from './hooks/useAppStore';
import { usePwaFullscreen } from './hooks/usePwaFullscreen';
import { useViewport } from './hooks/useViewport';
import {
  buildMixedSpeakQueue,
  computeUnitMastery,
  type RoutineSpeakItem,
} from './lib/srs';
import type { AppView } from './types/schema';

export function App() {
  const store = useAppStore();
  const viewport = useViewport();
  const pwa = usePwaFullscreen();

  const [activeView, setActiveView] = useState<AppView>('course');
  const [selectedUnitId, setSelectedUnitId] = useState<string>('u01');
  const [studyingUnitId, setStudyingUnitId] = useState<string | null>(null);
  const [quickReview, setQuickReview] = useState<{
    drills: RoutineSpeakItem[];
    done: boolean;
  } | null>(null);
  const [focusSyncTab, setFocusSyncTab] = useState(false);

  const dueCount = useMemo(
    () =>
      store.units.reduce(
        (sum, u) => sum + computeUnitMastery(u, store.state.srsCards).dueCards,
        0,
      ),
    [store.units, store.state.srsCards],
  );

  const handleSelectView = (view: AppView) => {
    setStudyingUnitId(null);
    setQuickReview(null);
    setFocusSyncTab(false);
    setActiveView(view);
  };

  const handleStartUnit = (unitId: string) => {
    setSelectedUnitId(unitId);
    setQuickReview(null);
    setStudyingUnitId(unitId);
    setActiveView('course');
  };

  const handleOpenShadowing = (unitId: string) => {
    setSelectedUnitId(unitId);
    setStudyingUnitId(null);
    setQuickReview(null);
    setActiveView('shadowing');
  };

  const handleStartQuickReview = (weakOnly = false) => {
    const queue = buildMixedSpeakQueue(store.units, store.state.srsCards, {
      weakOnly,
      limit: weakOnly ? 8 : 5,
    });
    const fallback =
      queue.length > 0
        ? queue
        : buildMixedSpeakQueue(store.units, store.state.srsCards, { limit: 5 });
    setStudyingUnitId(null);
    setQuickReview({ drills: fallback, done: false });
    setActiveView('course');
  };

  const isInFocusedSession = Boolean(studyingUnitId || quickReview);

  return (
    <div className="h-[100dvh] w-full flex flex-col overflow-hidden">
      <TopBar
        activeView={activeView}
        onSelectView={handleSelectView}
        isUnfolded={viewport.isUnfolded}
        streakDays={store.streakDays}
        todayDrills={store.todayLog?.drillsCompleted ?? 0}
        dailyGoal={store.state.settings.dailyGoalDrills}
        theme={store.state.settings.theme}
        onToggleTheme={() =>
          store.updateSettings({
            theme: store.state.settings.theme === 'paper' ? 'slate' : 'paper',
          })
        }
        syncStatus={store.syncStatus}
        onOpenSyncSettings={() => {
          setStudyingUnitId(null);
          setQuickReview(null);
          setFocusSyncTab(true);
          setActiveView('analytics');
        }}
        canInstallPwa={pwa.canInstall}
        onInstallPwa={pwa.promptInstall}
        canFullscreen={pwa.canFullscreen}
        isFullscreen={pwa.isFullscreen}
        onToggleFullscreen={pwa.toggleFullscreen}
      />

      <main className="flex-1 min-h-0 overflow-hidden">
        {quickReview ? (
          quickReview.done ? (
            <div className="h-full flex items-center justify-center p-4">
              <div className="surface-card rounded-3xl p-6 max-w-sm w-full text-center space-y-4">
                <div
                  className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center text-white"
                  style={{ backgroundColor: 'var(--brand-teal)' }}
                >
                  <Award className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-lg font-extrabold">빠른 복습 완료!</h2>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    망각곡선(SRS) 다음 복습 일정이 자동 갱신되었습니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setQuickReview(null)}
                  className="w-full h-11 rounded-xl text-sm font-bold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--brand-navy)' }}
                >
                  학습 코스로 돌아가기
                </button>
              </div>
            </div>
          ) : (
            <div className="h-full min-h-0 flex flex-col gap-2 p-2.5 sm:p-3 max-w-xl mx-auto">
              <div className="shrink-0 surface-card rounded-2xl px-3 py-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuickReview(null)}
                    aria-label="복습 종료"
                    className="w-7 h-7 rounded-lg flex items-center justify-center border cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-extrabold">빠른 3초 즉답 복습</span>
                </div>
                <span className="text-xs font-mono-num font-bold" style={{ color: 'var(--brand-teal)' }}>
                  {quickReview.drills.length}문장
                </span>
              </div>
              <div className="flex-1 min-h-0 surface-card rounded-2xl p-3 sm:p-4">
                <StepInstantSpeak
                  drills={quickReview.drills.map((r) => ({
                    drill: r.drill,
                    unitId: r.unit.id,
                    unitNumber: r.unit.unitNumber,
                  }))}
                  srsCards={store.state.srsCards}
                  ttsLang={store.state.settings.ttsLang}
                  ttsRate={store.state.settings.ttsRate}
                  preferredInput={store.state.settings.preferredInput}
                  onToggleInputMode={(mode) => store.updateSettings({ preferredInput: mode })}
                  onRateCard={store.recordSrsRating}
                  onCompleteStep={() => setQuickReview((prev) => (prev ? { ...prev, done: true } : null))}
                  compact={!viewport.isUnfolded}
                />
              </div>
            </div>
          )
        ) : activeView === 'course' ? (
          studyingUnitId ? (
            <SplitBookStudy
              units={store.units}
              selectedUnitId={studyingUnitId}
              onSelectUnitId={(id) => {
                setSelectedUnitId(id);
                setStudyingUnitId(id);
              }}
              onBackToCourse={() => setStudyingUnitId(null)}
              isUnfolded={viewport.isUnfolded}
              srsCards={store.state.srsCards}
              sentences={store.state.sentences}
              shadowLoops={store.state.shadowLoops}
              completedUnitSteps={store.state.completedUnitSteps}
              ttsLang={store.state.settings.ttsLang}
              ttsRate={store.state.settings.ttsRate}
              preferredInput={store.state.settings.preferredInput}
              onToggleInputMode={(mode) => store.updateSettings({ preferredInput: mode })}
              onRateCard={store.recordSrsRating}
              onMarkStepDone={store.markUnitStepDone}
              onSaveSentence={store.saveMySentence}
              onDeleteSentence={store.deleteMySentence}
              onSaveShadowLoop={store.saveShadowLoop}
              onDeleteShadowLoop={store.deleteShadowLoop}
              onOpenShadowingTab={handleOpenShadowing}
            />
          ) : (
            <LinearCourseHome
              units={store.units}
              srsCards={store.state.srsCards}
              completedUnitSteps={store.state.completedUnitSteps}
              todayDrills={store.todayLog?.drillsCompleted ?? 0}
              dailyGoal={store.state.settings.dailyGoalDrills}
              onStartUnit={handleStartUnit}
              onStartDueReview={() => handleStartQuickReview(false)}
            />
          )
        ) : activeView === 'shadowing' ? (
          <ShadowingStudio
            units={store.units}
            selectedUnitId={selectedUnitId}
            onSelectUnitId={setSelectedUnitId}
            savedLoops={store.state.shadowLoops}
            onSaveLoop={store.saveShadowLoop}
            onDeleteLoop={store.deleteShadowLoop}
            ttsLang={store.state.settings.ttsLang}
            isUnfolded={viewport.isUnfolded}
          />
        ) : (
          <ReviewDashboard
            key={focusSyncTab ? 'sync' : 'normal'}
            state={store.state}
            units={store.units}
            syncStatus={store.syncStatus}
            syncMessage={store.syncMessage}
            initialFocusSync={focusSyncTab}
            onStartWeakReview={() => handleStartQuickReview(true)}
            onOpenUnit={handleStartUnit}
            onImportUnits={store.importUnits}
            onRestoreBackup={store.restoreBackup}
            onDeleteSentence={store.deleteMySentence}
            onUpdateSettings={store.updateSettings}
          />
        )}
      </main>

      {/* Fold 7 Cover Screen (< 720px): Clean 3-Tab Thumb Bar */}
      {viewport.isCover && !isInFocusedSession && (
        <BottomTabBar
          activeView={activeView}
          onSelectView={handleSelectView}
          dueCount={dueCount}
        />
      )}
    </div>
  );
}

export default App;
