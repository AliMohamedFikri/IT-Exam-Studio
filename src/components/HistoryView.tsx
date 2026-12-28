import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { ExamAttemptRecord, Subject } from '../types/exam';
import { formatDuration } from '../utils/examEngine';
import { formatTranslation, useLanguage } from '../i18n/LanguageContext';

interface HistoryViewProps {
  history: ExamAttemptRecord[];
  subjects?: Subject[];
  onInspectAttempt: (attempt: ExamAttemptRecord) => void;
  onClearHistory: () => void;
  onBrowseExams: () => void;
}

export function HistoryView({
  history,
  subjects = [],
  onInspectAttempt,
  onClearHistory,
  onBrowseExams,
}: HistoryViewProps) {
  const { t } = useLanguage();
  const [confirmClear, setConfirmClear] = useState(false);
  const [subjectFilter, setSubjectFilter] = useState<string>('all');

  const visibleHistory =
    subjectFilter === 'all'
      ? history
      : history.filter((att) => att.subjectId === subjectFilter);

  const subjectLabelSet = new Map<string, string>();
  for (const s of subjects) subjectLabelSet.set(s.id, s.name);
  for (const att of history) {
    if (att.subjectId && !subjectLabelSet.has(att.subjectId)) {
      subjectLabelSet.set(att.subjectId, att.subjectName ?? t('unknownSubject'));
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t('historyTitle')}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t('historyDesc')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {subjectLabelSet.size > 0 && (
            <select
              aria-label={t('filterHistoryAria')}
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="all">{formatTranslation(t('allSubjectsCount'), { count: history.length })}</option>
              {Array.from(subjectLabelSet.entries()).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          )}

          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3.5 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 dark:border-red-900/70 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t('clearHistory')}
            </button>
          )}
        </div>
      </div>

      {visibleHistory.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {history.length === 0 ? t('historyEmptyTitle') : t('noMatchingHistory')}
          </p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {t('historyEmptyDesc')}
          </p>
          <button
            type="button"
            onClick={onBrowseExams}
            className="mt-5 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {t('browseSubjects')}
          </button>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {visibleHistory.map((att) => (
            <div
              key={att.id}
              className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  {att.subjectName && (
                    <>
                      <span className="font-semibold text-blue-700 dark:text-blue-400">
                        {att.subjectName}
                      </span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span dir="ltr">{new Date(att.completedAt).toLocaleString()}</span>
                  <span aria-hidden="true">·</span>
                  <span>{att.mode === 'practice' ? t('modePractice') : t('timedExam')}</span>
                  <span aria-hidden="true">·</span>
                  <span dir="ltr">{formatDuration(att.durationSeconds)}</span>
                </div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {att.examTitle}
                </h2>
                <p className="text-xs text-slate-600 tabular-nums dark:text-slate-400">
                  {formatTranslation(t('correctRatio'), {
                    correct: att.summary.correctCount,
                    total: att.summary.totalQuestions,
                  })}
                  {att.summary.byMindStyle.map((m) => (
                    <span key={m.key}>
                      {' · '}
                      {m.key === 'doctor' ? t('filterDoctor') : t('filterNonDoctor')}{' '}
                      <span dir="ltr">{m.accuracy}%</span>
                    </span>
                  ))}
                </p>
              </div>

              <div className="flex items-center gap-4">
                <span dir="ltr" className="font-display text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
                  {att.summary.scorePercent}%
                </span>
                <button
                  type="button"
                  onClick={() => onInspectAttempt(att)}
                  className="whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition-colors hover:border-blue-700 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:border-blue-400 dark:hover:text-blue-400"
                >
                  {t('inspectBtn')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {confirmClear && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-history-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h2
              id="clear-history-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-100"
            >
              {t('clearHistoryTitle')}
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {t('clearHistoryDesc')}
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearHistory();
                  setConfirmClear(false);
                }}
                className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 dark:bg-red-600 dark:hover:bg-red-500"
              >
                {t('deleteAll')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
