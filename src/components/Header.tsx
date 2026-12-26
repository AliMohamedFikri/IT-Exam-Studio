import { AppView } from '../types/exam';

interface HeaderProps {
  activeView: AppView;
  hasActiveSession: boolean;
  onNavigate: (view: AppView) => void;
  onPrimaryAction: () => void;
}

const NAV_ITEMS: { view: AppView; label: string }[] = [
  { view: 'overview', label: 'Overview' },
  { view: 'chapters', label: 'Chapters' },
  { view: 'finals', label: 'Finals' },
  { view: 'analysis', label: 'Analysis' },
  { view: 'history', label: 'History' },
];

export function Header({
  activeView,
  hasActiveSession,
  onNavigate,
  onPrimaryAction,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onNavigate('overview')}
          className="font-display shrink-0 whitespace-nowrap text-lg font-bold tracking-tight text-slate-900 transition-colors hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-slate-100 dark:hover:text-blue-400"
        >
          DIP Exam Studio
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-6 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              activeView === item.view ||
              (activeView === 'runner' && item.view === 'overview') ||
              (activeView === 'results' && item.view === 'history');
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => onNavigate(item.view)}
                aria-current={isActive ? 'page' : undefined}
                className={`shrink-0 whitespace-nowrap py-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 ${
                  isActive
                    ? 'border-b-2 border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => (activeView === 'runner' ? onNavigate('overview') : onPrimaryAction())}
          className="shrink-0 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          {activeView === 'runner'
            ? 'All Exams'
            : hasActiveSession
            ? 'Resume Exam'
            : 'Start Final 1'}
        </button>
      </div>

      {/* Compact mobile nav row */}
      <nav
        aria-label="Mobile navigation"
        className="flex items-center gap-5 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden dark:border-slate-800/80"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.view;
          return (
            <button
              key={item.view}
              type="button"
              onClick={() => onNavigate(item.view)}
              aria-current={isActive ? 'page' : undefined}
              className={`shrink-0 whitespace-nowrap py-1 text-sm font-medium transition-colors ${
                isActive
                  ? 'border-b-2 border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
