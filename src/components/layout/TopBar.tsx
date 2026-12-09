import {
  BarChart3,
  BookOpen,
  Cloud,
  CloudOff,
  Download,
  Flame,
  Headphones,
  Maximize2,
  Minimize2,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { SyncStatus } from '../../lib/firebaseSync';
import type { AppView } from '../../types/schema';

interface TopBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  isUnfolded: boolean;
  streakDays: number;
  todayDrills: number;
  dailyGoal: number;
  theme: 'paper' | 'slate';
  onToggleTheme: () => void;
  syncStatus: SyncStatus;
  onOpenSyncSettings: () => void;
  canInstallPwa?: boolean;
  onInstallPwa?: () => void;
  canFullscreen?: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: typeof Sparkles }> = [
  { id: 'home', label: '오늘의 루틴', icon: Sparkles },
  { id: 'study', label: '유닛 학습', icon: BookOpen },
  { id: 'shadowing', label: '쉐도잉', icon: Headphones },
  { id: 'analytics', label: '복습 · 분석', icon: BarChart3 },
];

export function TopBar({
  activeView,
  onSelectView,
  isUnfolded,
  streakDays,
  todayDrills,
  dailyGoal,
  theme,
  onToggleTheme,
  syncStatus,
  onOpenSyncSettings,
  canInstallPwa = false,
  onInstallPwa,
  canFullscreen = false,
  isFullscreen = false,
  onToggleFullscreen,
}: TopBarProps) {
  return (
    <header
      className="h-12 shrink-0 px-3 sm:px-4 flex items-center justify-between gap-2 border-b"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Brand mark */}
      <button
        type="button"
        id="nav-brand-home"
        onClick={() => onSelectView('home')}
        className="flex items-center gap-2 text-left shrink-0 cursor-pointer"
      >
        <span
          className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold tracking-tight text-white shadow-xs"
          style={{ backgroundColor: 'var(--brand-navy)' }}
        >
          SK
        </span>
        <div className="leading-tight">
          <div className="text-[13px] font-bold tracking-tight flex items-center gap-1.5">
            <span>English Smart</span>
            <span
              className="text-[10px] font-mono-num px-1.5 py-0.5 rounded font-semibold"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--brand-teal)',
              }}
            >
              v3
            </span>
          </div>
          {isUnfolded && (
            <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
              Grammar in Use 3e · 0원 체화
            </div>
          )}
        </div>
      </button>

      {/* Unfolded / Desktop center navigation */}
      {isUnfolded && (
        <nav aria-label="주 메뉴" className="flex items-center gap-0.5 p-1 rounded-xl shrink-0" style={{ backgroundColor: 'var(--bg-subtle)' }}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                id={`topnav-${item.id}`}
                onClick={() => onSelectView(item.id)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap transition-all cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                  color: active ? 'var(--brand-navy)' : 'var(--text-secondary)',
                  boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                }}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Right status pills */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Streak + daily progress */}
        <div
          className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-mono-num font-semibold"
          style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-primary)' }}
          title={`연속 학습 ${streakDays}일 · 오늘 ${todayDrills}/${dailyGoal} 문장`}
        >
          <Flame className="w-3.5 h-3.5 text-amber-600" />
          <span>{streakDays}d</span>
          <span className="opacity-35">|</span>
          <span style={{ color: 'var(--brand-teal)' }}>
            {todayDrills}/{dailyGoal}
          </span>
        </div>

        {/* 1-Tap PWA Install (Android Chrome WebAPK - hides address bar permanently) */}
        {canInstallPwa && onInstallPwa && (
          <button
            type="button"
            id="btn-install-pwa"
            onClick={onInstallPwa}
            title="앱으로 설치 (주소창 완전 숨김)"
            className="h-7 px-2 rounded-lg flex items-center gap-1 text-[11px] font-bold text-white cursor-pointer shadow-2xs"
            style={{ backgroundColor: 'var(--brand-teal)' }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>앱 설치</span>
          </button>
        )}

        {/* Fullscreen toggle (hides browser bottom address bar immediately) */}
        {canFullscreen && onToggleFullscreen && (
          <button
            type="button"
            id="btn-fullscreen-toggle"
            onClick={onToggleFullscreen}
            title={isFullscreen ? '전체화면 종료' : '전체화면 (주소창 숨기기)'}
            aria-label={isFullscreen ? '전체화면 종료' : '전체화면 전환'}
            className="w-7 h-7 rounded-lg flex items-center justify-center border transition-colors cursor-pointer"
            style={{
              borderColor: 'var(--border-hairline)',
              backgroundColor: isFullscreen ? 'var(--brand-navy)' : 'var(--bg-surface)',
              color: isFullscreen ? '#fff' : 'var(--text-secondary)',
            }}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        )}

        {/* Offline / Firebase Sync Indicator */}
        <button
          type="button"
          id="btn-sync-status"
          onClick={onOpenSyncSettings}
          title={
            syncStatus === 'synced'
              ? 'Firebase Spark 실시간 동기화 활성'
              : '로컬 오프라인 우선 저장 중 (클릭하여 Firebase 설정)'
          }
          className="h-7 px-2 rounded-lg flex items-center gap-1 text-[11px] font-medium border transition-colors cursor-pointer"
          style={{
            borderColor: 'var(--border-hairline)',
            backgroundColor:
              syncStatus === 'synced' ? 'var(--brand-teal-soft)' : 'var(--bg-surface)',
            color: syncStatus === 'synced' ? 'var(--brand-teal)' : 'var(--text-secondary)',
          }}
        >
          {syncStatus === 'synced' ? (
            <Cloud className="w-3.5 h-3.5" />
          ) : (
            <CloudOff className="w-3.5 h-3.5" />
          )}
          {isUnfolded && (
            <span>{syncStatus === 'synced' ? '동기화됨' : '오프라인'}</span>
          )}
        </button>

        {/* Theme toggle */}
        <button
          type="button"
          id="btn-theme-toggle"
          onClick={onToggleTheme}
          aria-label="테마 전환"
          className="w-7 h-7 rounded-lg flex items-center justify-center border transition-colors cursor-pointer"
          style={{
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-secondary)',
          }}
        >
          {theme === 'paper' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
        </button>
      </div>
    </header>
  );
}
