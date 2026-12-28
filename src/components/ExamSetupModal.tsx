import { useState } from 'react';
import { X } from 'lucide-react';
import { ExamDefinition, ExamMode, MindFilter, Question } from '../types/exam';
import { countQuestionStats, resolveQuestions } from '../utils/examEngine';

interface ExamSetupModalProps {
  exam: ExamDefinition;
  questionMap?: Record<string, Question>;
  onClose: () => void;
  onStart: (options: { mode: ExamMode; mindFilter: MindFilter; shuffle: boolean }) => void;
}

export function ExamSetupModal({ exam, questionMap, onClose, onStart }: ExamSetupModalProps) {
  const [mode, setMode] = useState<ExamMode>(exam.kind === 'final' ? 'exam' : 'practice');
  const [mindFilter, setMindFilter] = useState<MindFilter>('all');
  const [shuffle, setShuffle] = useState<boolean>(false);

  const allQs = resolveQuestions(exam.questionIds, questionMap);
  const hasMixedMindStyles =
    allQs.some((q) => q.mindStyle === 'doctor') &&
    allQs.some((q) => q.mindStyle === 'non-doctor');
  const effectiveMindFilter = hasMixedMindStyles ? mindFilter : 'all';
  const filteredQs =
    effectiveMindFilter === 'all' ? allQs : allQs.filter((q) => q.mindStyle === effectiveMindFilter);
  const stats = countQuestionStats(filteredQs);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exam-setup-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
              {exam.kind === 'final'
                ? 'Final Module Exam'
                : exam.kind === 'chapter'
                ? 'Chapter Exam'
                : 'Custom Exam'}
            </p>
            <h2
              id="exam-setup-title"
              className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100"
            >
              {exam.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close exam setup"
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-6 space-y-5">
          {/* Exam Mode */}
          <fieldset>
            <legend className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Session Mode
            </legend>
            <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMode('practice')}
                className={`rounded-xl border p-3.5 text-left transition-colors ${
                  mode === 'practice'
                    ? 'border-blue-700 bg-blue-50/80 dark:border-blue-500 dark:bg-blue-950/40'
                    : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/60'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Practice Mode
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Instant feedback and detailed explanation after each answer. Untimed.
                </p>
              </button>
              <button
                type="button"
                onClick={() => setMode('exam')}
                className={`rounded-xl border p-3.5 text-left transition-colors ${
                  mode === 'exam'
                    ? 'border-blue-700 bg-blue-50/80 dark:border-blue-500 dark:bg-blue-950/40'
                    : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/60'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Timed Exam Mode
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Simulates real exam conditions ({exam.recommendedMinutes} min). Results shown on submit.
                </p>
              </button>
            </div>
          </fieldset>

          {/* Question Style Filter (only shown when exam has both styles) */}
          {hasMixedMindStyles && (
            <fieldset>
              <legend className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Question Mind Style
              </legend>
              <div className="mt-2 grid grid-cols-3 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                {(
                  [
                    { id: 'all', label: 'Balanced 50/50' },
                    { id: 'doctor', label: 'Doctor-Mind' },
                    { id: 'non-doctor', label: 'Non-Doctor' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMindFilter(opt.id)}
                    className={`whitespace-nowrap rounded-lg px-2 py-2 text-xs font-semibold transition-colors ${
                      mindFilter === opt.id
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {/* Shuffle Toggle */}
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-700">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Shuffle question order
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {stats.tf > 0
                  ? 'Mixes MCQ, T/F, and cognitive categories evenly throughout.'
                  : 'Mixes question order and cognitive categories evenly throughout.'}
              </p>
            </div>
            <input
              type="checkbox"
              checked={shuffle}
              onChange={(e) => setShuffle(e.target.checked)}
              className="h-4 w-4 accent-blue-700"
            />
          </label>

          {/* Clean unboxed summary line */}
          <div className="border-t border-slate-200 pt-4 text-xs text-slate-600 tabular-nums dark:border-slate-800 dark:text-slate-400">
            <span>{stats.total} questions</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>{stats.mcq} MCQ ({stats.mcqPercent}%)</span>
            {stats.tf > 0 && (
              <>
                <span className="mx-2" aria-hidden="true">·</span>
                <span>{stats.tf} T/F ({stats.tfPercent}%)</span>
              </>
            )}
            {stats.doctor > 0 && stats.nonDoctor > 0 && (
              <>
                <span className="mx-2" aria-hidden="true">·</span>
                <span>{stats.doctor} Doctor / {stats.nonDoctor} Non-Doctor</span>
              </>
            )}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onStart({ mode, mindFilter: effectiveMindFilter, shuffle })}
            className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            Start Session
          </button>
        </div>
      </div>
    </div>
  );
}
