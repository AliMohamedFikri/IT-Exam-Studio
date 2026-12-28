import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Minus,
  Plus,
  Settings2,
} from 'lucide-react';
import {
  Grade,
  Semester,
  WorkspaceState,
} from '../types/exam';
import {
  computeAggregateGradeStats,
  computeSubjectGradeStats,
} from '../utils/gradingEngine';
import {
  getSortedGrades,
  getSortedSemesters,
  getSubjectExams,
  getSubjectsBySemester,
  resolveActiveSemester,
} from '../utils/workspaceStore';

interface GradeStatusSectionProps {
  workspace: WorkspaceState;
  onSelectActiveSemester: (semesterId: string) => void;
  onOpenCollegeSettings: () => void;
  onAddGrade: () => void;
  onAddSemester: (gradeId: string) => void;
  onAddSubject: (semesterId: string) => void;
  onOpenSubject: (subjectId: string, tab?: 'grades' | 'exams') => void;
}

export function GradeStatusSection({
  workspace,
  onSelectActiveSemester,
  onOpenCollegeSettings,
  onAddGrade,
  onAddSemester,
  onAddSubject,
  onOpenSubject,
}: GradeStatusSectionProps) {
  const grades: Grade[] = getSortedGrades(workspace);
  const gradeMap = new Map(grades.map((g) => [g.id, g]));
  const semesters: Semester[] = getSortedSemesters(workspace);
  const activeSemester = resolveActiveSemester(workspace);
  const activeGrade = activeSemester ? gradeMap.get(activeSemester.gradeId) : undefined;
  const activeSubjects = activeSemester
    ? getSubjectsBySemester(workspace, activeSemester.id)
    : [];

  const semesterAggregate = computeAggregateGradeStats(
    activeSubjects,
    workspace.collegeConfig,
  );
  const cumulativeAggregate = computeAggregateGradeStats(
    workspace.subjects,
    workspace.collegeConfig,
  );

  const renderStatusLabel = (status: 'passed' | 'in-progress' | 'at-risk' | 'ungraded') => {
    if (status === 'passed') {
      return (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Passed
        </span>
      );
    }
    if (status === 'at-risk') {
      return (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-red-700 dark:text-red-400">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          At Risk
        </span>
      );
    }
    if (status === 'in-progress') {
      return (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-blue-700 dark:text-blue-400">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          In Progress
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-slate-500 dark:text-slate-400">
        <Minus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Ungraded
      </span>
    );
  };

  const getProgressColor = (status: 'passed' | 'in-progress' | 'at-risk' | 'ungraded') => {
    if (status === 'passed') return 'bg-emerald-600 dark:bg-emerald-500';
    if (status === 'at-risk') return 'bg-red-600 dark:bg-red-500';
    if (status === 'in-progress') return 'bg-blue-600 dark:bg-blue-500';
    return 'bg-slate-300 dark:bg-slate-700';
  };

  const defaultSummaryCW = workspace.collegeConfig.courseworkItems.reduce(
    (s, it) => s + it.maxScore,
    0,
  );
  const defaultSummaryTotal = workspace.collegeConfig.finalExamMax + defaultSummaryCW;

  return (
    <section aria-labelledby="grade-status-heading" className="space-y-6">
      {/* Main Header Row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-xs font-medium text-blue-700 tabular-nums dark:text-blue-400">
            College Default: {defaultSummaryTotal} pts · {workspace.collegeConfig.finalExamLabel}{' '}
            {workspace.collegeConfig.finalExamMax} + Coursework {defaultSummaryCW}
          </p>
          <h1
            id="grade-status-heading"
            className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100"
          >
            Grade Status
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {semesters.length > 0 && (
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="sr-only">Active Semester</span>
              <select
                aria-label="Active Semester"
                value={activeSemester?.id ?? ''}
                onChange={(e) => onSelectActiveSemester(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {semesters.map((sem) => {
                  const g = gradeMap.get(sem.gradeId);
                  return (
                    <option key={sem.id} value={sem.id}>
                      {g ? `${g.name} · ${sem.name}` : sem.name}
                    </option>
                  );
                })}
              </select>
            </label>
          )}

          <button
            type="button"
            onClick={onOpenCollegeSettings}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Settings2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            College Settings
          </button>

          {activeSemester ? (
            <button
              type="button"
              onClick={() => onAddSubject(activeSemester.id)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              New Subject
            </button>
          ) : grades.length > 0 ? (
            <button
              type="button"
              onClick={() => onAddSemester(grades[0].id)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              New Semester
            </button>
          ) : (
            <button
              type="button"
              onClick={onAddGrade}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              New Grade
            </button>
          )}
        </div>
      </div>

      {/* 4-Column Credit-Weighted GPA KPI Strip */}
      <div className="grid grid-cols-2 gap-6 border-y border-slate-200 py-5 lg:grid-cols-4 dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Semester GPA (4.0)
          </p>
          <p className="font-display mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {semesterAggregate.gpa !== null ? semesterAggregate.gpa.toFixed(2) : '—'}
          </p>
          <p className="mt-0.5 truncate text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {activeSemester
              ? `${activeGrade ? `${activeGrade.name} · ` : ''}${activeSemester.name}`
              : 'No active semester'}
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Cumulative GPA (4.0)
          </p>
          <p className="font-display mt-1 font-mono text-2xl font-bold text-blue-700 tabular-nums dark:text-blue-400">
            {cumulativeAggregate.gpa !== null ? cumulativeAggregate.gpa.toFixed(2) : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {cumulativeAggregate.gradedCredits > 0
              ? `${cumulativeAggregate.gradedCredits} graded credits`
              : `${workspace.subjects.length} total ${workspace.subjects.length === 1 ? 'subject' : 'subjects'}`}
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Semester Average
          </p>
          <p className="font-display mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {semesterAggregate.averagePercent !== null ? `${semesterAggregate.averagePercent}%` : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {semesterAggregate.gradedCount}/{semesterAggregate.subjectCount} graded · Pass ≥{' '}
            {workspace.collegeConfig.passingPercent}%
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Credits & Status
          </p>
          <p className="font-display mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {semesterAggregate.totalCredits} Cr
          </p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {semesterAggregate.subjectCount === 0
              ? 'Add subjects to track'
              : `${semesterAggregate.passedCount} passed · ${semesterAggregate.inProgressCount} active${
                  semesterAggregate.atRiskCount > 0
                    ? ` · ${semesterAggregate.atRiskCount} at risk`
                    : ''
                }`}
          </p>
        </div>
      </div>

      {/* Active Semester Compact Subject Status Ledger */}
      {!activeSemester ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Your workspace is empty
          </p>
          <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-600 dark:text-slate-400">
            Configure your College Settings ({workspace.collegeConfig.finalExamMax} Final +{' '}
            {defaultSummaryCW} Coursework = {defaultSummaryTotal} pts) and add your first Grade and Semester to begin tracking grades and GPA.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            {grades.length === 0 ? (
              <button
                type="button"
                onClick={onAddGrade}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Create First Grade
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onAddSemester(grades[0].id)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Create First Semester
              </button>
            )}
            <button
              type="button"
              onClick={onOpenCollegeSettings}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
              Review College Settings
            </button>
          </div>
        </div>
      ) : activeSubjects.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No subjects in {activeSemester.name} yet
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
            Every new subject automatically inherits your College Settings ({workspace.collegeConfig.finalExamLabel} {workspace.collegeConfig.finalExamMax} + Coursework {defaultSummaryCW}).
          </p>
          <button
            type="button"
            onClick={() => onAddSubject(activeSemester.id)}
            className="mt-4 inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add First Subject
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">
              Subjects ({activeSubjects.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select a subject to enter scores, bonus points, or adjust weights
            </p>
          </div>

          <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {activeSubjects.map((subject) => {
              const stats = computeSubjectGradeStats(subject, workspace.collegeConfig);
              const subExams = getSubjectExams(workspace, subject.id);
              const barPercent = stats.hasAnyScore ? Math.min(100, Math.max(0, stats.effectivePercent)) : 0;

              return (
                <div
                  key={subject.id}
                  className="grid grid-cols-1 items-center gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50/70 sm:px-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(180px,1fr)_auto] lg:gap-6 dark:hover:bg-slate-800/30"
                >
                  {/* Column 1: Subject Title & Unboxed Metadata */}
                  <div className="min-w-0 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => onOpenSubject(subject.id, 'grades')}
                      className="block max-w-full truncate text-left text-sm font-semibold text-slate-900 transition-colors hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 sm:text-[15px] dark:text-slate-100 dark:hover:text-blue-400"
                    >
                      {subject.name}
                    </button>
                    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {subject.code && <span className="font-mono">{subject.code}</span>}
                      {subject.code && <span aria-hidden="true">·</span>}
                      <span className="font-mono">{stats.creditHours} Cr</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {subExams.length} {subExams.length === 1 ? 'exam' : 'exams'}
                      </span>
                    </p>
                  </div>

                  {/* Column 2: Thin Progress Bar & Compact Score Breakdown */}
                  <div className="min-w-0 space-y-1.5">
                    <div
                      className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800"
                      role="progressbar"
                      aria-label={`${subject.name} score progress`}
                      aria-valuenow={Math.round(barPercent)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${getProgressColor(stats.status)}`}
                        style={{ width: `${barPercent}%` }}
                      />
                    </div>
                    <p className="truncate font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                      {stats.hasAnyScore ? (
                        <>
                          CW {stats.courseworkEarned}/{stats.courseworkMax}
                          {stats.courseworkBonusApplied > 0 ? ` (+${stats.courseworkBonusApplied} bonus)` : ''}
                          {' · '}Final {stats.finalEarned ?? '—'}/{stats.finalMax}
                        </>
                      ) : (
                        'Awaiting scores'
                      )}
                    </p>
                  </div>

                  {/* Column 3: Total / GPA, Status, and Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-4 lg:justify-end">
                    <div className="flex items-center gap-4 tabular-nums">
                      <div className="min-w-[92px] text-left lg:text-right">
                        <p className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                          {stats.hasAnyScore ? `${stats.totalEarned} / ${stats.displayMax}` : `— / ${stats.totalMax}`}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {stats.hasAnyScore
                            ? `${stats.effectivePercent}% · ${stats.letterGrade} (${stats.gpaPoints?.toFixed(2)})`
                            : 'Not graded'}
                        </p>
                      </div>

                      <div className="w-[88px]">{renderStatusLabel(stats.status)}</div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenSubject(subject.id, 'grades')}
                        aria-label={`Open ${subject.name} grades`}
                        className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        Grades
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenSubject(subject.id, 'exams')}
                        aria-label={`Open ${subject.name} exams`}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
                      >
                        Exams
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
