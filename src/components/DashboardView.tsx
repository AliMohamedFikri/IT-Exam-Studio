import { ArrowRight, BookOpen, Plus } from 'lucide-react';
import {
  ActiveExamSession,
  Subject,
  SubjectGradeConfig,
  WorkspaceState,
} from '../types/exam';
import { computeSubjectGradeStats } from '../utils/gradingEngine';
import {
  getSortedGrades,
  getSubjectExams,
  getSubjectsBySemester,
  resolveActiveSemester,
} from '../utils/workspaceStore';
import { GradeStatusSection } from './GradeStatusSection';

interface DashboardViewProps {
  workspace: WorkspaceState;
  activeSession: ActiveExamSession | null;
  onSelectActiveSemester: (semesterId: string) => void;
  onOpenCollegeSettings: () => void;
  onOpenSubject: (subjectId: string, tab?: 'grades' | 'exams') => void;
  onAddGrade: () => void;
  onAddSemester: (gradeId: string) => void;
  onAddSubject: (semesterId?: string) => void;
  onResumeSession: () => void;
  onUpdateSubjectGradeConfig: (
    subjectId: string,
    updater: (prev: SubjectGradeConfig, subject: Subject) => {
      gradeConfig: SubjectGradeConfig;
      creditHours?: number;
    },
  ) => void;
  onResetSubjectGradeToCollege: (subjectId: string) => void;
}

export function DashboardView({
  workspace,
  activeSession,
  onSelectActiveSemester,
  onOpenCollegeSettings,
  onOpenSubject,
  onAddGrade,
  onAddSemester,
  onAddSubject,
  onResumeSession,
  onUpdateSubjectGradeConfig,
  onResetSubjectGradeToCollege,
}: DashboardViewProps) {
  const activeSemester = resolveActiveSemester(workspace);
  const grades = getSortedGrades(workspace);
  const activeGrade = activeSemester
    ? grades.find((g) => g.id === activeSemester.gradeId)
    : undefined;
  const activeSubjects = activeSemester
    ? getSubjectsBySemester(workspace, activeSemester.id)
    : [];

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6 lg:px-8">
      {/* Resume Active Exam Banner (shown only when an exam is mid-attempt) */}
      {activeSession && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 px-5 py-4 sm:flex-row sm:items-center dark:border-blue-900 dark:bg-blue-950/40">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
              In-Progress Exam · {activeSession.subjectName ?? 'Subject'}
            </p>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {activeSession.examTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onResumeSession}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            Resume Exam
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Main Home Section: Grade Status */}
      <GradeStatusSection
        workspace={workspace}
        onSelectActiveSemester={onSelectActiveSemester}
        onOpenCollegeSettings={onOpenCollegeSettings}
        onAddGrade={onAddGrade}
        onAddSemester={onAddSemester}
        onAddSubject={onAddSubject}
        onOpenSubject={(id) => onOpenSubject(id, 'exams')}
        onUpdateSubjectGradeConfig={onUpdateSubjectGradeConfig}
        onResetSubjectGradeToCollege={onResetSubjectGradeToCollege}
      />

      {/* Focused Academic Curriculum scoped to Active Semester */}
      {activeSemester && (
        <section aria-labelledby="academic-overview-title" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2
                id="academic-overview-title"
                className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
              >
                Academic Curriculum · {activeGrade ? `${activeGrade.name} — ` : ''}
                {activeSemester.name}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                Focused on your active semester · {activeSubjects.length}{' '}
                {activeSubjects.length === 1 ? 'subject' : 'subjects'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onAddSubject(activeSemester.id)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Subject to {activeSemester.name}
            </button>
          </div>

          {activeSubjects.length > 0 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {activeSubjects.map((sub) => {
                const subExams = getSubjectExams(workspace, sub.id);
                const uniqueQCount = new Set(subExams.flatMap((e) => e.questionIds)).size;
                const gradeStats = computeSubjectGradeStats(sub, workspace.collegeConfig);
                return (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenSubject(sub.id, 'exams')}
                      className="flex min-w-0 flex-1 items-start gap-3 text-left"
                    >
                      <BookOpen
                        className="mt-0.5 h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 space-y-1">
                        <p className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                          <span className="truncate">{sub.name}</span>
                          {sub.code && (
                            <span className="shrink-0 font-mono text-[11px] font-normal text-slate-500 dark:text-slate-400">
                              {sub.code}
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          {gradeStats.creditHours} Cr · {subExams.length}{' '}
                          {subExams.length === 1 ? 'exam' : 'exams'} · {uniqueQCount} Q
                          {gradeStats.hasAnyScore
                            ? ` · ${gradeStats.effectivePercent}% (${gradeStats.letterGrade})`
                            : ''}
                        </p>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenSubject(sub.id, 'grades')}
                        className="whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        Grades
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenSubject(sub.id, 'exams')}
                        aria-label={`Open ${sub.name} exams`}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500"
                      >
                        Exams
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
