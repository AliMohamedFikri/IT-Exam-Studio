import { useEffect, useState } from 'react';
import { Cloud, GitMerge, HardDrive, X } from 'lucide-react';
import { SyncDiffItem, SyncDiffReport, SyncResolutionChoice } from '../types/exam';

interface SyncConflictModalProps {
  report: SyncDiffReport;
  isSyncing: boolean;
  onCancel: () => void;
  onConfirm: (choices: Record<string, SyncResolutionChoice>, defaultChoice: SyncResolutionChoice) => void;
}

function formatShortTime(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function SyncConflictModal({
  report,
  isSyncing,
  onCancel,
  onConfirm,
}: SyncConflictModalProps) {
  const [choices, setChoices] = useState<Record<string, SyncResolutionChoice>>(() => {
    const init: Record<string, SyncResolutionChoice> = {};
    for (const item of report.localOnly) init[item.key] = 'local';
    for (const item of report.cloudOnly) init[item.key] = 'cloud';
    for (const item of report.conflicts) {
      const lTime = item.localUpdatedAt ?? '';
      const cTime = item.cloudUpdatedAt ?? '';
      init[item.key] = lTime >= cTime ? 'local' : 'cloud';
    }
    return init;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSyncing) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel, isSyncing]);

  const setAll = (choice: SyncResolutionChoice) => {
    const next: Record<string, SyncResolutionChoice> = {};
    for (const item of [...report.localOnly, ...report.cloudOnly, ...report.conflicts]) {
      next[item.key] = choice;
    }
    setChoices(next);
  };

  const renderSection = (title: string, badge: string, items: SyncDiffItem[], tone: 'blue' | 'amber' | 'teal') => {
    if (items.length === 0) return null;
    const toneClass =
      tone === 'amber'
        ? 'text-amber-700 dark:text-amber-400'
        : tone === 'teal'
        ? 'text-teal-700 dark:text-teal-400'
        : 'text-blue-700 dark:text-blue-400';

    return (
      <section className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <h3 className="font-semibold text-slate-800 dark:text-slate-200">{title}</h3>
          <span className={`font-mono font-medium tabular-nums ${toneClass}`}>{badge}</span>
        </div>
        <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {items.map((item) => {
            const selected = choices[item.key] ?? 'local';
            return (
              <div
                key={item.key}
                className="flex flex-col justify-between gap-3 bg-white p-3.5 sm:flex-row sm:items-center dark:bg-slate-950"
              >
                <div className="min-w-0 space-y-1">
                  <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {item.label}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.detail}</p>
                  {item.status === 'conflict' && (
                    <div className="flex flex-wrap gap-x-4 gap-y-0.5 pt-0.5 font-mono text-[11px] text-slate-600 tabular-nums dark:text-slate-400">
                      <span>Local: {item.localMeta} ({formatShortTime(item.localUpdatedAt)})</span>
                      <span>Cloud: {item.cloudMeta} ({formatShortTime(item.cloudUpdatedAt)})</span>
                    </div>
                  )}
                  {item.status === 'local-only' && (
                    <p className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                      Local only: {item.localMeta}
                    </p>
                  )}
                  {item.status === 'cloud-only' && (
                    <p className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                      Cloud only: {item.cloudMeta}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setChoices((prev) => ({ ...prev, [item.key]: 'local' }))}
                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                      selected === 'local'
                        ? 'bg-white text-blue-700 shadow-xs dark:bg-slate-950 dark:text-blue-400'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                    }`}
                  >
                    <HardDrive className="h-3 w-3" aria-hidden="true" />
                    {item.status === 'cloud-only' ? 'Skip' : 'Use Local'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setChoices((prev) => ({ ...prev, [item.key]: 'cloud' }))}
                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                      selected === 'cloud'
                        ? 'bg-white text-teal-700 shadow-xs dark:bg-slate-950 dark:text-teal-400'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                    }`}
                  >
                    <Cloud className="h-3 w-3" aria-hidden="true" />
                    {item.status === 'local-only' ? 'Drop' : 'Use Cloud'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-conflict-title"
    >
      <div className="my-6 flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="space-y-1">
            <h2 id="sync-conflict-title" className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
              <GitMerge className="h-5 w-5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
              Sync & Conflict Review
            </h2>
            <p className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {report.localOnly.length} ahead (local) · {report.cloudOnly.length} behind (cloud) · {report.conflicts.length} conflicts · {report.inSyncCount} in sync
            </p>
          </div>
          <button
            type="button"
            disabled={isSyncing}
            onClick={onCancel}
            aria-label="Close sync review"
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Bulk Push/Pull actions */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-6 py-2.5 dark:border-slate-800 dark:bg-slate-950">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Choose whether to keep your browser version or cloud version for each change.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAll('local')}
              className="whitespace-nowrap rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-400"
            >
              Push All Local
            </button>
            <button
              type="button"
              onClick={() => setAll('cloud')}
              className="whitespace-nowrap rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-50 dark:border-slate-700 dark:bg-slate-900 dark:text-teal-400"
            >
              Pull All Cloud
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {renderSection(
            'Conflicts (modified in both browser and cloud)',
            `${report.conflicts.length} conflict(s)`,
            report.conflicts,
            'amber',
          )}
          {renderSection(
            'Local Only (push to cloud)',
            `${report.localOnly.length} ahead`,
            report.localOnly,
            'blue',
          )}
          {renderSection(
            'Cloud Only (pull to browser)',
            `${report.cloudOnly.length} behind`,
            report.cloudOnly,
            'teal',
          )}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 dark:border-slate-800 dark:bg-slate-950">
          <button
            type="button"
            disabled={isSyncing}
            onClick={onCancel}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            Later
          </button>
          <button
            type="button"
            disabled={isSyncing}
            onClick={() => onConfirm(choices, 'local')}
            className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {isSyncing ? 'Syncing…' : 'Confirm Sync'}
          </button>
        </div>
      </div>
    </div>
  );
}
