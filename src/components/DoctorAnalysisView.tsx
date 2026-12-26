import { ExamAttemptRecord } from '../types/exam';
import {
  ANALYSIS_DISCLAIMER,
  COGNITIVE_CATEGORY_GUIDE,
  COMMON_EXAM_TRAPS,
  DOCTOR_STYLE_TRAITS,
} from '../data/doctorAnalysis';
import { CHAPTER_META, CHAPTER_ORDER, QUESTIONS_BY_CHAPTER } from '../data/chapters';
import { FINAL_EXAMS, countQuestionStats, resolveQuestions } from '../utils/examEngine';

interface DoctorAnalysisViewProps {
  history: ExamAttemptRecord[];
}

export function DoctorAnalysisView({ history }: DoctorAnalysisViewProps) {
  // Aggregate user accuracy on Doctor vs Non-Doctor from completed attempts
  let docCorrect = 0;
  let docTotal = 0;
  let nonDocCorrect = 0;
  let nonDocTotal = 0;

  for (const att of history) {
    for (const row of att.summary.byMindStyle) {
      if (row.key === 'doctor') {
        docCorrect += row.correct;
        docTotal += row.total;
      } else if (row.key === 'non-doctor') {
        nonDocCorrect += row.correct;
        nonDocTotal += row.total;
      }
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-10 sm:px-6 lg:px-8">
      <header className="space-y-3">
        <p className="text-xs font-semibold tracking-wide text-blue-700 dark:text-blue-400">
          Exam Pattern Blueprint
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-100">
          Doctor-Mind vs Non-Doctor Question Analysis
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {ANALYSIS_DISCLAIMER}
        </p>
      </header>

      {/* Personal accuracy strip if history exists */}
      {history.length > 0 && (
        <section className="grid grid-cols-1 gap-6 rounded-2xl border border-slate-200 bg-white p-6 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Your Cumulative Doctor-Mind Accuracy
            </p>
            <p className="font-display mt-1 text-3xl font-bold text-blue-700 tabular-nums dark:text-blue-400">
              {docTotal > 0 ? `${Math.round((docCorrect / docTotal) * 1000) / 10}%` : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {docCorrect} correct out of {docTotal} attempted questions
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Your Cumulative Non-Doctor Accuracy
            </p>
            <p className="font-display mt-1 text-3xl font-bold text-teal-700 tabular-nums dark:text-teal-400">
              {nonDocTotal > 0 ? `${Math.round((nonDocCorrect / nonDocTotal) * 1000) / 10}%` : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {nonDocCorrect} correct out of {nonDocTotal} attempted questions
            </p>
          </div>
        </section>
      )}

      {/* Side-by-side trait comparison table */}
      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          How Both Question Styles Differ
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <th className="px-5 py-3.5">Dimension</th>
                <th className="px-5 py-3.5 text-blue-700 dark:text-blue-400">Doctor-Mind Style (50%)</th>
                <th className="px-5 py-3.5 text-teal-700 dark:text-teal-400">Non-Doctor Style (50%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {DOCTOR_STYLE_TRAITS.map((row) => (
                <tr key={row.dimension}>
                  <td className="px-5 py-4 font-semibold text-slate-900 align-top dark:text-slate-100">
                    {row.dimension}
                  </td>
                  <td className="px-5 py-4 text-slate-600 align-top leading-relaxed dark:text-slate-300">
                    {row.doctorMind}
                  </td>
                  <td className="px-5 py-4 text-slate-600 align-top leading-relaxed dark:text-slate-300">
                    {row.nonDoctorMind}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Four Cognitive Categories */}
      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Four-Dimension Cognitive Coverage
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {COGNITIVE_CATEGORY_GUIDE.map((item) => (
            <div
              key={item.key}
              className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {item.title}
              </h3>
              <p className="mt-2 text-xs font-medium text-blue-700 tabular-nums dark:text-blue-400">
                15 questions per chapter · 105 total
              </p>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* High-Frequency Exam Traps */}
      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Recurring DIP Exam Traps & Fixes
        </h2>
        <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {COMMON_EXAM_TRAPS.map((trap) => (
            <div key={trap.title} className="grid grid-cols-1 gap-3 p-5 md:grid-cols-12">
              <div className="md:col-span-4">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {trap.chapters}
                </p>
                <h3 className="mt-0.5 text-base font-semibold text-slate-900 dark:text-slate-100">
                  {trap.title}
                </h3>
              </div>
              <p className="text-sm text-slate-600 md:col-span-4 dark:text-slate-400">
                <span className="font-semibold text-slate-800 dark:text-slate-200">Trap: </span>
                {trap.howItAppears}
              </p>
              <p className="text-sm text-slate-600 md:col-span-4 dark:text-slate-400">
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">Fix: </span>
                {trap.howToAvoid}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Verified Question Bank Matrix */}
      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Verified Question Distribution Matrix
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <th className="px-4 py-3">Exam</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">MCQ</th>
                <th className="px-4 py-3 text-right">T/F</th>
                <th className="px-4 py-3 text-right">Doctor</th>
                <th className="px-4 py-3 text-right">Non-Doctor</th>
                <th className="px-4 py-3 text-right">Format Ratio</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {CHAPTER_ORDER.map((ch) => {
                const s = countQuestionStats(QUESTIONS_BY_CHAPTER[ch]);
                return (
                  <tr key={ch}>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                      Ch {ch}: {CHAPTER_META[ch].shortTitle}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{s.total}</td>
                    <td className="px-4 py-3 text-right font-mono">{s.mcq}</td>
                    <td className="px-4 py-3 text-right font-mono">{s.tf}</td>
                    <td className="px-4 py-3 text-right font-mono">{s.doctor}</td>
                    <td className="px-4 py-3 text-right font-mono">{s.nonDoctor}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-500 dark:text-slate-400">
                      {s.mcqPercent}% / {s.tfPercent}%
                    </td>
                  </tr>
                );
              })}
              {FINAL_EXAMS.map((fe) => {
                const s = countQuestionStats(resolveQuestions(fe.questionIds));
                return (
                  <tr key={fe.id} className="bg-slate-50/70 dark:bg-slate-950/60">
                    <td className="px-4 py-3 font-semibold text-blue-800 dark:text-blue-400">
                      {fe.title}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">{s.total}</td>
                    <td className="px-4 py-3 text-right font-mono">{s.mcq}</td>
                    <td className="px-4 py-3 text-right font-mono">{s.tf}</td>
                    <td className="px-4 py-3 text-right font-mono">{s.doctor}</td>
                    <td className="px-4 py-3 text-right font-mono">{s.nonDoctor}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-500 dark:text-slate-400">
                      {s.mcqPercent}% / {s.tfPercent}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
