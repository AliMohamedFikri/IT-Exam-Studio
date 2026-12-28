import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  Question,
  QuestionCategory,
  QuestionFormat,
  QuestionMindStyle,
} from '../types/exam';
import { makeId } from '../utils/workspaceStore';

interface QuestionEditorModalProps {
  subjectId: string;
  initial: Question | null;
  onCancel: () => void;
  onSave: (q: Question) => void;
}

export function QuestionEditorModal({
  subjectId,
  initial,
  onCancel,
  onSave,
}: QuestionEditorModalProps) {
  const [format, setFormat] = useState<QuestionFormat>(initial?.format ?? 'mcq');
  const [chapterInput, setChapterInput] = useState<string>(
    initial?.chapter !== undefined ? String(initial.chapter) : '',
  );
  const [topic, setTopic] = useState(initial?.topic ?? '');
  const [category, setCategory] = useState<QuestionCategory>(initial?.category ?? 'conceptual');
  const [mindStyle, setMindStyle] = useState<QuestionMindStyle>(initial?.mindStyle ?? 'doctor');
  const [stem, setStem] = useState(initial?.stem ?? '');
  const [options, setOptions] = useState<string[]>(
    initial?.format === 'mcq' && initial.options.length === 4
      ? [...initial.options]
      : ['', '', '', ''],
  );
  const [correctIndex, setCorrectIndex] = useState(initial?.correctIndex ?? 0);
  const [explanation, setExplanation] = useState(initial?.explanation ?? '');
  const [examTip, setExamTip] = useState(initial?.examTip ?? '');
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (stem.trim().length < 5) {
      setError('Question stem must be at least 5 characters.');
      return;
    }
    if (explanation.trim().length < 3) {
      setError('Please include a brief explanation.');
      return;
    }
    let finalOpts: string[] = ['True', 'False'];
    if (format === 'mcq') {
      finalOpts = options.map((o) => o.trim());
      if (finalOpts.some((o) => !o)) {
        setError('All 4 MCQ options are required.');
        return;
      }
      if (new Set(finalOpts.map((o) => o.toLowerCase())).size < 4) {
        setError('All 4 MCQ options must be unique.');
        return;
      }
    }

    let parsedChapter: number | undefined;
    const trimmedChapter = chapterInput.trim();
    if (trimmedChapter !== '') {
      const num = Number(trimmedChapter);
      if (!Number.isFinite(num) || num < 1 || num > 50) {
        setError('Chapter number must be between 1 and 50 (or leave blank).');
        return;
      }
      parsedChapter = Math.round(num * 10) / 10;
    }

    const saved: Question = {
      ...(initial ?? {}),
      id: initial?.id ?? makeId('q'),
      subjectId,
      chapter: parsedChapter,
      topic: topic.trim() || 'General',
      format,
      category,
      mindStyle,
      stem: stem.trim(),
      options: finalOpts,
      correctIndex: format === 'tf' ? (correctIndex === 1 ? 1 : 0) : correctIndex,
      explanation: explanation.trim(),
      examTip: examTip.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };
    onSave(saved);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="q-editor-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="my-6 w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="q-editor-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {initial ? 'Edit Question' : 'Add Question'}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close editor"
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Format
            <select
              value={format}
              onChange={(e) => {
                const next = e.target.value as QuestionFormat;
                setFormat(next);
                if (next === 'tf' && correctIndex > 1) setCorrectIndex(0);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="mcq">Multiple Choice (4 Choices)</option>
              <option value="tf">True / False</option>
            </select>
          </label>

          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Chapter (optional, e.g., 1 or 2.1)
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
              placeholder="e.g., 1, 2.1, 3.1"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </label>

          <label className="text-xs font-medium text-slate-700 sm:col-span-2 dark:text-slate-300">
            Topic
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Sorting Algorithms"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </label>

          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Cognitive Category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as QuestionCategory)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="knowledge">Knowledge</option>
              <option value="misunderstanding">Misunderstanding & Traps</option>
              <option value="conceptual">Conceptual</option>
              <option value="problem-solving">Problem Solving</option>
            </select>
          </label>

          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Mind Style
            <select
              value={mindStyle}
              onChange={(e) => setMindStyle(e.target.value as QuestionMindStyle)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="doctor">Doctor-Mind Style</option>
              <option value="non-doctor">Non-Doctor Style</option>
            </select>
          </label>
        </div>

        <label className="mt-4 block text-xs font-medium text-slate-700 dark:text-slate-300">
          Question Stem
          <textarea
            rows={2}
            value={stem}
            onChange={(e) => setStem(e.target.value)}
            placeholder="Write the full question prompt..."
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </label>

        {format === 'mcq' ? (
          <div className="mt-4 space-y-2">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Options (select the correct answer)
            </p>
            {['A', 'B', 'C', 'D'].map((letter, idx) => (
              <div key={letter} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="correct-option"
                  aria-label={`Mark option ${letter} as correct`}
                  checked={correctIndex === idx}
                  onChange={() => setCorrectIndex(idx)}
                  className="h-4 w-4 accent-emerald-600"
                />
                <span className="w-5 font-mono text-xs font-semibold text-slate-500">{letter}</span>
                <input
                  type="text"
                  value={options[idx] ?? ''}
                  onChange={(e) =>
                    setOptions((prev) => prev.map((val, i) => (i === idx ? e.target.value : val)))
                  }
                  placeholder={`Option ${letter}`}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-4 flex gap-4">
            {['True', 'False'].map((label, idx) => (
              <label key={label} className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                <input
                  type="radio"
                  name="tf-correct"
                  checked={correctIndex === idx}
                  onChange={() => setCorrectIndex(idx)}
                  className="h-4 w-4 accent-emerald-600"
                />
                {label}
              </label>
            ))}
          </div>
        )}

        <label className="mt-4 block text-xs font-medium text-slate-700 dark:text-slate-300">
          Explanation
          <textarea
            rows={2}
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            placeholder="Explain why the correct answer is right..."
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </label>

        <label className="mt-3 block text-xs font-medium text-slate-700 dark:text-slate-300">
          Exam Tip (optional)
          <input
            type="text"
            value={examTip}
            onChange={(e) => setExamTip(e.target.value)}
            placeholder="Highlight any common trap or shortcut..."
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </label>

        {error && <p className="mt-3 text-xs text-red-600 dark:text-red-400">{error}</p>}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {initial ? 'Save Changes' : 'Add Question'}
          </button>
        </div>
      </form>
    </div>
  );
}
