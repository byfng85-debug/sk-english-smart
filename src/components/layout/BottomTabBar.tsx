import { BarChart3, BookOpen, Headphones, Sparkles } from 'lucide-react';
import type { AppView } from '../../types/schema';

interface BottomTabBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  dueCount: number;
}

const TABS: Array<{ id: AppView; label: string; icon: typeof Sparkles }> = [
  { id: 'home', label: '오늘 루틴', icon: Sparkles },
  { id: 'study', label: '유닛 학습', icon: BookOpen },
  { id: 'shadowing', label: '쉐도잉', icon: Headphones },
  { id: 'analytics', label: '복습·분석', icon: BarChart3 },
];

export function BottomTabBar({ activeView, onSelectView, dueCount }: BottomTabBarProps) {
  return (
    <nav
      aria-label="하단 탭 바"
      className="shrink-0 grid grid-cols-4 border-t pt-1.5 pb-safe px-1"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const active = activeView === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            id={`bottomtab-${tab.id}`}
            onClick={() => onSelectView(tab.id)}
            className="relative flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl transition-colors cursor-pointer"
            style={{
              color: active ? 'var(--brand-navy)' : 'var(--text-muted)',
              backgroundColor: active ? 'var(--bg-subtle)' : 'transparent',
            }}
          >
            <div className="relative">
              <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.4 : 1.8} />
              {tab.id === 'home' && dueCount > 0 && (
                <span className="absolute -top-1 -right-2.5 min-w-[15px] h-[15px] px-1 rounded-full bg-amber-600 text-white text-[9px] font-bold flex items-center justify-center font-mono-num">
                  {dueCount > 9 ? '9+' : dueCount}
                </span>
              )}
            </div>
            <span className="text-[10px] font-semibold tracking-tight">{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
