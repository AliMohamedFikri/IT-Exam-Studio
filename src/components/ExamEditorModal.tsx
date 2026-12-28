import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ClipboardPaste,
  Copy,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ExamDefinition, Question } from '../types/exam';
import { CATEGORY_LABELS, MIND_LABELS } from '../utils/examEngine';
import {
  exportExamBundleToJson,
  exportQuestionsToCsv,
  triggerFileDownload,
} from '../utils/importExport';
import { makeId } from '../utils/workspaceStore';
import { QuestionEditorModal } from './QuestionEditorModal';
import { SmartImportModal } from './SmartImportModal';
import { AiPromptModal } from './AiPromptModal';

interface ExamEditorModalProps {
  subjectId: string;
  subjectName: string;
  subjectCode?: string;
  /** Initial exam to edit, or null when creating a new exam. */
  initial: ExamDefinition | null;
  /** Resolved question map across the workspace (so existing questions display cleanly). */
  questionMap: Record<string, Question>;
  /** All questions available in this subject (for optional "Pick from Subject" when building custom mocks). */
  subjectQuestions: Question[];
  onCancel: () => void;
  onSave: (exam: ExamDefinition, editedQuestions: Question[]) => void;
}

export function ExamEditorModal({
  subjectId,
  subjectName,
  subjectCode,
  initial,
  questionMap,
  subjectQuestions,
  onCancel,
  onSave,
}: ExamEditorModalProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [subtitle, setSubtitle] = useState(initial?.subtitle ?? '');
  const [kind, setKind] = useState<'chapter' | 'final' | 'custom'>(
    initial?.kind === 'chapter' || initial?.kind === 'final' ? initial.kind : 'custom',
  );
  const [chapterInput, setChapterInput] = useState<string>(
    initial?.chapter !== undefined ? String(initial.chapter) : '1',
  );
  const [finalIndex, setFinalIndex] = useState<1 | 2 | 3>(initial?.finalIndex ?? 1);
  const [minutes, setMinutes] = useState(initial?.recommendedMinutes ?? 45);
  const [error, setError] = useState('');

  // Ordered local list of questions scoped strictly to THIS exam
  const [localQuestions, setLocalQuestions] = useState<Question[]>(() => {
    if (!initial) return [];
    const list: Question[] = [];
    for (const qid of initial.questionIds) {
      if (questionMap[qid]) list.push(questionMap[qid]);
    }
    return list;
  });

  const [tab, setTab] = useState<'questions' | 'pick'>('questions');
  const [search, setSearch] = useState('');
  const [editingQ, setEditingQ] = useState<Question | 'new' | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [showAiPrompt, setShowAiPrompt] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !editingQ && !showImport && !showAiPrompt) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel, editingQ, showImport, showAiPrompt]);

  const filteredQuestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return localQuestions.filter((item) => {
      if (!q) return true;
      return item.stem.toLowerCase().includes(q) || item.topic.toLowerCase().includes(q);
    });
  }, [localQuestions, search]);

  const localIds = useMemo(() => new Set(localQuestions.map((q) => q.id)), [localQuestions]);
  const pickableQuestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subjectQuestions.filter((item) => {
      if (localIds.has(item.id)) return false;
      if (!q) return true;
      return item.stem.toLowerCase().includes(q) || item.topic.toLowerCase().includes(q);
    });
  }, [subjectQuestions, localIds, search]);

  const mcqCount = localQuestions.filter((q) => q.format === 'mcq').length;
  const tfCount = localQuestions.length - mcqCount;

  const moveQuestion = (id: string, dir: 'up' | 'down') => {
    setLocalQuestions((prev) => {
      const idx = prev.findIndex((x) => x.id === id);
      if (idx === -1) return prev;
      const swap = dir === 'up' ? idx - 1 : idx + 1;
      if (swap < 0 || swap >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[swap]] = [next[swap], next[idx]];
      return next;
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Exam title is required.');
      return;
    }
    if (localQuestions.length === 0) {
      setError('Add or import at least 1 question for this exam.');
      return;
    }

    let parsedChapter: number | undefined;
    if (kind === 'chapter') {
      const raw = chapterInput.trim();
      const num = Number(raw);
      if (!raw || !Number.isFinite(num) || num < 1 || num > 50) {
        setError('Chapter number must be between 1 and 50 (up to 1 decimal place, e.g., 1 or 2.1).');
        return;
      }
      parsedChapter = Math.round(num * 10) / 10;
    }

    const exam: ExamDefinition = {
      ...(initial ?? {}),
      id: initial?.id ?? makeId('exam'),
      subjectId,
      kind,
      chapter: kind === 'chapter' ? parsedChapter : undefined,
      finalIndex: kind === 'final' ? finalIndex : undefined,
      title: title.trim(),
      subtitle: subtitle.trim() || `${localQuestions.length} questions · ${mcqCount} MCQ / ${tfCount} T/F`,
      recommendedMinutes: Math.max(5, Math.min(300, Number(minutes) || 30)),
      questionIds: localQuestions.map((q) => q.id),
      updatedAt: new Date().toISOString(),
    };
    onSave(exam, localQuestions);
  };

  const slug =
    (title.trim() || subjectName)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'exam';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exam-editor-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !editingQ && !showImport && !showAiPrompt) onCancel();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="my-6 flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 id="exam-editor-modal-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {initial ? `Edit Exam — ${initial.title}` : 'Create New Exam'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {localQuestions.length} {localQuestions.length === 1 ? 'question' : 'questions'} · {mcqCount} MCQ / {tfCount} T/F
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close exam editor"
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Exam Metadata */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="text-xs font-medium text-slate-700 sm:col-span-2 dark:text-slate-300">
              Exam Title
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setError('');
                }}
                placeholder="e.g., Midterm Practice Exam"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Time Limit (min)
              <input
                type="number"
                min={5}
                max={300}
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Exam Type
              <select
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value as 'chapter' | 'final' | 'custom');
                  setError('');
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="chapter">Chapter Exam</option>
                <option value="final">Final Mock</option>
                <option value="custom">Custom Exam</option>
              </select>
            </label>
            {kind === 'chapter' && (
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Chapter (e.g., 1, 2.1, 3.1)
                <input
                  type="number"
                  min={1}
                  max={50}
                  step="0.1"
                  value={chapterInput}
                  onChange={(e) => {
                    setChapterInput(e.target.value);
                    setError('');
                  }}
                  placeholder="1"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </label>
            )}
            {kind === 'final' && (
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Final #
                <select
                  value={finalIndex}
                  onChange={(e) => setFinalIndex(Number(e.target.value) as 1 | 2 | 3)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value={1}>Final 1</option>
                  <option value={2}>Final 2</option>
                  <option value={3}>Final 3</option>
                </select>
              </label>
            )}
            <label
              className={`text-xs font-medium text-slate-700 dark:text-slate-300 ${
                kind === 'custom' ? 'sm:col-span-2' : 'sm:col-span-1'
              }`}
            >
              Description (optional)
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Chapters, scope, or focus notes..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
          </div>

          {/* Per-Exam Question Toolbar */}
          <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setTab('questions');
                    setSearch('');
                  }}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold ${
                    tab === 'questions'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Exam Questions ({localQuestions.length})
                </button>
                {subjectQuestions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setTab('pick');
                      setSearch('');
                    }}
                    className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold ${
                      tab === 'pick'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Add Existing ({pickableQuestions.length})
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditingQ('new')}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Question
                </button>
                <button
                  type="button"
                  onClick={() => setShowAiPrompt(true)}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  AI Copy Prompt
                </button>
                <button
                  type="button"
                  onClick={() => setShowImport(true)}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
                  Smart Paste
                </button>
                {localQuestions.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        triggerFileDownload(
                          `${slug}-bundle.json`,
                          exportExamBundleToJson(
                            title.trim() || 'Exam',
                            subtitle.trim(),
                            minutes,
                            localQuestions,
                          ),
                          'application/json',
                        )
                      }
                      aria-label="Export exam bundle as JSON"
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                      JSON
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        triggerFileDownload(
                          `${slug}.csv`,
                          exportQuestionsToCsv(localQuestions),
                          'text/csv;charset=utf-8',
                        )
                      }
                      aria-label="Export exam questions as CSV"
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                      CSV
                    </button>
                  </>
                )}
              </div>
            </div>

            <label className="relative block">
              <span className="sr-only">Search questions</span>
              <Search className="pointer-events-none absolute left-3 top-2 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  tab === 'questions'
                    ? 'Filter questions in this exam...'
                    : 'Filter existing subject questions to add...'
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>

            {tab === 'questions' ? (
              <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {filteredQuestions.map((q) => {
                  const fullIdx = localQuestions.findIndex((x) => x.id === q.id);
                  return (
                    <div
                      key={q.id}
                      className="flex flex-col justify-between gap-2 bg-white p-3 hover:bg-slate-50/70 sm:flex-row sm:items-start dark:bg-slate-950 dark:hover:bg-slate-900"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                            #{fullIdx + 1}
                          </span>
                          <span>{q.format.toUpperCase()}</span>
                          <span aria-hidden="true">·</span>
                          <span>{q.topic}</span>
                          <span aria-hidden="true">·</span>
                          <span>{CATEGORY_LABELS[q.category]}</span>
                          <span aria-hidden="true">·</span>
                          <span className={q.mindStyle === 'doctor' ? 'text-blue-700 dark:text-blue-400' : 'text-teal-700 dark:text-teal-400'}>
                            {MIND_LABELS[q.mindStyle]}
                          </span>
                        </p>
                        <p className="text-xs font-medium text-slate-900 dark:text-slate-100">
                          {q.stem}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Answer:{' '}
                          {q.format === 'mcq'
                            ? `${['A', 'B', 'C', 'D'][q.correctIndex]} — ${q.options[q.correctIndex]}`
                            : q.options[q.correctIndex]}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          disabled={fullIdx <= 0}
                          onClick={() => moveQuestion(q.id, 'up')}
                          aria-label="Move question up"
                          className="rounded border border-slate-200 p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          <ArrowUp className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={fullIdx >= localQuestions.length - 1}
                          onClick={() => moveQuestion(q.id, 'down')}
                          aria-label="Move question down"
                          className="rounded border border-slate-200 p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          <ArrowDown className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingQ(q)}
                          aria-label="Edit question"
                          className="rounded border border-slate-200 p-1 text-slate-600 hover:border-blue-600 hover:text-blue-700 dark:border-slate-700 dark:text-slate-300"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setLocalQuestions((prev) => prev.filter((item) => item.id !== q.id))
                          }
                          aria-label="Remove question from exam"
                          className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {filteredQuestions.length === 0 && (
                  <div className="bg-slate-50 px-4 py-8 text-center dark:bg-slate-950">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {localQuestions.length === 0
                        ? 'No questions in this exam yet'
                        : 'No questions match your search'}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {localQuestions.length === 0
                        ? 'Use Add Question, AI Copy Prompt, or Smart Paste above to populate this exam.'
                        : 'Try clearing the search box.'}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="max-h-64 divide-y divide-slate-200 overflow-y-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {pickableQuestions.slice(0, 80).map((q) => (
                  <div
                    key={q.id}
                    className="flex items-start justify-between gap-3 bg-white p-3 dark:bg-slate-950"
                  >
                    <div className="min-w-0 flex-1 text-xs">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {q.format.toUpperCase()} · {q.topic} · {MIND_LABELS[q.mindStyle]}
                      </p>
                      <p className="mt-0.5 text-slate-900 dark:text-slate-100">{q.stem}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLocalQuestions((prev) => [...prev, q])}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                      Add
                    </button>
                  </div>
                ))}
                {pickableQuestions.length === 0 && (
                  <p className="py-6 text-center text-xs text-slate-500">
                    All matching questions are already inside this exam.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 dark:border-slate-800 dark:bg-slate-950">
          <div className="text-xs text-red-600 dark:text-red-400">{error}</div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {initial ? 'Save Exam' : 'Create Exam'}
            </button>
          </div>
        </div>
      </form>

      {editingQ && (
        <QuestionEditorModal
          subjectId={subjectId}
          initial={editingQ === 'new' ? null : editingQ}
          onCancel={() => setEditingQ(null)}
          onSave={(saved) => {
            setLocalQuestions((prev) => {
              const exists = prev.some((x) => x.id === saved.id);
              return exists ? prev.map((x) => (x.id === saved.id ? saved : x)) : [...prev, saved];
            });
            setEditingQ(null);
            setError('');
          }}
        />
      )}

      {showImport && (
        <SmartImportModal
          subjectId={subjectId}
          mode="append-to-exam"
          targetExamTitle={title.trim() || 'this exam'}
          onCancel={() => setShowImport(false)}
          onOpenAiPrompt={() => setShowAiPrompt(true)}
          onImportQuestions={(qs) => {
            setLocalQuestions((prev) => [...prev, ...qs]);
            setShowImport(false);
            setError('');
          }}
        />
      )}

      {showAiPrompt && (
        <AiPromptModal
          subjectName={subjectName}
          subjectCode={subjectCode}
          defaultSchemaMode="array"
          defaultExamTitle={title.trim()}
          onClose={() => setShowAiPrompt(false)}
          onOpenSmartPaste={() => setShowImport(true)}
        />
      )}
    </div>
  );
}
