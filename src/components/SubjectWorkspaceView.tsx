import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ClipboardPaste,
  Copy,
  MoreVertical,
  MoveRight,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  ExamAttemptRecord,
  ExamDefinition,
  Question,
  Subject,
  SubjectGradeConfig,
  SubjectTab,
  WorkspaceState,
} from '../types/exam';
import { countQuestionStats, resolveQuestions } from '../utils/examEngine';
import { computeSubjectGradeStats } from '../utils/gradingEngine';
import {
  getAllQuestionsMap,
  getSubjectExams,
  getSubjectPath,
  getSubjectQuestions,
} from '../utils/workspaceStore';
import { ExamEditorModal } from './ExamEditorModal';
import { AiPromptModal } from './AiPromptModal';
import { SmartImportModal } from './SmartImportModal';
import { SubjectGradeEditor } from './SubjectGradeEditor';
import { ConfirmModal } from './ActionDialogs';
import { useLanguage } from '../i18n/LanguageContext';

interface SubjectWorkspaceViewProps {
  workspace: WorkspaceState;
  subject: Subject;
  activeTab: SubjectTab;
  history: ExamAttemptRecord[];
  onTabChange: (tab: SubjectTab) => void;
  onSelectExam: (exam: ExamDefinition) => void;
  onEditSubject: (subject: Subject) => void;
  onMoveSubject: (subject: Subject) => void;
  onSaveExamWithQuestions: (exam: ExamDefinition, questions: Question[]) => void;
  onImportExamBundle: (bundle: {
    title: string;
    subtitle: string;
    recommendedMinutes: number;
    questions: Question[];
  }) => void;
  onDeleteExam: (examId: string) => void;
  onUpdateSubjectGradeConfig: (
    subjectId: string,
    updater: (prev: SubjectGradeConfig, subject: Subject) => {
      gradeConfig: SubjectGradeConfig;
      creditHours?: number;
    },
  ) => void;
  onResetSubjectGradeToCollege: (subjectId: string) => void;
}

