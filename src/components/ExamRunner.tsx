import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  XCircle,
} from 'lucide-react';
import { ActiveExamSession, Question } from '../types/exam';
import {
  CATEGORY_LABELS,
  MIND_LABELS,
  formatDuration,
  resolveQuestions,
} from '../utils/examEngine';
import { QuestionDiagram } from './QuestionDiagram';
import { formatTranslation, useLanguage } from '../i18n/LanguageContext';

interface ExamRunnerProps {
  session: ActiveExamSession;
  questionMap?: Record<string, Question>;
  onUpdateSession: (updated: ActiveExamSession) => void;
  onSubmit: (finalSession: ActiveExamSession) => void;
  onExit: () => void;
  onDiscardSession?: () => void;
}

type PaletteFilter = 'all' | 'unanswered' | 'flagged';

export function ExamRunner({
  session,
  questionMap,
  onUpdateSession,
  onSubmit,
  onExit,
  onDiscardSession,
}: ExamRunnerProps) {
  const { t } = useLanguage();
  const [paletteFilter, setPaletteFilter] = useState<PaletteFilter>('all');
  const [confirmSubmit, setConfirmSubmit] = useState(false);

  const questions = resolveQuestions(session.questionIds, questionMap);
  const total = questions.length;
  const safeIndex = Math.min(Math.max(0, session.currentIndex), total - 1);
  const question = questions[safeIndex];
  const selectedOption = question ? session.answers[question.id] : undefined;
  const isFlagged = question ? session.flaggedIds.includes(question.id) : false;
  const answeredCount = questions.filter((q) => session.answers[q.id] !== undefined).length;
  const showInstantFeedback = session.mode === 'practice' && selectedOption !== undefined;

  // Timer tick every second
  useEffect(() => {
    const id = window.setInterval(() => {
      onUpdateSession({
        ...session,
        elapsedSeconds: session.elapsedSeconds + 1,
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [session, onUpdateSession]);

  // Auto-submit when timed exam hits limit
  useEffect(() => {
    if (
      session.mode === 'exam' &&
      session.timeLimitSeconds !== null &&
      session.elapsedSeconds >= session.timeLimitSeconds
    ) {
      onSubmit(session);
    }
  }, [session, onSubmit]);

  const handleSelectOption = (optionIndex: number) => {
    if (!question) return;
    if (session.mode === 'practice' && session.answers[question.id] !== undefined) {
      // Lock selection in practice mode after feedback is revealed so user sees true first-try accuracy
      return;
    }
    onUpdateSession({
      ...session,
      answers: { ...session.answers, [question.id]: optionIndex },
    });
  };

  const handleToggleFlag = () => {
    if (!question) return;
    const exists = session.flaggedIds.includes(question.id);
    onUpdateSession({
      ...session,
      flaggedIds: exists
        ? session.flaggedIds.filter((fid) => fid !== question.id)
        : [...session.flaggedIds, question.id],
    });
  };

  const goToIndex = (index: number) => {
    const clamped = Math.min(Math.max(0, index), total - 1);
    onUpdateSession({ ...session, currentIndex: clamped });
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (confirmSubmit) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      const k = e.key.toLowerCase();
      if (k === 'arrowright') goToIndex(safeIndex + 1);
      else if (k === 'arrowleft') goToIndex(safeIndex - 1);
      else if (k === 'f') handleToggleFlag();
      else if (question) {
        if (question.format === 'mcq') {
          const map: Record<string, number> = { a: 0, b: 1, c: 2, d: 3, '1': 0, '2': 1, '3': 2, '4': 3 };
          if (k in map) handleSelectOption(map[k]);
        } else {
          if (k === 't' || k === '1') handleSelectOption(0);
          if (k === 'r' || k === '2') handleSelectOption(1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!question) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-slate-600 dark:text-slate-400">{t('noQuestionsAvailable')}</p>
        <button
          type="button"
          onClick={() => {
            if (onDiscardSession) onDiscardSession();
            onExit();
          }}
          className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          {t('clearAndBackOverview')}
        </button>
      </div>
    );
  }

  const remainingSeconds =
    session.timeLimitSeconds !== null
      ? Math.max(0, session.timeLimitSeconds - session.elapsedSeconds)
      : null;

  const filteredPalette = questions
    .map((q, idx) => ({ q, idx }))
    .filter(({ q }) => {
      if (paletteFilter === 'unanswered') return session.answers[q.id] === undefined;
      if (paletteFilter === 'flagged') return session.flaggedIds.includes(q.id);
      return true;
    });

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Compact Session Bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={onExit}
              className="font-medium text-blue-700 hover:underline dark:text-blue-400"
            >
              {t('saveAndExit')}
            </button>
            <span aria-hidden="true">·</span>
            <span>{session.mode === 'practice' ? t('practiceMode') : t('timedExamMode')}</span>
            {session.mindFilter !== 'all' && (
              <>
                <span aria-hidden="true">·</span>
                <span>{session.mindFilter === 'doctor' ? t('doctorMindOnly') : t('nonDoctorOnly')}</span>
              </>
            )}
          </div>
          <h1 className="mt-1 truncate text-xl font-bold text-slate-900 dark:text-slate-100">
            {session.examTitle}
          </h1>
        </div>

        <div className="flex items-center gap-4 text-sm tabular-nums">
          <span dir="ltr" className="inline-flex items-center gap-1.5 font-mono text-slate-700 dark:text-slate-300">
            <Clock className="h-4 w-4 text-slate-500" aria-hidden="true" />
            {remainingSeconds !== null ? formatDuration(remainingSeconds) : formatDuration(session.elapsedSeconds)}
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            {formatTranslation(t('answeredCount'), { answered: answeredCount, total })}
          </span>
          <button
            type="button"
            onClick={() => setConfirmSubmit(true)}
            className="shrink-0 whitespace-nowrap rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {t('submitExam')}
          </button>
        </div>
      </div>

      {/* Main 2-column exam layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Question Stage */}
        <section
          aria-label={`Question ${safeIndex + 1} of ${total}`}
          className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900"
        >
          {/* Question metadata line (zero pills!) */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 tabular-nums dark:text-slate-400">
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                {formatTranslation(t('questionOfTotal'), { current: safeIndex + 1, total })}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {question.chapter !== undefined
                  ? formatTranslation(t('chShort'), { num: question.chapter })
                  : question.topic}
              </span>
              <span aria-hidden="true">·</span>
              <span>{question.format === 'mcq' ? t('mcqShort') : t('tfShort')}</span>
              <span aria-hidden="true">·</span>
              <span>{CATEGORY_LABELS[question.category]}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  question.mindStyle === 'doctor'
                    ? 'font-semibold text-blue-700 dark:text-blue-400'
                    : 'font-semibold text-teal-700 dark:text-teal-400'
                }
              >
                {MIND_LABELS[question.mindStyle]}
              </span>
            </div>

            <button
              type="button"
              onClick={handleToggleFlag}
              aria-pressed={isFlagged}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                isFlagged
                  ? 'border-amber-500 bg-amber-50 text-amber-800 dark:border-amber-600 dark:bg-amber-950/50 dark:text-amber-300'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              {isFlagged ? t('flaggedQuestion') : t('flagQuestion')}
            </button>
          </div>

          <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
            {formatTranslation(t('topicLabel'), { topic: question.topic })}
          </p>

          <h2 className="mt-3 font-sans text-lg font-medium leading-relaxed text-slate-900 dark:text-slate-100">
            {question.stem}
          </h2>

          {question.diagram && <QuestionDiagram diagram={question.diagram} />}

          {/* Answer choices */}
          <div className="mt-6 space-y-3" role="radiogroup" aria-label="Answer choices">
            {question.options.map((opt, idx) => {
              const letter = question.format === 'mcq' ? ['A', 'B', 'C', 'D'][idx] : idx === 0 ? 'T' : 'F';
              const isSelected = selectedOption === idx;
              const isCorrectOption = idx === question.correctIndex;

              let rowClass =
                'border-slate-200 bg-white hover:border-blue-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:hover:border-blue-500 dark:hover:bg-slate-800/60';
              let stateText: string | null = null;

              if (showInstantFeedback) {
                if (isCorrectOption) {
                  rowClass =
                    'border-emerald-600 bg-emerald-50/70 dark:border-emerald-500 dark:bg-emerald-950/40';
                  stateText = t('correctChoice');
                } else if (isSelected && !isCorrectOption) {
                  rowClass =
                    'border-red-600 bg-red-50/70 dark:border-red-500 dark:bg-red-950/40';
                  stateText = t('yourChoice');
                } else {
                  rowClass = 'border-slate-200 bg-slate-50/60 opacity-75 dark:border-slate-800 dark:bg-slate-950/50';
                }
              } else if (isSelected) {
                rowClass =
                  'border-blue-700 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/40';
              }

              return (
                <button
                  key={`${question.id}-opt-${idx}`}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => handleSelectOption(idx)}
                  className={`flex min-h-12 w-full items-start gap-3 rounded-xl border px-4 py-3 text-start transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${rowClass}`}
                >
                  <span
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold ${
                      showInstantFeedback && isCorrectOption
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : showInstantFeedback && isSelected && !isCorrectOption
                        ? 'border-red-600 bg-red-600 text-white'
                        : isSelected
                        ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-500 dark:bg-blue-500'
                        : 'border-slate-300 text-slate-600 dark:border-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {letter}
                  </span>
                  <span className="flex-1 text-sm leading-relaxed text-slate-900 dark:text-slate-100">
                    {opt}
                  </span>
                  {stateText && (
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold ${
                        isCorrectOption
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {isCorrectOption ? (
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                      )}
                      {stateText}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Instant Feedback Explanation (Practice mode) */}
          {showInstantFeedback && (
            <div
              role="status"
              className={`mt-6 rounded-xl border p-4 text-sm ${
                selectedOption === question.correctIndex
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100'
                  : 'border-red-200 bg-red-50/70 text-red-950 dark:border-red-900 dark:bg-red-950/30 dark:text-red-100'
              }`}
            >
              <p className="flex items-center gap-2 font-semibold">
                {selectedOption === question.correctIndex ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                    {t('correctAnswerBanner')}
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-4 w-4 text-red-700 dark:text-red-400" aria-hidden="true" />
                    {t('incorrectAnswerBanner')}
                  </>
                )}
              </p>
              <p className="mt-2 leading-relaxed">{question.explanation}</p>
              {question.examTip && (
                <p className="mt-2 border-t border-current/15 pt-2 text-xs font-medium">
                  {t('examTipLabel')}: {question.examTip}
                </p>
              )}
            </div>
          )}

          {/* Previous / Next Controls */}
          <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5 dark:border-slate-800">
            <button
              type="button"
              disabled={safeIndex === 0}
              onClick={() => goToIndex(safeIndex - 1)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
              {t('previousQuestion')}
            </button>

            <span className="hidden text-xs text-slate-400 sm:inline">
              {t('keyboardHints')}
            </span>

            {safeIndex < total - 1 ? (
              <button
                type="button"
                onClick={() => goToIndex(safeIndex + 1)}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {t('nextQuestion')}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmSubmit(true)}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                {t('finishAndSubmit')}
              </button>
            )}
          </div>
        </section>

        {/* Right Sticky Question Navigator Palette */}
        <aside
          aria-label={t('questionPalette')}
          className="h-fit rounded-2xl border border-slate-200 bg-white p-5 lg:sticky lg:top-20 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t('questionPalette')}
            </h2>
            <span dir="ltr" className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {Math.round((answeredCount / total) * 100)}%
            </span>
          </div>

          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-blue-700 transition-[width] dark:bg-blue-500"
              style={{ width: `${(answeredCount / total) * 100}%` }}
            />
          </div>

          {/* Filter segmented control */}
          <div className="mt-4 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                { id: 'all', label: formatTranslation(t('allCount'), { count: total }) },
                { id: 'unanswered', label: formatTranslation(t('leftCount'), { count: total - answeredCount }) },
                { id: 'flagged', label: formatTranslation(t('flagCount'), { count: session.flaggedIds.length }) },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setPaletteFilter(f.id)}
                className={`whitespace-nowrap rounded-md px-1.5 py-1.5 text-[11px] font-semibold tabular-nums transition-colors ${
                  paletteFilter === f.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="mt-4 grid max-h-[430px] grid-cols-6 gap-1.5 overflow-y-auto pb-1 pe-1 sm:grid-cols-9 lg:grid-cols-6">
            {filteredPalette.map(({ q, idx }) => {
              const ans = session.answers[q.id];
              const isCurr = idx === safeIndex;
              const isFl = session.flaggedIds.includes(q.id);
              const isPracRight =
                session.mode === 'practice' && ans !== undefined && ans === q.correctIndex;
              const isPracWrong =
                session.mode === 'practice' && ans !== undefined && ans !== q.correctIndex;

              let cls =
                'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300';
              if (isCurr) {
                cls =
                  'border-blue-700 bg-blue-700 text-white dark:border-blue-500 dark:bg-blue-500';
              } else if (isPracRight) {
                cls =
                  'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300';
              } else if (isPracWrong) {
                cls =
                  'border-red-600 bg-red-50 text-red-800 dark:border-red-600 dark:bg-red-950/60 dark:text-red-300';
              } else if (ans !== undefined) {
                cls =
                  'border-blue-300 bg-blue-50 text-blue-900 dark:border-blue-700 dark:bg-blue-950/60 dark:text-blue-200';
              }

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => goToIndex(idx)}
                  aria-label={`Go to question ${idx + 1}${isFl ? ', flagged' : ''}${ans !== undefined ? ', answered' : ', unanswered'}`}
                  className={`relative flex h-9 items-center justify-center rounded-md border font-mono text-xs font-semibold tabular-nums transition-colors ${cls}`}
                >
                  {idx + 1}
                  {isFl && (
                    <span
                      aria-hidden="true"
                      className="absolute end-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-amber-500"
                    />
                  )}
                </button>
              );
            })}
            {filteredPalette.length === 0 && (
              <p className="col-span-full py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                {t('noQuestionsMatchFilter')}
              </p>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>{t('legendAnswered')}</span>
            <span>{t('legendFlagged')}</span>
            {session.mode === 'practice' && <span>{t('legendGraded')}</span>}
          </div>
        </aside>
      </div>

      {/* Submit Confirmation Modal */}
      {confirmSubmit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-dialog-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h2
              id="submit-dialog-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-100"
            >
              {formatTranslation(t('submitExamTitle'), { title: session.examTitle })}
            </h2>
            <p className="mt-2 text-sm text-slate-600 tabular-nums dark:text-slate-400">
              {formatTranslation(t('submitExamSummary'), { answered: answeredCount, total })}
              {total - answeredCount > 0
                ? formatTranslation(t('submitUnansweredSuffix'), { count: total - answeredCount })
                : ''}
              .
              {session.flaggedIds.length > 0
                ? formatTranslation(t('submitFlaggedSuffix'), { count: session.flaggedIds.length })
                : ''}
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmSubmit(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {t('keepReviewing')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmSubmit(false);
                  onSubmit(session);
                }}
                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {t('confirmSubmit')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
