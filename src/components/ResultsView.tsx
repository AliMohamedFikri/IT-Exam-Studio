import { useState } from 'react';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { BreakdownRow, ExamAttemptRecord, Question } from '../types/exam';
import {
  CATEGORY_LABELS,
  MIND_LABELS,
  formatDuration,
  resolveQuestions,
} from '../utils/examEngine';
import { QuestionDiagram } from './QuestionDiagram';
import { formatTranslation, useLanguage } from '../i18n/LanguageContext';

interface ResultsViewProps {
  attempt: ExamAttemptRecord;
  questionMap?: Record<string, Question>;
  onRetakeMissed: (missedIds: string[], title: string) => void;
  onBackToOverview: () => void;
}

type ReviewFilter = 'all' | 'missed' | 'flagged' | 'doctor' | 'non-doctor';

function BreakdownSection({ title, rows }: { title: string; rows: BreakdownRow[] }) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{title}</h3>
      <div className="space-y-3">
        {rows.map((row) => (
          <div key={row.key} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
              <span className="font-medium text-slate-700 dark:text-slate-300">{row.label}</span>
              <span dir="ltr" className="font-mono text-slate-600 dark:text-slate-400">
                {row.correct}/{row.total} ({row.accuracy}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className={`h-full rounded-full ${
                  row.accuracy >= 75
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : row.accuracy >= 50
                    ? 'bg-amber-600 dark:bg-amber-500'
                    : 'bg-red-600 dark:bg-red-500'
                }`}
                style={{ width: `${row.accuracy}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ResultsView({
  attempt,
  questionMap,
  onRetakeMissed,
  onBackToOverview,
}: ResultsViewProps) {
  const { t } = useLanguage();
  const [filter, setFilter] = useState<ReviewFilter>('missed');
  const { summary } = attempt;
  const allQs = resolveQuestions(attempt.questionIds, questionMap);

  const visibleQs = allQs.filter((q) => {
    const selected = attempt.answers[q.id];
    const isCorrect = selected === q.correctIndex;
    if (filter === 'missed') return !isCorrect;
    if (filter === 'flagged') return attempt.flaggedIds.includes(q.id);
    if (filter === 'doctor') return q.mindStyle === 'doctor';
    if (filter === 'non-doctor') return q.mindStyle === 'non-doctor';
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      {/* Header score summary */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
              {t('resultsTitle')} · {attempt.mode === 'practice' ? t('practiceMode') : t('timedExamMode')}
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {attempt.examTitle}
            </h1>
            <p className="text-sm text-slate-600 tabular-nums dark:text-slate-400">
              {formatTranslation(t('durationSummary'), {
                duration: formatDuration(attempt.durationSeconds),
                correct: summary.correctCount,
                incorrect: summary.incorrectCount,
                unanswered: summary.unansweredCount,
              })}
            </p>
          </div>

          <div className="flex flex-col items-start md:items-end">
            <span dir="ltr" className="font-display text-5xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
              {summary.scorePercent}%
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {summary.scorePercent >= 85
                ? t('strongMastery')
                : summary.scorePercent >= 70
                ? t('solidPass')
                : t('needsReview')}
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
          {summary.missedIds.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onRetakeMissed(
                  summary.missedIds,
                  formatTranslation(t('missedReviewPrefix'), { title: attempt.examTitle }),
                )
              }
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {formatTranslation(t('retakeMissedCount'), { count: summary.missedIds.length })}
            </button>
          )}
          <button
            type="button"
            onClick={onBackToOverview}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            {t('backToExams')}
          </button>
        </div>
      </section>

      {/* Multi-dimensional diagnostics */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <BreakdownSection title={t('mindStyleComparison')} rows={summary.byMindStyle} />
          <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
            <BreakdownSection title={t('formatBreakdown')} rows={summary.byFormat} />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <BreakdownSection title={t('categoryBreakdown')} rows={summary.byCategory} />
        </div>
      </section>

      {summary.byChapter.length > 1 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <BreakdownSection title={t('chapterPerformance')} rows={summary.byChapter} />
        </section>
      )}

      {/* Question-by-question review */}
      <section className="space-y-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {t('questionReview')}
          </h2>
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                { id: 'missed', label: formatTranslation(t('missedCount'), { count: summary.missedIds.length }) },
                { id: 'all', label: formatTranslation(t('allCount'), { count: allQs.length }) },
                { id: 'flagged', label: formatTranslation(t('flaggedCount'), { count: attempt.flaggedIds.length }) },
                { id: 'doctor', label: t('filterDoctor') },
                { id: 'non-doctor', label: t('filterNonDoctor') },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold tabular-nums transition-colors ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {visibleQs.map((q) => {
            const selected = attempt.answers[q.id];
            const isCorrect = selected === q.correctIndex;
            const labelLetter = (i: number) =>
              q.format === 'mcq' ? ['A', 'B', 'C', 'D'][i] : i === 0 ? t('trueLabel') : t('falseLabel');

            return (
              <article
                key={q.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {q.chapter !== undefined
                        ? formatTranslation(t('chShort'), { num: q.chapter })
                        : attempt.subjectName ?? t('customExamLabel')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{q.topic}</span>
                    <span aria-hidden="true">·</span>
                    <span>{CATEGORY_LABELS[q.category]}</span>
                    <span aria-hidden="true">·</span>
                    <span className={q.mindStyle === 'doctor' ? 'text-blue-700 dark:text-blue-400' : 'text-teal-700 dark:text-teal-400'}>
                      {MIND_LABELS[q.mindStyle]}
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      isCorrect
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {isCorrect ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        {t('correctLabel')}
                      </>
                    ) : (
                      <>
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        {selected === undefined ? t('unansweredLabel') : t('incorrectLabel')}
                      </>
                    )}
                  </span>
                </div>

                <p className="mt-3 text-base font-medium leading-relaxed text-slate-900 dark:text-slate-100">
                  {q.stem}
                </p>

                {q.diagram && <QuestionDiagram diagram={q.diagram} />}

                <div className="mt-4 space-y-1.5 text-sm">
                  {selected !== undefined && !isCorrect && (
                    <p className="text-red-700 dark:text-red-400">
                      {t('yourAnswer')}: <span className="font-medium">{labelLetter(selected)} — {q.options[selected]}</span>
                    </p>
                  )}
                  <p className="text-emerald-800 dark:text-emerald-400">
                    {t('correctAnswer')}: <span className="font-semibold">{labelLetter(q.correctIndex)} — {q.options[q.correctIndex]}</span>
                  </p>
                </div>

                <p className="mt-3 border-t border-slate-100 pt-3 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
                  {q.explanation}
                </p>
              </article>
            );
          })}

          {visibleQs.length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              {t('noReviewMatch')}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
