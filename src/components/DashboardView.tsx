import { ArrowRight } from 'lucide-react';
import {
  ActiveExamSession,
  WorkspaceState,
} from '../types/exam';
import { GradeStatusSection } from './GradeStatusSection';
import { useLanguage } from '../i18n/LanguageContext';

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
  onDiscardSession: () => void;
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
  onDiscardSession,
}: DashboardViewProps) {
  const { t } = useLanguage();

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Resume Active Exam Banner (shown only when a valid exam is mid-attempt) */}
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

      {/* Main Home Section: Calm Subject Status Overview */}
      <GradeStatusSection
        workspace={workspace}
        onSelectActiveSemester={onSelectActiveSemester}
        onOpenCollegeSettings={onOpenCollegeSettings}
        onAddGrade={onAddGrade}
        onAddSemester={onAddSemester}
        onAddSubject={onAddSubject}
        onOpenSubject={onOpenSubject}
      />
    </div>
  );
}
