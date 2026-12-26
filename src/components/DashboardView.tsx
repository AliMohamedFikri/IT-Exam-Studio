import { useState } from 'react';
import { ArrowRight, BookOpen, Layers, Plus } from 'lucide-react';
import { ActiveExamSession, ExamAttemptRecord, WorkspaceState } from '../types/exam';
import dipHeroSpectrum from '../assets/images/dip_hero_spectrum_1798237262246.jpg';
import {
  DIP_SUBJECT_ID,
  getAllExams,
  getAllQuestionsMap,
  getSemestersByGrade,
  getSortedGrades,
  getSubjectExams,
  getSubjectPath,
  getSubjectsBySemester,
} from '../utils/workspaceStore';

interface DashboardViewProps {
  workspace: WorkspaceState;
  history: ExamAttemptRecord[];
  activeSession: ActiveExamSession | null;
  onOpenSubject: (subjectId: string) => void;
  onAddSubject: (semesterId?: string) => void;
  onResumeSession: () => void;
  onOpenPool: () => void;
  onOpenSettings: () => void;
}

export function DashboardView({
  workspace,
  history,
  activeSession,
  onOpenSubject,
  onAddSubject,
  onResumeSession,
  onOpenPool,
  onOpenSettings,
}: DashboardViewProps) {
  const [heroFailed, setHeroFailed] = useState(false);

  const grades = getSortedGrades(workspace);
  const allExams = getAllExams(workspace);
  const allQuestionsCount = Object.keys(getAllQuestionsMap(workspace)).length;
  const dipPath = getSubjectPath(workspace, DIP_SUBJECT_ID);

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6 lg:px-8">
      {/* Studio Hero */}
      <section aria-labelledby="studio-hero-title" className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-center space-y-4 lg:col-span-7">
          <p className="text-xs font-semibold tracking-wide text-blue-700 dark:text-blue-400">
            4 Grades · 8 Semesters · Cloud Sync & Global Pool
          </p>
          <h1
            id="studio-hero-title"
            className="text-3xl font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl dark:text-slate-100"
          >
            IT Exam Studio
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-400">
            Organize subjects by Grade and Semester, build or smart-paste AI-generated exams in seconds, edit questions directly inside each exam, and compare scores or share subjects through the Global Pool.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {activeSession ? (
              <button
                type="button"
                onClick={onResumeSession}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Resume {activeSession.examTitle.split(':')[0]}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : dipPath.subject ? (
              <button
                type="button"
                onClick={() => onOpenSubject(DIP_SUBJECT_ID)}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Open DIP ({dipPath.grade?.name} · {dipPath.semester?.name})
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => onAddSubject()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New Subject
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          {!heroFailed ? (
            <img
              src={dipHeroSpectrum}
              alt="Abstract technical illustration representing computer science and image processing exam preparation"
              referrerPolicy="no-referrer"
              onError={() => setHeroFailed(true)}
              className="h-52 w-full object-cover lg:h-full"
            />
          ) : (
            <div className="flex h-52 w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-blue-50 via-slate-100 to-slate-200 p-6 text-center lg:h-full dark:from-slate-900 dark:via-slate-800 dark:to-blue-950">
              <Layers className="h-8 w-8 text-blue-700 dark:text-blue-400" aria-hidden="true" />
              <p className="font-display text-base font-semibold text-slate-800 dark:text-slate-200">
                Multi-Subject Exam Studio
              </p>
            </div>
          )}
        </div>
      </section>

      {/* 4-column studio stats strip */}
      <section className="grid grid-cols-2 gap-6 border-y border-slate-200 py-5 lg:grid-cols-4 dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Subjects</p>
          <p className="font-display mt-1 text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {workspace.subjects.length}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {workspace.grades.length} grades · {workspace.semesters.length} semesters
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Exams ready</p>
          <p className="font-display mt-1 text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {allExams.length}
          </p>
          <button
            type="button"
            onClick={onOpenPool}
            className="mt-0.5 text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
          >
            Browse Global Pool
          </button>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total questions</p>
          <p className="font-display mt-1 text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {allQuestionsCount}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            Edited inside each exam
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Attempts saved</p>
          <p className="font-display mt-1 text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {history.length}
          </p>
          <button
            type="button"
            onClick={onOpenSettings}
            className="mt-0.5 text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
          >
            Sync & Backup Settings
          </button>
        </div>
      </section>

      {/* Dynamic Grade & Semester Grid */}
      <section aria-labelledby="academic-overview-title" className="space-y-5">
        <div>
          <h2
            id="academic-overview-title"
            className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
          >
            Academic Curriculum
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Open any subject to launch exams, edit or delete exams, copy AI prompts, or view analysis.
          </p>
        </div>

        <div className="space-y-6">
          {grades.map((grade) => {
            const semesters = getSemestersByGrade(workspace, grade.id);
            return (
              <div
                key={grade.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {grade.name}
                  </h3>
                </div>
                <div className="grid grid-cols-1 divide-y divide-slate-200 md:grid-cols-2 md:divide-x md:divide-y-0 dark:divide-slate-800">
                  {semesters.map((sem) => {
                    const subjects = getSubjectsBySemester(workspace, sem.id);
                    return (
                      <div key={sem.id} className="flex flex-col justify-between gap-3 p-5">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                              {sem.name}
                            </h4>
                            <button
                              type="button"
                              onClick={() => onAddSubject(sem.id)}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              Add Subject
                            </button>
                          </div>

                          {subjects.length > 0 ? (
                            <div className="space-y-2">
                              {subjects.map((sub) => {
                                const subExams = getSubjectExams(workspace, sub.id);
                                const uniqueQCount = new Set(subExams.flatMap((e) => e.questionIds)).size;
                                return (
                                  <button
                                    key={sub.id}
                                    type="button"
                                    onClick={() => onOpenSubject(sub.id)}
                                    className="flex w-full items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-blue-600 hover:bg-blue-50/30 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-blue-500 dark:hover:bg-blue-950/20"
                                  >
                                    <div className="min-w-0 space-y-1">
                                      <p className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                                        <BookOpen className="h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                                        <span className="truncate">{sub.name}</span>
                                        {sub.code && (
                                          <span className="shrink-0 font-mono text-[11px] font-normal text-slate-500 dark:text-slate-400">
                                            {sub.code}
                                          </span>
                                        )}
                                      </p>
                                      <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                                        {subExams.length} {subExams.length === 1 ? 'exam' : 'exams'} · {uniqueQCount} Q
                                      </p>
                                    </div>
                                    <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="rounded-xl border border-dashed border-slate-200 px-4 py-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                              No subjects added to {sem.name} yet.
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
