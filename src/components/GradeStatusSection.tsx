import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  Minus,
  Plus,
  Settings2,
} from 'lucide-react';
import {
  Grade,
  Semester,
  Subject,
  SubjectGradeConfig,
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
import { SubjectGradeEditor } from './SubjectGradeEditor';
import { useLanguage } from '../i18n/LanguageContext';

interface GradeStatusSectionProps {
  workspace: WorkspaceState;
  onSelectActiveSemester: (semesterId: string) => void;
  onOpenCollegeSettings: () => void;
  onAddGrade: () => void;
  onAddSemester: (gradeId: string) => void;
  onAddSubject: (semesterId: string) => void;
  onOpenSubject: (subjectId: string, tab?: 'grades' | 'exams') => void;
  onUpdateGradeConfig?: (
    subjectId: string,
    updater: (prev: SubjectGradeConfig, subject: Subject) => {
      gradeConfig: SubjectGradeConfig;
      creditHours?: number;
    },
  ) => void;
  onResetSubjectGrade?: (subjectId: string) => void;
}

export function GradeStatusSection({
  workspace,
  onSelectActiveSemester,
  onOpenCollegeSettings,
  onAddGrade,
  onAddSemester,
  onAddSubject,
  onOpenSubject,
  onUpdateGradeConfig,
  onResetSubjectGrade,
}: GradeStatusSectionProps) {
  const { t } = useLanguage();
  const [expandedSubjectId, setExpandedSubjectId] = useState<string | null>(null);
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
          {t('statusPassed')}
        </span>
      );
    }
    if (status === 'at-risk') {
      return (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-red-700 dark:text-red-400">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t('statusAtRisk')}
        </span>
      );
    }
    if (status === 'in-progress') {
      return (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-blue-700 dark:text-blue-400">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t('statusInProgress')}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-slate-500 dark:text-slate-400">
        <Minus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {t('statusUngraded')}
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
            {t('collegeDefaultSummary', {
              total: defaultSummaryTotal,
              finalLabel: workspace.collegeConfig.finalExamLabel,
              finalMax: workspace.collegeConfig.finalExamMax,
              cwMax: defaultSummaryCW,
            })}
          </p>
          <h1
            id="grade-status-heading"
            className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100"
          >
            {t('navGrades')}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {semesters.length > 0 && (
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="sr-only">{t('activeSemesterAria')}</span>
              <select
                aria-label={t('activeSemesterAria')}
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
            {t('collegeSettings')}
          </button>

          {activeSemester ? (
            <button
              type="button"
              onClick={() => onAddSubject(activeSemester.id)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {t('newSubject')}
            </button>
          ) : grades.length > 0 ? (
            <button
              type="button"
              onClick={() => onAddSemester(grades[0].id)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {t('newSemester')}
            </button>
          ) : (
            <button
              type="button"
              onClick={onAddGrade}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {t('newGrade')}
            </button>
          )}
        </div>
      </div>

      {/* 4-Column Credit-Weighted GPA KPI Strip */}
      <div className="grid grid-cols-2 gap-6 border-y border-slate-200 py-5 lg:grid-cols-4 dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t('semesterGpa')}
          </p>
          <p className="font-display mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            <span dir="ltr">
              {semesterAggregate.gpa !== null ? semesterAggregate.gpa.toFixed(2) : '—'}
            </span>
          </p>
          <p className="mt-0.5 truncate text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {activeSemester
              ? `${activeGrade ? `${activeGrade.name} · ` : ''}${activeSemester.name}`
              : t('noActiveSemester')}
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t('cumulativeGpa')}
          </p>
          <p className="font-display mt-1 font-mono text-2xl font-bold text-blue-700 tabular-nums dark:text-blue-400">
            <span dir="ltr">
              {cumulativeAggregate.gpa !== null ? cumulativeAggregate.gpa.toFixed(2) : '—'}
            </span>
          </p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {cumulativeAggregate.gradedCredits > 0
              ? t('gradedCredits', { count: cumulativeAggregate.gradedCredits })
              : t('totalSubjectsCount', {
                  count: workspace.subjects.length,
                  word: workspace.subjects.length === 1 ? t('subjectSingular') : t('subjectPlural'),
                })}
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t('semesterAverage')}
          </p>
          <p className="font-display mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            <span dir="ltr">
              {semesterAggregate.averagePercent !== null ? `${semesterAggregate.averagePercent}%` : '—'}
            </span>
          </p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {t('gradedOfTotal', {
              graded: semesterAggregate.gradedCount,
              total: semesterAggregate.subjectCount,
              pass: workspace.collegeConfig.passingPercent,
            })}
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t('creditsAndStatus')}
          </p>
          <p className="font-display mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {semesterAggregate.totalCredits} {t('cr')}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {semesterAggregate.subjectCount === 0
              ? t('addSubjectsToTrack')
              : `${t('statusSummaryCounts', {
                  passed: semesterAggregate.passedCount,
                  active: semesterAggregate.inProgressCount,
                })}${
                  semesterAggregate.atRiskCount > 0
                    ? t('atRiskSuffix', { count: semesterAggregate.atRiskCount })
                    : ''
                }`}
          </p>
        </div>
      </div>

      {/* Active Semester Compact Subject Status Ledger */}
      {!activeSemester ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t('workspaceEmptyTitle')}
          </p>
          <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-600 dark:text-slate-400">
            {t('workspaceEmptyDesc', {
              finalMax: workspace.collegeConfig.finalExamMax,
              cwMax: defaultSummaryCW,
              total: defaultSummaryTotal,
            })}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            {grades.length === 0 ? (
              <button
                type="button"
                onClick={onAddGrade}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {t('createFirstGrade')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onAddSemester(grades[0].id)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {t('createFirstSemester')}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenCollegeSettings}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t('reviewCollegeSettings')}
            </button>
          </div>
        </div>
      ) : activeSubjects.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t('noSubjectsInSemesterTitle', { semester: activeSemester.name })}
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
            {t('noSubjectsInSemesterDesc', {
              finalLabel: workspace.collegeConfig.finalExamLabel,
              finalMax: workspace.collegeConfig.finalExamMax,
              cwMax: defaultSummaryCW,
            })}
          </p>
          <button
            type="button"
            onClick={() => onAddSubject(activeSemester.id)}
            className="mt-4 inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t('addFirstSubject')}
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <h2 className="text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">
              {t('subjectsHeading', { count: activeSubjects.length })}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('subjectsHint')}
            </p>
          </div>

          <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {activeSubjects.map((subject) => {
              const stats = computeSubjectGradeStats(subject, workspace.collegeConfig);
              const subExams = getSubjectExams(workspace, subject.id);
              const barPercent = stats.hasAnyScore ? Math.min(100, Math.max(0, stats.effectivePercent)) : 0;

              const isExpanded = expandedSubjectId === subject.id;

              return (
                <div key={subject.id}>
                  <div
                    className="grid grid-cols-1 items-center gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50/70 sm:px-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(180px,1fr)_auto] lg:gap-6 dark:hover:bg-slate-800/30"
                  >
                    {/* Column 1: Subject Title & Unboxed Metadata */}
                    <div className="min-w-0 space-y-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateGradeConfig
                            ? setExpandedSubjectId(isExpanded ? null : subject.id)
                            : onOpenSubject(subject.id, 'grades')
                        }
                        className="block max-w-full truncate text-start text-sm font-semibold text-slate-900 transition-colors hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 sm:text-[15px] dark:text-slate-100 dark:hover:text-blue-400"
                      >
                        {subject.name}
                      </button>
                      <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {subject.code && <span dir="ltr" className="font-mono">{subject.code}</span>}
                        {subject.code && <span aria-hidden="true">·</span>}
                        <span className="font-mono">
                          {stats.creditHours} {t('cr')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {subExams.length} {subExams.length === 1 ? t('examSingular') : t('examPlural')}
                        </span>
                      </p>
                    </div>

                    {/* Column 2: Thin Progress Bar & Compact Score Breakdown */}
                    <div className="min-w-0 space-y-1.5">
                      <div
                        className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800"
                        role="progressbar"
                        aria-label={t('scoreProgressAria', { name: subject.name })}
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
                            {t('cwShort', {
                              earned: stats.courseworkEarned,
                              max: stats.courseworkMax,
                            })}
                            {stats.courseworkBonusApplied > 0
                              ? t('cwBonusInline', { bonus: stats.courseworkBonusApplied })
                              : ''}
                            {' · '}
                            {t('finalShort', {
                              earned: stats.finalEarned ?? '—',
                              max: stats.finalMax,
                            })}
                          </>
                        ) : (
                          t('awaitingScores')
                        )}
                      </p>
                    </div>

                    {/* Column 3: Total / GPA, Status, and Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-4 lg:justify-end">
                      <div className="flex items-center gap-4 tabular-nums">
                        <div className="min-w-[92px] text-start lg:text-end">
                          <p className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                            <span dir="ltr">
                              {stats.hasAnyScore ? `${stats.totalEarned} / ${stats.displayMax}` : `— / ${stats.totalMax}`}
                            </span>
                          </p>
                          <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {stats.hasAnyScore ? (
                              <span dir="ltr">
                                {stats.effectivePercent}% · {stats.letterGrade} ({stats.gpaPoints?.toFixed(2)})
                              </span>
                            ) : (
                              t('notGraded')
                            )}
                          </p>
                        </div>

                        <div className="w-[96px]">{renderStatusLabel(stats.status)}</div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {onUpdateGradeConfig ? (
                          <button
                            type="button"
                            onClick={() => setExpandedSubjectId(isExpanded ? null : subject.id)}
                            aria-expanded={isExpanded}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            {t('editScoresBtn')}
                            <ChevronDown
                              className={`h-3.5 w-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                              aria-hidden="true"
                            />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenSubject(subject.id, 'grades')}
                            aria-label={t('openGradesAria', { name: subject.name })}
                            className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            {t('gradesBtn')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenSubject(subject.id, 'exams')}
                          aria-label={t('openExamsAria', { name: subject.name })}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
                        >
                          {t('examsBtn')}
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {isExpanded && onUpdateGradeConfig && onResetSubjectGrade && (
                    <div className="border-t border-slate-200 bg-slate-50/70 p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-950/50">
                      <SubjectGradeEditor
                        subject={subject}
                        collegeConfig={workspace.collegeConfig}
                        onUpdateGradeConfig={onUpdateGradeConfig}
                        onResetToCollege={onResetSubjectGrade}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
