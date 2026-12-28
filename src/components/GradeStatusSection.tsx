import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Minus,
  Plus,
  Settings2,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Grade,
  Semester,
  Subject,
  SubjectGradeConfig,
  WorkspaceState,
} from '../types/exam';
import {
  clampScore,
  computeAggregateGradeStats,
  computeSubjectGradeStats,
  normalizeSubjectGradeConfig,
} from '../utils/gradingEngine';
import {
  getSortedGrades,
  getSortedSemesters,
  getSubjectsBySemester,
  resolveActiveSemester,
} from '../utils/workspaceStore';
import { SubjectGradeEditor } from './SubjectGradeEditor';

interface GradeStatusSectionProps {
  workspace: WorkspaceState;
  onSelectActiveSemester: (semesterId: string) => void;
  onOpenCollegeSettings: () => void;
  onAddGrade: () => void;
  onAddSemester: (gradeId: string) => void;
  onAddSubject: (semesterId: string) => void;
  onOpenSubject: (subjectId: string) => void;
  onUpdateSubjectGradeConfig: (
    subjectId: string,
    updater: (prev: SubjectGradeConfig, subject: Subject) => {
      gradeConfig: SubjectGradeConfig;
      creditHours?: number;
    },
  ) => void;
  onResetSubjectGradeToCollege: (subjectId: string) => void;
}

export function GradeStatusSection({
  workspace,
  onSelectActiveSemester,
  onOpenCollegeSettings,
  onAddGrade,
  onAddSemester,
  onAddSubject,
  onOpenSubject,
  onUpdateSubjectGradeConfig,
  onResetSubjectGradeToCollege,
}: GradeStatusSectionProps) {
  const [expandedSubjectIds, setExpandedSubjectIds] = useState<Set<string>>(() => new Set());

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

  const toggleExpand = (subjectId: string) => {
    setExpandedSubjectIds((prev) => {
      const next = new Set(prev);
      if (next.has(subjectId)) next.delete(subjectId);
      else next.add(subjectId);
      return next;
    });
  };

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
            <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
            College Settings
          </button>

          {activeSemester ? (
            <button
              type="button"
              onClick={() => onAddSubject(activeSemester.id)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New Subject
            </button>
          ) : grades.length > 0 ? (
            <button
              type="button"
              onClick={() => onAddSemester(grades[0].id)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New Semester
            </button>
          ) : (
            <button
              type="button"
              onClick={onAddGrade}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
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

      {/* Active Semester Subject Grade Ledger */}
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
        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {activeSubjects.map((subject) => {
            const cfg = normalizeSubjectGradeConfig(
              subject.gradeConfig,
              workspace.collegeConfig,
            );
            const stats = computeSubjectGradeStats(subject, workspace.collegeConfig);
            const isExpanded = expandedSubjectIds.has(subject.id);

            return (
              <div key={subject.id} className="transition-colors">
                <div className="flex flex-col gap-4 p-4 sm:p-5">
                  {/* Top Summary Line */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        <button
                          type="button"
                          onClick={() => onOpenSubject(subject.id)}
                          className="truncate text-left text-base font-bold text-slate-900 hover:text-blue-700 dark:text-slate-100 dark:hover:text-blue-400"
                        >
                          {subject.name}
                        </button>
                        {subject.code && (
                          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                            {subject.code}
                          </span>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{stats.creditHours} Cr</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 tabular-nums">
                      <div className="text-right">
                        <p className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                          {stats.totalEarned} / {stats.totalMax}
                          {stats.hasAnyScore ? ` (${stats.effectivePercent}%)` : ''}
                        </p>
                        <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {stats.hasAnyScore
                            ? `${stats.letterGrade} · ${stats.gpaPoints?.toFixed(2)} GPA`
                            : 'Awaiting scores'}
                        </p>
                      </div>

                      {renderStatusLabel(stats.status)}

                      <button
                        type="button"
                        onClick={() => toggleExpand(subject.id)}
                        aria-expanded={isExpanded}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit Flow
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenSubject(subject.id)}
                        aria-label={`Open ${subject.name}`}
                        className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
                      >
                        Exams
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Direct Inline Quick Score Inputs */}
                  {!isExpanded && (
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                        <span className="font-medium">{cfg.finalExamLabel}:</span>
                        <input
                          type="number"
                          min={0}
                          max={cfg.finalMax}
                          step="0.5"
                          aria-label={`${subject.name} ${cfg.finalExamLabel}`}
                          value={cfg.finalEarned ?? ''}
                          placeholder="—"
                          onChange={(e) => {
                            const raw = e.target.value.trim();
                            const val =
                              raw === '' ? undefined : clampScore(Number(raw), 0, cfg.finalMax);
                            onUpdateSubjectGradeConfig(subject.id, (prev) => ({
                              gradeConfig: { ...prev, finalEarned: val },
                            }));
                          }}
                          className="w-16 rounded-md border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                        <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                          /{cfg.finalMax}
                        </span>
                      </label>

                      {cfg.courseworkItems.map((item) => (
                        <label
                          key={item.id}
                          className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300"
                        >
                          <span className="font-medium">{item.label}:</span>
                          <input
                            type="number"
                            min={0}
                            max={item.maxScore}
                            step="0.5"
                            aria-label={`${subject.name} ${item.label}`}
                            value={item.earnedScore ?? ''}
                            placeholder="—"
                            onChange={(e) => {
                              const raw = e.target.value.trim();
                              const val =
                                raw === ''
                                  ? undefined
                                  : clampScore(Number(raw), 0, item.maxScore);
                              onUpdateSubjectGradeConfig(subject.id, (prev) => ({
                                gradeConfig: {
                                  ...prev,
                                  courseworkItems: prev.courseworkItems.map((it) =>
                                    it.id === item.id ? { ...it, earnedScore: val } : it,
                                  ),
                                },
                              }));
                            }}
                            className="w-16 rounded-md border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />
                          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                            /{item.maxScore}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                {/* Expandable Full Dynamic Flow Editor */}
                {isExpanded && (
                  <div className="border-t border-slate-200 bg-slate-50/70 p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-950/60">
                    <SubjectGradeEditor
                      subject={subject}
                      collegeConfig={workspace.collegeConfig}
                      defaultShowStructureEditor
                      onUpdateGradeConfig={onUpdateSubjectGradeConfig}
                      onResetToCollege={onResetSubjectGradeToCollege}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