export function SubjectWorkspaceView({
  workspace,
  subject,
  activeTab,
  history,
  onTabChange,
  onSelectExam,
  onEditSubject,
  onMoveSubject,
  onSaveExamWithQuestions,
  onImportExamBundle,
  onDeleteExam,
  onUpdateSubjectGradeConfig,
  onResetSubjectGradeToCollege,
}: SubjectWorkspaceViewProps) {
  const { t } = useLanguage();
  const [editorExam, setEditorExam] = useState<ExamDefinition | 'new' | null>(null);
  const [deleteExamTarget, setDeleteExamTarget] = useState<ExamDefinition | null>(null);
  const [openMenuExamId, setOpenMenuExamId] = useState<string | null>(null);
  const [showAiPrompt, setShowAiPrompt] = useState(false);
  const [showSmartImport, setShowSmartImport] = useState(false);

  useEffect(() => {
    if (!openMenuExamId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuExamId(null);
    };
    const onDocClick = () => setOpenMenuExamId(null);
    window.addEventListener('keydown', onKey);
    window.addEventListener('click', onDocClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('click', onDocClick);
    };
  }, [openMenuExamId]);

  const path = getSubjectPath(workspace, subject.id);
  const subjectQuestions = getSubjectQuestions(workspace, subject.id);
  const subjectExams = getSubjectExams(workspace, subject.id);
  const qMap = getAllQuestionsMap(workspace);
  const subjectHistory = history.filter((h) => h.subjectId === subject.id);
  const gradeStats = computeSubjectGradeStats(subject, workspace.collegeConfig);

  const totalExamQIds = new Set(subjectExams.flatMap((e) => e.questionIds));
  const examQuestionsResolved = resolveQuestions(Array.from(totalExamQIds), qMap);
  const stats = countQuestionStats(examQuestionsResolved);

  const bestByExam = new Map<string, number>();
  for (const att of subjectHistory) {
    const prev = bestByExam.get(att.examId);
    if (prev === undefined || att.summary.scorePercent > prev) {
      bestByExam.set(att.examId, att.summary.scorePercent);
    }
  }

  const chapterExams = subjectExams
    .filter((e) => e.kind === 'chapter')
    .sort((a, b) => (a.chapter ?? 999) - (b.chapter ?? 999));
  const finalExams = subjectExams.filter((e) => e.kind === 'final');
  const customExams = subjectExams.filter((e) => e.kind === 'custom');

  const renderExamMenu = (exam: ExamDefinition) => {
    const isOpen = openMenuExamId === exam.id;
    return (
      <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => setOpenMenuExamId(isOpen ? null : exam.id)}
          aria-label={exam.title}
          aria-expanded={isOpen}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <MoreVertical className="h-4 w-4" aria-hidden="true" />
        </button>

        {isOpen && (
          <div className="absolute end-0 top-8 z-30 w-44 rounded-xl border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => {
                setOpenMenuExamId(null);
                setEditorExam(exam);
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-start text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              {t('editExam')}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenMenuExamId(null);
                setDeleteExamTarget(exam);
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-start text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t('deleteExam')}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-7 sm:px-6 lg:px-8">
      {/* Subject Header */}
      <header className="space-y-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-1">
            <p className="text-xs font-medium text-blue-700 tabular-nums dark:text-blue-400">
              {path.grade?.name ?? t('gradeSingular')} / {path.semester?.name ?? t('semesterSingular')}
              {subject.code ? (
                <>
                  {' · '}
                  <span dir="ltr">{subject.code}</span>
                </>
              ) : null}{' '}
              · {gradeStats.creditHours} {t('cr')}
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
              {subject.name}
            </h1>
            {subject.description && (
              <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
                {subject.description}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onEditSubject(subject)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              {t('edit')}
            </button>
            <button
              type="button"
              onClick={() => onMoveSubject(subject)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <MoveRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
              {t('move')}
            </button>
          </div>
        </div>

        {/* 3-Tab Bar: Grades, Exams, Analysis */}
        <nav aria-label="Subject sections" className="flex items-center gap-6 overflow-x-auto">
          {(
            [
              {
                id: 'grades',
                label: gradeStats.hasAnyScore
                  ? t('tabGradesWithScore', {
                      earned: gradeStats.totalEarned,
                      max: gradeStats.displayMax,
                    })
                  : t('tabGrades'),
              },
              { id: 'exams', label: t('tabExams', { count: subjectExams.length }) },
              { id: 'analysis', label: t('tabAnalysis') },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`shrink-0 whitespace-nowrap pb-2 text-sm font-semibold tabular-nums transition-colors ${
                  isActive
                    ? 'border-b-2 border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                    : 'border-b-2 border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* GRADES TAB */}
      {activeTab === 'grades' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-6">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {t('gradesSectionTitle')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {t('gradesSectionSubtitle', { name: subject.name })}
            </p>
          </div>
          <SubjectGradeEditor
            subject={subject}
            collegeConfig={workspace.collegeConfig}
            defaultShowStructureEditor={false}
            onUpdateGradeConfig={onUpdateSubjectGradeConfig}
            onResetToCollege={onResetSubjectGradeToCollege}
          />
        </section>
      )}

      {/* EXAMS TAB */}
      {activeTab === 'exams' && (
        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600 tabular-nums dark:text-slate-400">
              {t('examsCountSummary', {
                exams: subjectExams.length,
                examWord: subjectExams.length === 1 ? t('examSingular') : t('examPlural'),
                questions: stats.total,
              })}
              {stats.total > 0
                ? stats.tf > 0
                  ? ` · ${stats.mcq} MCQ (${stats.mcqPercent}%) · ${stats.tf} T/F (${stats.tfPercent}%)`
                  : ` · ${stats.mcq} MCQ (100%)`
                : ''}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAiPrompt(true)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                {t('aiCopyPrompt')}
              </button>
              <button
                type="button"
                onClick={() => setShowSmartImport(true)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
                {t('importExam')}
              </button>
              <button
                type="button"
                onClick={() => setEditorExam('new')}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {t('newExam')}
              </button>
            </div>
          </div>

          {subjectExams.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
              <BookOpen className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" aria-hidden="true" />
              <p className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
                {t('noExamsForSubjectTitle', { name: subject.name })}
              </p>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
                {t('noExamsForSubjectDesc')}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAiPrompt(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
                >
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  {t('aiCopyPrompt')}
                </button>
                <button
                  type="button"
                  onClick={() => setEditorExam('new')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {t('createManually')}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              {customExams.length > 0 && (
                <section className="space-y-3">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    {t('customExams')}
                  </h2>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {customExams.map((exam) => {
                      const s = countQuestionStats(resolveQuestions(exam.questionIds, qMap));
                      const best = bestByExam.get(exam.id);
                      return (
                        <article
                          key={exam.id}
                          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                              <span className="font-semibold text-blue-700 dark:text-blue-400">
                                {exam.recommendedMinutes} {t('min')}
                              </span>
                              {renderExamMenu(exam)}
                            </div>
                            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                              {exam.title}
                            </h3>
                            <p className="text-xs text-slate-600 dark:text-slate-400">
                              {exam.subtitle}
                            </p>
                            <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                              {t('questionsCountShort', { count: s.total })} · {s.mcq} MCQ{s.tf > 0 ? ` / ${s.tf} T/F` : ''}
                              {best !== undefined ? ` · ${t('bestPercent', { percent: best })}` : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={s.total === 0}
                            onClick={() => onSelectExam(exam)}
                            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40 dark:bg-blue-600"
                          >
                            {t('launchExam')} <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                          </button>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}

              {chapterExams.length > 0 && (
                <section className="space-y-3">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    {t('chapterExams')}
                  </h2>
                  <div className="divide-y divide-slate-200 overflow-visible rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                    {chapterExams.map((exam) => {
                      const s = countQuestionStats(resolveQuestions(exam.questionIds, qMap));
                      const best = bestByExam.get(exam.id);
                      return (
                        <div
                          key={exam.id}
                          className="flex flex-col justify-between gap-4 p-5 hover:bg-slate-50/70 sm:flex-row sm:items-center dark:hover:bg-slate-800/40"
                        >
                          <div className="space-y-1">
                            <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                              <span className="font-semibold text-blue-700 dark:text-blue-400">
                                {t('chapterLabel', { num: exam.chapter ?? 1 })}
                              </span>{' '}
                              · {t('questionsCountShort', { count: s.total })} · {s.mcq} MCQ
                              {s.tf > 0 ? ` / ${s.tf} T/F` : ''}
                              {best !== undefined && (
                                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                  {' '}· {t('bestPercent', { percent: best })}
                                </span>
                              )}
                            </p>
                            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                              {exam.title}
                            </h3>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              disabled={s.total === 0}
                              onClick={() => onSelectExam(exam)}
                              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:border-blue-700 hover:text-blue-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:border-blue-400"
                            >
                              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                              {t('openChapter', { num: exam.chapter ?? 1 })}
                            </button>
                            {renderExamMenu(exam)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {finalExams.length > 0 && (
                <section className="space-y-3">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    {t('finalExams')}
                  </h2>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    {finalExams.map((exam) => {
                      const s = countQuestionStats(resolveQuestions(exam.questionIds, qMap));
                      const best = bestByExam.get(exam.id);
                      return (
                        <article
                          key={exam.id}
                          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums dark:text-slate-400">
                              <span className="font-semibold text-blue-700 dark:text-blue-400">
                                {exam.recommendedMinutes} {t('min')}
                              </span>
                              {renderExamMenu(exam)}
                            </div>
                            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                              {exam.title}
                            </h3>
                            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                              {exam.subtitle}
                            </p>
                            <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                              {s.mcq} MCQ ({s.mcqPercent}%)
                              {s.tf > 0 ? ` · ${s.tf} T/F (${s.tfPercent}%)` : ''}
                              {best !== undefined ? ` · ${t('bestPercent', { percent: best })}` : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={s.total === 0}
                            onClick={() => onSelectExam(exam)}
                            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
                          >
                            {t('launchFinal')}
                            <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
                          </button>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      )}

      {/* ANALYSIS TAB */}
      {activeTab === 'analysis' && (
        <SubjectScopedAnalysis
          subjectName={subject.name}
          questions={examQuestionsResolved}
          history={subjectHistory}
        />
      )}

      {editorExam && (
        <ExamEditorModal
          subjectId={subject.id}
          subjectName={subject.name}
          subjectCode={subject.code}
          initial={editorExam === 'new' ? null : editorExam}
          questionMap={qMap}
          subjectQuestions={subjectQuestions}
          onCancel={() => setEditorExam(null)}
          onSave={(exam, qs) => {
            onSaveExamWithQuestions(exam, qs);
            setEditorExam(null);
          }}
        />
      )}

      {showAiPrompt && (
        <AiPromptModal
          subjectName={subject.name}
          subjectCode={subject.code}
          defaultSchemaMode="bundle"
          onClose={() => setShowAiPrompt(false)}
          onOpenSmartPaste={() => setShowSmartImport(true)}
        />
      )}

      {showSmartImport && (
        <SmartImportModal
          subjectId={subject.id}
          mode="create-exam"
          onCancel={() => setShowSmartImport(false)}
          onOpenAiPrompt={() => setShowAiPrompt(true)}
          onImportBundle={(bundle) => {
            onImportExamBundle(bundle);
            setShowSmartImport(false);
          }}
        />
      )}

      {deleteExamTarget && (
        <ConfirmModal
          title={t('deleteExamTitle', { title: deleteExamTarget.title })}
          description={t('deleteExamDesc')}
          details={[`${deleteExamTarget.questionIds.length} ${deleteExamTarget.questionIds.length === 1 ? t('questionSingular') : t('questionPlural')}`]}
          confirmLabel={t('deleteExam')}
          destructive
          onCancel={() => setDeleteExamTarget(null)}
          onConfirm={() => {
            onDeleteExam(deleteExamTarget.id);
            setDeleteExamTarget(null);
          }}
        />
      )}
    </div>
  );
}

function SubjectScopedAnalysis({
  subjectName,
  questions,
  history,
}: {
  subjectName: string;
  questions: Question[];
  history: ExamAttemptRecord[];
}) {
  const { t } = useLanguage();
  const stats = countQuestionStats(questions);

  let docCorrect = 0;
  let docTotal = 0;
  let nonCorrect = 0;
  let nonTotal = 0;
  for (const att of history) {
    for (const row of att.summary.byMindStyle) {
      if (row.key === 'doctor') {
        docCorrect += row.correct;
        docTotal += row.total;
      } else if (row.key === 'non-doctor') {
        nonCorrect += row.correct;
        nonTotal += row.total;
      }
    }
  }

  const hasMixedMind = stats.doctor > 0 && stats.nonDoctor > 0;
  const chaptersCount = Object.keys(stats.byChapter).length;
  const overallCorrect = history.reduce((acc, a) => acc + a.summary.correctCount, 0);
  const overallTotal = history.reduce((acc, a) => acc + a.summary.totalQuestions, 0);

  const catLabels = {
    knowledge: t('catKnowledge'),
    misunderstanding: t('catMisunderstanding'),
    conceptual: t('catConceptual'),
    'problem-solving': t('catProblemSolving'),
  } as const;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 rounded-2xl border border-slate-200 bg-white p-6 lg:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t('uniqueQuestions')}</p>
          <p className="font-display mt-1 text-2xl font-bold tabular-nums">{stats.total}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {stats.tf > 0 ? t('mcqTfLabel') : t('questionFormat')}
          </p>
          <p dir="ltr" className="font-display mt-1 text-start text-2xl font-bold tabular-nums">
            {stats.tf > 0 ? `${stats.mcqPercent}% / ${stats.tfPercent}%` : `${stats.mcqPercent}% MCQ`}
          </p>
        </div>
        {hasMixedMind ? (
          <>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('doctorMindStyle')}</p>
              <p dir="ltr" className="font-display mt-1 text-start text-2xl font-bold text-blue-700 tabular-nums dark:text-blue-400">
                {stats.doctor} ({stats.doctorPercent}%)
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('nonDoctorStyle')}</p>
              <p dir="ltr" className="font-display mt-1 text-start text-2xl font-bold text-teal-700 tabular-nums dark:text-teal-400">
                {stats.nonDoctor} ({stats.nonDoctorPercent}%)
              </p>
            </div>
          </>
        ) : (
          <>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('chaptersCovered')}</p>
              <p className="font-display mt-1 text-2xl font-bold text-blue-700 tabular-nums dark:text-blue-400">
                {chaptersCount > 0 ? chaptersCount : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('attemptsRecorded')}</p>
              <p className="font-display mt-1 text-2xl font-bold text-teal-700 tabular-nums dark:text-teal-400">
                {history.length}
              </p>
            </div>
          </>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          {t('cognitiveDistribution', { name: subjectName })}
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(['knowledge', 'misunderstanding', 'conceptual', 'problem-solving'] as const).map((cat) => (
            <div
              key={cat}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950"
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {catLabels[cat]}
              </p>
              <p className="font-display mt-1 text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
                {stats.byCategory[cat]}
              </p>
            </div>
          ))}
        </div>
      </div>

      {history.length > 0 && (
        <div className={`grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 ${docTotal > 0 && nonTotal > 0 ? 'sm:grid-cols-2' : ''}`}>
          {docTotal > 0 && nonTotal > 0 ? (
            <>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t('cumulativeDoctorAcc')}</p>
                <p dir="ltr" className="font-display mt-1 text-start text-3xl font-bold text-blue-700 tabular-nums dark:text-blue-400">
                  {`${Math.round((docCorrect / docTotal) * 1000) / 10}%`}
                </p>
                <p className="text-xs text-slate-500 tabular-nums">
                  {t('correctRatio', { correct: docCorrect, total: docTotal })}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t('cumulativeNonDoctorAcc')}</p>
                <p dir="ltr" className="font-display mt-1 text-start text-3xl font-bold text-teal-700 tabular-nums dark:text-teal-400">
                  {`${Math.round((nonCorrect / nonTotal) * 1000) / 10}%`}
                </p>
                <p className="text-xs text-slate-500 tabular-nums">
                  {t('correctRatio', { correct: nonCorrect, total: nonTotal })}
                </p>
              </div>
            </>
          ) : (
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t('cumulativeSubjectAcc', { name: subjectName })}
              </p>
              <p dir="ltr" className="font-display mt-1 text-start text-3xl font-bold text-blue-700 tabular-nums dark:text-blue-400">
                {overallTotal > 0 ? `${Math.round((overallCorrect / overallTotal) * 1000) / 10}%` : '—'}
              </p>
              <p className="text-xs text-slate-500 tabular-nums">
                {t('correctRatio', { correct: overallCorrect, total: overallTotal })}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
