import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Minus,
  Plus,
} from 'lucide-react';
import {
  ActiveExamSession,
  WorkspaceState,
} from '../types/exam';
import { computeSubjectGradeStats } from '../utils/gradingEngine';
import {
  getSortedGrades,
  getSubjectExams,
  getSubjectsBySemester,
  resolveActiveSemester,
} from '../utils/workspaceStore';
import { useLanguage } from '../i18n/LanguageContext';

interface DashboardViewProps {
  workspace: WorkspaceState;
  activeSession: ActiveExamSession | null;
  onOpenSubject: (subjectId: string, tab?: 'grades' | 'exams') => void;
  onAddGrade: () => void;
  onAddSemester: (gradeId: string) => void;
  onAddSubject: (semesterId?: string) => void;
  onResumeSession: () => void;
  onDiscardSession: () => void;
}

export function DashboardView({
  workspace,
  activeSession,
  onOpenSubject,
  onAddGrade,
  onAddSemester,
  onAddSubject,
  onResumeSession,
  onDiscardSession,
}: DashboardViewProps) {
  const { t } = useLanguage();
  const grades = getSortedGrades(workspace);
  const gradeMap = new Map(grades.map((g) => [g.id, g]));
  const activeSemester = resolveActiveSemester(workspace);
  const activeGrade = activeSemester ? gradeMap.get(activeSemester.gradeId) : undefined;
  const activeSubjects = activeSemester
    ? getSubjectsBySemester(workspace, activeSemester.id)
    : [];

  const defaultSummaryCW = workspace.collegeConfig.courseworkItems.reduce(
    (s, it) => s + it.maxScore,
    0,
  );
  const defaultSummaryTotal = workspace.collegeConfig.finalExamMax + defaultSummaryCW;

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

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Resume Active Exam Banner */}
      {activeSession && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 px-5 py-4 sm:flex-row sm:items-center dark:border-blue-900 dark:bg-blue-950/40">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
              {t('inProgressExamLabel', { subject: activeSession.subjectName ?? t('subjectSingular') })}
            </p>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {activeSession.examTitle}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onDiscardSession}
              className="whitespace-nowrap rounded-lg border border-blue-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-blue-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-900"
            >
              {t('discard')}
            </button>
            <button
              type="button"
              onClick={onResumeSession}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {t('resumeExam')}
              <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Focused Home Header */}
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
          {t('navHome')}
        </h1>
        {activeSemester && (
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {activeGrade ? `${activeGrade.name} · ${activeSemester.name}` : activeSemester.name}
          </p>
        )}
      </div>

      {/* Subject Cards Grid */}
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activeSubjects.map((subject) => {
            const stats = computeSubjectGradeStats(subject, workspace.collegeConfig);
            const subExams = getSubjectExams(workspace, subject.id);
            const barPercent = stats.hasAnyScore
              ? Math.min(100, Math.max(0, stats.effectivePercent))
              : 0;

            return (
              <article
                key={subject.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenSubject(subject.id, 'exams')}
                      className="min-w-0 truncate text-start text-base font-bold text-slate-900 transition-colors hover:text-blue-700 dark:text-slate-100 dark:hover:text-blue-400"
                    >
                      {subject.name}
                    </button>
                    {renderStatusLabel(stats.status)}
                  </div>

                  <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    {subject.code && (
                      <span dir="ltr" className="font-mono">
                        {subject.code}
                      </span>
                    )}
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

                <div className="space-y-2">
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
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                    <span dir="ltr">
                      {stats.hasAnyScore
                        ? `${stats.totalEarned} / ${stats.displayMax}`
                        : `— / ${stats.totalMax}`}
                    </span>
                    <span>
                      {stats.hasAnyScore ? (
                        <span dir="ltr">
                          {stats.effectivePercent}% · {stats.letterGrade}
                        </span>
                      ) : (
                        t('notGraded')
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onOpenSubject(subject.id, 'grades')}
                    aria-label={t('openGradesAria', { name: subject.name })}
                    className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {t('gradesBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenSubject(subject.id, 'exams')}
                    aria-label={t('openExamsAria', { name: subject.name })}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    {t('examsBtn')}
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
