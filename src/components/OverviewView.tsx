import { useState } from 'react';
import { ArrowRight, BookOpen, Layers } from 'lucide-react';
import {
  ActiveExamSession,
  AppView,
  ExamAttemptRecord,
  ExamDefinition,
} from '../types/exam';
import { CHAPTER_META } from '../data/chapters';
import dipHeroSpectrum from '../assets/images/dip_hero_spectrum_1798237262246.jpg';
import {
  CHAPTER_EXAMS,
  FINAL_EXAMS,
  countQuestionStats,
  getBankOverviewStats,
  resolveQuestions,
} from '../utils/examEngine';

interface OverviewViewProps {
  sectionFocus?: 'all' | 'chapters' | 'finals';
  activeSession: ActiveExamSession | null;
  history: ExamAttemptRecord[];
  onSelectExam: (exam: ExamDefinition) => void;
  onResumeSession: () => void;
  onNavigate: (view: AppView) => void;
}

export function OverviewView({
  sectionFocus = 'all',
  activeSession,
  history,
  onSelectExam,
  onResumeSession,
  onNavigate,
}: OverviewViewProps) {
  const [heroFailed, setHeroFailed] = useState(false);
  const bankStats = getBankOverviewStats();

  // Compute best score per exam id from saved history
  const bestByExam = new Map<string, number>();
  for (const attempt of history) {
    const prev = bestByExam.get(attempt.examId);
    if (prev === undefined || attempt.summary.scorePercent > prev) {
      bestByExam.set(attempt.examId, attempt.summary.scorePercent);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 py-10 sm:px-6 lg:px-8">
      {/* Hero section shown on Overview */}
      {sectionFocus === 'all' && (
        <section aria-labelledby="hero-title" className="space-y-8">
          <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
            <div className="flex flex-col justify-center space-y-5 lg:col-span-6">
              <p className="text-xs font-semibold tracking-wide text-blue-700 dark:text-blue-400">
                Chapters 2, 3, 4, 5, 6, 8, and 10
              </p>
              <h1
                id="hero-title"
                className="text-3xl font-bold leading-tight tracking-tight text-slate-900 sm:text-5xl dark:text-slate-100"
              >
                Digital Image Processing exam mastery
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-400">
                Seven full-chapter exams and three independent 90-question final module exams balancing classic professor exam patterns with deep first-principles reasoning.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {activeSession ? (
                  <button
                    type="button"
                    onClick={onResumeSession}
                    className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    Resume {activeSession.examTitle.split(':')[0]}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectExam(FINAL_EXAMS[0])}
                    className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    Start Final Exam 1
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate('analysis')}
                  className="whitespace-nowrap rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  Read Doctor Analysis
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
              {!heroFailed ? (
                <img
                  src={dipHeroSpectrum}
                  alt="Abstract technical illustration showing a grayscale pixel matrix transitioning into concentric Fourier frequency rings and intensity histograms"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroFailed(true)}
                  className="h-64 w-full object-cover sm:h-72 lg:h-full"
                />
              ) : (
                <div className="flex h-64 w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-blue-50 via-slate-100 to-slate-200 p-6 text-center lg:h-full dark:from-slate-900 dark:via-slate-800 dark:to-blue-950">
                  <Layers className="h-10 w-10 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                  <p className="font-display text-lg font-semibold text-slate-800 dark:text-slate-200">
                    Spatial to Frequency Domain Exam Bank
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* 4-column summary strip */}
          <div className="grid grid-cols-2 gap-6 border-y border-slate-200 py-6 lg:grid-cols-4 dark:border-slate-800">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Unique question bank
              </p>
              <p className="font-display mt-1 text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
                {bankStats.total}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                60 per chapter across 7 exams
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Question format split
              </p>
              <p className="font-display mt-1 text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
                {bankStats.mcqPercent}% / {bankStats.tfPercent}%
              </p>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {bankStats.mcq} MCQ · {bankStats.tf} True / False
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Exam mind balance
              </p>
              <p className="font-display mt-1 text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
                50% / 50%
              </p>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {bankStats.doctor} Doctor · {bankStats.nonDoctor} Non-Doctor
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Final module exams
              </p>
              <p className="font-display mt-1 text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
                3 × 90 Q
              </p>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                270 non-overlapping final slots
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Chapter Exams */}
      {(sectionFocus === 'all' || sectionFocus === 'chapters') && (
        <section aria-labelledby="chapters-heading" className="space-y-6">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h2
                id="chapters-heading"
                className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
              >
                Seven Chapter Exams
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Every chapter covers Knowledge (15), Misunderstanding (15), Conceptual (15), and Problem Solving (15) with exact 85% MCQ / 15% T/F and 50/50 Doctor vs Non-Doctor balance.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {CHAPTER_EXAMS.map((exam) => {
              const ch = exam.chapter!;
              const meta = CHAPTER_META[ch];
              const qs = resolveQuestions(exam.questionIds);
              const stats = countQuestionStats(qs);
              const best = bestByExam.get(exam.id);

              return (
                <div
                  key={exam.id}
                  className="flex flex-col justify-between gap-4 p-5 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      <span className="font-semibold text-blue-700 dark:text-blue-400">
                        Chapter {ch}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{stats.total} Q</span>
                      <span aria-hidden="true">·</span>
                      <span>{stats.mcq} MCQ / {stats.tf} T/F</span>
                      <span aria-hidden="true">·</span>
                      <span>{stats.doctor} Doctor / {stats.nonDoctor} Non-Doctor</span>
                      {best !== undefined && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            Best {best}%
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {meta.title}
                    </h3>
                    <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
                      {meta.summary}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectExam(exam)}
                    className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition-colors hover:border-blue-700 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:border-blue-400 dark:hover:text-blue-400"
                  >
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                    Open Chapter {ch}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3 Final DIP Module Exams */}
      {(sectionFocus === 'all' || sectionFocus === 'finals') && (
        <section aria-labelledby="finals-heading" className="space-y-6">
          <div>
            <h2
              id="finals-heading"
              className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Three Final DIP Module Exams
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Each final contains 90 completely distinct questions drawn across all 7 chapters with zero overlap between Final 1, Final 2, and Final 3 (77 MCQ / 13 T/F, 45 Doctor / 45 Non-Doctor).
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {FINAL_EXAMS.map((exam) => {
              const qs = resolveQuestions(exam.questionIds);
              const stats = countQuestionStats(qs);
              const best = bestByExam.get(exam.id);

              return (
                <article
                  key={exam.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      <span className="font-semibold text-blue-700 dark:text-blue-400">
                        Module Exam 0{exam.finalIndex}
                      </span>
                      <span>{exam.recommendedMinutes} min</span>
                    </div>

                    <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                      {exam.title}
                    </h3>

                    <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {exam.subtitle}
                    </p>

                    <div className="border-t border-slate-100 pt-3 text-xs text-slate-600 tabular-nums dark:border-slate-800 dark:text-slate-400">
                      <p>
                        {stats.mcq} MCQ ({stats.mcqPercent}%) · {stats.tf} T/F ({stats.tfPercent}%)
                      </p>
                      <p className="mt-1">
                        {stats.doctor} Doctor-Mind · {stats.nonDoctor} Non-Doctor
                      </p>
                      {best !== undefined && (
                        <p className="mt-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                          Best recorded score: {best}%
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectExam(exam)}
                    className="mt-6 inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    Launch Final {exam.finalIndex}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
