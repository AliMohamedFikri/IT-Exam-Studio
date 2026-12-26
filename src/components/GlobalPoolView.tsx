import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Download,
  Globe,
  RefreshCw,
  Search,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { GlobalPoolItem, Question, WorkspaceState } from '../types/exam';
import {
  deleteGlobalPoolItem,
  fetchGlobalPoolItems,
  fetchGlobalPoolQuestions,
  publishToGlobalPool,
} from '../lib/cloudService';
import { firebaseDiagnostics, isFirebaseConfigured } from '../lib/firebase';
import {
  getExamQuestions,
  getSemestersByGrade,
  getSortedGrades,
  getSubjectExams,
} from '../utils/workspaceStore';
import { ConfirmModal } from './ActionDialogs';

interface GlobalPoolViewProps {
  workspace: WorkspaceState;
  currentUser: { uid: string; displayName: string } | null;
  onRequestSignIn: () => void;
  onOpenSettings?: () => void;
  onCopyFromPool: (
    item: GlobalPoolItem,
    questions: Question[],
    target: { semesterId: string; existingSubjectId?: string; newSubjectName?: string },
  ) => void;
}

export function GlobalPoolView({
  workspace,
  currentUser,
  onRequestSignIn,
  onOpenSettings,
  onCopyFromPool,
}: GlobalPoolViewProps) {
  const [items, setItems] = useState<GlobalPoolItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'subject' | 'exam' | 'mine'>('all');
  const [previewItem, setPreviewItem] = useState<GlobalPoolItem | null>(null);
  const [previewQuestions, setPreviewQuestions] = useState<Question[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<GlobalPoolItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadPool = async () => {
    if (!isFirebaseConfigured) {
      setItems([]);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchGlobalPoolItems();
      setItems(data);
    } catch {
      setError('Could not load the Global Pool right now. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPool();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (kindFilter === 'mine' && item.authorUid !== currentUser?.uid) return false;
      if ((kindFilter === 'subject' || kindFilter === 'exam') && item.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subjectName.toLowerCase().includes(q) ||
        item.authorName.toLowerCase().includes(q) ||
        item.gradeTag.toLowerCase().includes(q)
      );
    });
  }, [items, search, kindFilter, currentUser?.uid]);

  const openPreview = async (item: GlobalPoolItem) => {
    setPreviewItem(item);
    setPreviewLoading(true);
    try {
      const qs = await fetchGlobalPoolQuestions(item.id);
      setPreviewQuestions(qs);
    } catch {
      setPreviewQuestions([]);
    } finally {
      setPreviewLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-wide text-blue-700 dark:text-blue-400">
            Community Shared Subjects & Exams
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Global Pool
          </h1>
          <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Discover subjects and exams shared by classmates, preview sample questions, and add independent editable copies to your own account. Personal scores and emails are never shared.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={loadPool}
            disabled={loading}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => (currentUser ? setShowPublishModal(true) : onRequestSignIn())}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            {currentUser ? 'Share to Pool' : 'Sign in to Share'}
          </button>
        </div>
      </header>

      {toast && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          {toast}
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search Global Pool</span>
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, subject, grade tag, or author..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </label>

        <div className="flex shrink-0 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'subject', label: 'Subjects' },
              { id: 'exam', label: 'Exams' },
              ...(currentUser ? [{ id: 'mine', label: 'Mine' }] : []),
            ] as { id: 'all' | 'subject' | 'exam' | 'mine'; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setKindFilter(tab.id)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold ${
                kindFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Pool Grid */}
      {!isFirebaseConfigured ? (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <Globe className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" aria-hidden="true" />
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Global Pool requires Firebase secrets
          </p>
          <p className="mx-auto max-w-lg text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            This build is running in Local Guest Mode targeting <span className="font-mono">{firebaseDiagnostics.projectId}</span> without build-time <span className="font-mono">VITE_FIREBASE_*</span> secrets. Add them in GitHub Actions Secrets and re-run Deploy Pages to enable community sharing.
          </p>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
            >
              Open Connection Diagnostics
            </button>
          )}
        </div>
      ) : loading ? (
        <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
          Loading Global Pool…
        </p>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <Globe className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" aria-hidden="true" />
          <p className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
            No shared items found
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Be the first to share a subject or exam with classmates using the Share to Pool button.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const isMine = currentUser?.uid === item.authorUid;
            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                      {item.kind === 'subject' ? 'Subject Pack' : 'Single Exam'}
                    </span>
                    {item.gradeTag && (
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        {item.gradeTag}
                      </span>
                    )}
                  </div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </h2>
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {item.subjectName} · by {item.authorName}
                  </p>
                  {item.description && (
                    <p className="line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                      {item.description}
                    </p>
                  )}
                  <p className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                    {item.examCount} {item.examCount === 1 ? 'exam' : 'exams'} · {item.questionCount} Q ({item.mcqCount} MCQ / {item.tfCount} T/F)
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openPreview(item)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Preview & Add
                  </button>
                  {isMine && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Remove ${item.title} from Global Pool`}
                      className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Preview & Copy to My Account Modal */}
      {previewItem && (
        <PoolPreviewModal
          item={previewItem}
          questions={previewQuestions}
          loading={previewLoading}
          workspace={workspace}
          onClose={() => {
            setPreviewItem(null);
            setPreviewQuestions([]);
          }}
          onCopy={(target) => {
            onCopyFromPool(previewItem, previewQuestions, target);
            setToast(`Added "${previewItem.title}" as an independent editable copy to your workspace.`);
            setPreviewItem(null);
            setPreviewQuestions([]);
          }}
        />
      )}

      {/* Publish to Global Pool Modal */}
      {showPublishModal && currentUser && (
        <PublishPoolModal
          workspace={workspace}
          authorUid={currentUser.uid}
          authorName={currentUser.displayName}
          onClose={() => setShowPublishModal(false)}
          onPublished={(created) => {
            setItems((prev) => [created, ...prev]);
            setShowPublishModal(false);
            setToast(`Published "${created.title}" to the Global Pool.`);
          }}
        />
      )}

      {deleteTarget && (
        <ConfirmModal
          title={`Remove "${deleteTarget.title}" from Global Pool?`}
          description="People who already copied it keep their independent copies. Your private workspace copy is not affected."
          confirmLabel="Unpublish"
          destructive
          onCancel={() => setDeleteTarget(null)}
          onConfirm={async () => {
            await deleteGlobalPoolItem(deleteTarget.id);
            setItems((prev) => prev.filter((x) => x.id !== deleteTarget.id));
            setDeleteTarget(null);
            setToast('Removed from Global Pool.');
          }}
        />
      )}
    </div>
  );
}

function PoolPreviewModal({
  item,
  questions,
  loading,
  workspace,
  onClose,
  onCopy,
}: {
  item: GlobalPoolItem;
  questions: Question[];
  loading: boolean;
  workspace: WorkspaceState;
  onClose: () => void;
  onCopy: (target: { semesterId: string; existingSubjectId?: string; newSubjectName?: string }) => void;
}) {
  const grades = getSortedGrades(workspace);
  const semesterOptions = grades.flatMap((g) =>
    getSemestersByGrade(workspace, g.id).map((s) => ({
      value: s.id,
      label: `${g.name} — ${s.name}`,
    })),
  );
  const [semesterId, setSemesterId] = useState(semesterOptions[semesterOptions.length - 1]?.value ?? semesterOptions[0]?.value ?? '');
  const [destMode, setDestMode] = useState<'new' | 'existing'>(item.kind === 'subject' ? 'new' : workspace.subjects.length > 0 ? 'existing' : 'new');
  const [existingSubjectId, setExistingSubjectId] = useState(workspace.subjects[0]?.id ?? '');
  const [newSubjectName, setNewSubjectName] = useState(item.subjectName || item.title);

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="my-6 w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-400">
              {item.kind === 'subject' ? 'Shared Subject Pack' : 'Shared Exam'} · by {item.authorName}
            </p>
            <h2 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-slate-100">
              {item.title}
            </h2>
            <p className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {item.examCount} exams · {item.questionCount} questions ({item.mcqCount} MCQ / {item.tfCount} T/F)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Sample Questions */}
        <div className="mt-4 space-y-2">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Sample Questions</p>
          {loading ? (
            <p className="rounded-xl border border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-800">
              Loading questions…
            </p>
          ) : (
            <div className="max-h-44 divide-y divide-slate-200 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950">
              {questions.slice(0, 6).map((q, idx) => (
                <div key={q.id} className="p-3 text-xs">
                  <p className="font-medium text-slate-900 dark:text-slate-100">
                    {idx + 1}. {q.stem}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {q.format.toUpperCase()} · {q.topic}
                  </p>
                </div>
              ))}
              {questions.length === 0 && (
                <p className="p-4 text-center text-xs text-slate-500">No preview questions loaded.</p>
              )}
            </div>
          )}
        </div>

        {/* Destination Picker */}
        <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Add to My Account as an independent copy
          </p>
          <div className="flex rounded-lg bg-slate-200/70 p-0.5 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setDestMode('new')}
              className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold ${
                destMode === 'new' ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Create New Subject
            </button>
            <button
              type="button"
              disabled={workspace.subjects.length === 0}
              onClick={() => setDestMode('existing')}
              className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold disabled:opacity-40 ${
                destMode === 'existing' ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Add to Existing Subject
            </button>
          </div>

          {destMode === 'new' ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                New Subject Name
                <input
                  type="text"
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </label>
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Target Grade / Semester
                <select
                  value={semesterId}
                  onChange={(e) => setSemesterId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  {semesterOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : (
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Existing Subject
              <select
                value={existingSubjectId}
                onChange={(e) => setExistingSubjectId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                {workspace.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading || questions.length === 0}
            onClick={() =>
              onCopy(
                destMode === 'new'
                  ? { semesterId, newSubjectName: newSubjectName.trim() || item.subjectName }
                  : { semesterId, existingSubjectId },
              )
            }
            className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-40 dark:bg-blue-600"
          >
            Add to My Account
          </button>
        </div>
      </div>
    </div>
  );
}

function PublishPoolModal({
  workspace,
  authorUid,
  authorName,
  onClose,
  onPublished,
}: {
  workspace: WorkspaceState;
  authorUid: string;
  authorName: string;
  onClose: () => void;
  onPublished: (item: GlobalPoolItem) => void;
}) {
  const [kind, setKind] = useState<'exam' | 'subject'>('exam');
  const [subjectId, setSubjectId] = useState(workspace.subjects[0]?.id ?? '');
  const subjectExams = useMemo(
    () => (subjectId ? getSubjectExams(workspace, subjectId) : []),
    [workspace, subjectId],
  );
  const [examId, setExamId] = useState(subjectExams[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [gradeTag, setGradeTag] = useState('4th Grade');
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setExamId(subjectExams[0]?.id ?? '');
  }, [subjectId, subjectExams]);

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    const subject = workspace.subjects.find((s) => s.id === subjectId);
    if (!subject) {
      setError('Pick a subject first.');
      return;
    }

    const selectedExams =
      kind === 'subject'
        ? subjectExams.map((ex) => ({ exam: ex, questions: getExamQuestions(workspace, ex) }))
        : subjectExams
            .filter((ex) => ex.id === examId)
            .map((ex) => ({ exam: ex, questions: getExamQuestions(workspace, ex) }));

    const totalQ = selectedExams.reduce((acc, item) => acc + item.questions.length, 0);
    if (selectedExams.length === 0 || totalQ === 0) {
      setError('Selected item has no questions to share.');
      return;
    }

    setPublishing(true);
    setError('');
    try {
      const created = await publishToGlobalPool(authorUid, authorName, {
        kind,
        title: title.trim() || (kind === 'subject' ? subject.name : selectedExams[0].exam.title),
        description: description.trim(),
        subjectName: subject.name,
        gradeTag: gradeTag.trim(),
        exams: selectedExams,
      });
      onPublished(created);
    } catch {
      setError('Could not publish right now. Please try again.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget && !publishing) onClose();
      }}
    >
      <form
        onSubmit={handlePublish}
        className="my-6 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Share to Global Pool</h2>
          <button type="button" onClick={onClose} aria-label="Close publish modal" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Publishes a read-only snapshot of questions and exam structure. Your email, scores, and attempt history are never included.
        </p>

        <div className="mt-4 flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
          {(['exam', 'subject'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${
                kind === k ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Single Exam
              {k === 'subject' ? ' (Entire Subject)' : ''}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-3">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Subject
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              {workspace.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>

          {kind === 'exam' && (
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Exam
              <select
                value={examId}
                onChange={(e) => setExamId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {subjectExams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title} ({ex.questionIds.length} Q)
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="text-xs font-medium text-slate-700 sm:col-span-2 dark:text-slate-300">
              Public Title (optional)
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Uses original title if blank"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Grade Tag
              <input
                type="text"
                value={gradeTag}
                onChange={(e) => setGradeTag(e.target.value)}
                placeholder="e.g., 4th Grade"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
          </div>

          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Description (optional)
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summarize topics or exam difficulty..."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
        </div>

        {error && <p className="mt-3 text-xs text-red-600 dark:text-red-400">{error}</p>}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={publishing}
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={publishing}
            className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
          >
            {publishing ? 'Publishing…' : 'Publish to Pool'}
          </button>
        </div>
      </form>
    </div>
  );
}
