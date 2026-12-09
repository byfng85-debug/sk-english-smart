import { useMemo, useState } from 'react';
import { ReviewDashboard } from './components/analytics/ReviewDashboard';
import { BottomTabBar } from './components/layout/BottomTabBar';
import { TopBar } from './components/layout/TopBar';
import { DailyRoutineHome } from './components/routine/DailyRoutineHome';
import { RoutineRunner } from './components/routine/RoutineRunner';
import { ShadowingStudio } from './components/shadowing/ShadowingStudio';
import { SplitBookStudy } from './components/study/SplitBookStudy';
import { useAppStore } from './hooks/useAppStore';
import { usePwaFullscreen } from './hooks/usePwaFullscreen';
import { useViewport } from './hooks/useViewport';
import {
  buildDailyRoutine,
  buildMixedSpeakQueue,
  computeUnitMastery,
  type RoutineSpeakItem,
} from './lib/srs';
import type { AppView } from './types/schema';

export function App() {
  const store = useAppStore();
  const viewport = useViewport();
  const pwa = usePwaFullscreen();

  const [activeView, setActiveView] = useState<AppView>('home');
  const [selectedUnitId, setSelectedUnitId] = useState<string>('u01');
  const [activeRoutine, setActiveRoutine] = useState<
    | null
    | { mode: 'daily' }
    | { mode: 'quick'; drills: RoutineSpeakItem[] }
  >(null);
  const [focusSyncTab, setFocusSyncTab] = useState(false);

  const dailyPlan = useMemo(
    () => buildDailyRoutine(store.units, store.state.srsCards),
    [store.units, store.state.srsCards],
  );

  const dueCount = useMemo(
    () =>
      store.units.reduce(
        (sum, u) => sum + computeUnitMastery(u, store.state.srsCards).dueCards,
        0,
      ),
    [store.units, store.state.srsCards],
  );

  const handleSelectView = (view: AppView) => {
    setActiveRoutine(null);
    setFocusSyncTab(false);
    setActiveView(view);
  };

  const handleOpenUnitStudy = (unitId: string) => {
    setSelectedUnitId(unitId);
    setActiveRoutine(null);
    setActiveView('study');
  };

  const handleOpenShadowing = (unitId: string) => {
    setSelectedUnitId(unitId);
    setActiveRoutine(null);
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
    setActiveRoutine({ mode: 'quick', drills: fallback });
    setActiveView('home');
  };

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
          setActiveRoutine(null);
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
        {activeRoutine ? (
          <RoutineRunner
            mode={activeRoutine.mode}
            plan={dailyPlan}
            quickDrills={activeRoutine.mode === 'quick' ? activeRoutine.drills : undefined}
            isUnfolded={viewport.isUnfolded}
            srsCards={store.state.srsCards}
            annotations={store.state.annotations}
            sentences={store.state.sentences}
            ttsLang={store.state.settings.ttsLang}
            ttsRate={store.state.settings.ttsRate}
            preferredInput={store.state.settings.preferredInput}
            onToggleInputMode={(mode) => store.updateSettings({ preferredInput: mode })}
            onRateCard={store.recordSrsRating}
            onSaveSentence={store.saveMySentence}
            onDeleteSentence={store.deleteMySentence}
            onAddAnnotation={store.addAnnotation}
            onUpdateAnnotation={store.updateAnnotation}
            onDeleteAnnotation={store.deleteAnnotation}
            onRoutineFinished={store.markRoutineCompleted}
            onExit={() => setActiveRoutine(null)}
            onJumpShadowing={handleOpenShadowing}
          />
        ) : activeView === 'home' ? (
          <DailyRoutineHome
            units={store.units}
            srsCards={store.state.srsCards}
            isUnfolded={viewport.isUnfolded}
            routineCompletedToday={Boolean(store.todayLog?.routineCompleted)}
            todayDrills={store.todayLog?.drillsCompleted ?? 0}
            dailyGoal={store.state.settings.dailyGoalDrills}
            totalSentences={store.state.sentences.length}
            onStartDailyRoutine={() => setActiveRoutine({ mode: 'daily' })}
            onStartQuickReview={() => handleStartQuickReview(false)}
            onOpenUnitStudy={handleOpenUnitStudy}
            onOpenShadowing={handleOpenShadowing}
          />
        ) : activeView === 'study' ? (
          <SplitBookStudy
            units={store.units}
            selectedUnitId={selectedUnitId}
            onSelectUnitId={setSelectedUnitId}
            isUnfolded={viewport.isUnfolded}
            srsCards={store.state.srsCards}
            annotations={store.state.annotations}
            sentences={store.state.sentences}
            shadowLoops={store.state.shadowLoops}
            completedUnitSteps={store.state.completedUnitSteps}
            ttsLang={store.state.settings.ttsLang}
            ttsRate={store.state.settings.ttsRate}
            preferredInput={store.state.settings.preferredInput}
            onToggleInputMode={(mode) => store.updateSettings({ preferredInput: mode })}
            onRateCard={store.recordSrsRating}
            onMarkStepDone={store.markUnitStepDone}
            onAddAnnotation={store.addAnnotation}
            onUpdateAnnotation={store.updateAnnotation}
            onDeleteAnnotation={store.deleteAnnotation}
            onSaveSentence={store.saveMySentence}
            onDeleteSentence={store.deleteMySentence}
            onSaveShadowLoop={store.saveShadowLoop}
            onDeleteShadowLoop={store.deleteShadowLoop}
          />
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
            onOpenUnit={handleOpenUnitStudy}
            onImportUnits={store.importUnits}
            onRestoreBackup={store.restoreBackup}
            onDeleteSentence={store.deleteMySentence}
            onUpdateSettings={store.updateSettings}
          />
        )}
      </main>

      {/* Fold 7 Cover Screen (< 720px): Thumb-Zone Bottom Tab Bar */}
      {viewport.isCover && !activeRoutine && (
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
