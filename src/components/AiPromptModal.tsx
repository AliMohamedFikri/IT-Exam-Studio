import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ClipboardPaste, Copy, X } from 'lucide-react';
import {
  AiSchemaMode,
  buildAiExamPrompt,
  computePromptSplits,
} from '../utils/aiPromptBuilder';

interface AiPromptModalProps {
  subjectName: string;
  subjectCode?: string;
  defaultSchemaMode?: AiSchemaMode;
  defaultExamTitle?: string;
  onClose: () => void;
  onOpenSmartPaste?: () => void;
}

export function AiPromptModal({
  subjectName,
  subjectCode,
  defaultSchemaMode = 'bundle',
  defaultExamTitle = '',
  onClose,
  onOpenSmartPaste,
}: AiPromptModalProps) {
  const [schemaMode, setSchemaMode] = useState<AiSchemaMode>(defaultSchemaMode);
  const [totalQuestions, setTotalQuestions] = useState(30);
  const [mcqPercent, setMcqPercent] = useState(85);
  const [doctorPercent, setDoctorPercent] = useState(50);
  const [topicFocus, setTopicFocus] = useState('');
  const [examTitle, setExamTitle] = useState(defaultExamTitle);
  const [recommendedMinutes, setRecommendedMinutes] = useState(45);
  const [includeCognitiveBalance, setIncludeCognitiveBalance] = useState(true);
  const [copied, setCopied] = useState(false);
  const [copyFallbackHint, setCopyFallbackHint] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const splits = useMemo(
    () => computePromptSplits(totalQuestions, mcqPercent, doctorPercent),
    [totalQuestions, mcqPercent, doctorPercent],
  );

  const promptText = useMemo(
    () =>
      buildAiExamPrompt({
        schemaMode,
        subjectName,
        subjectCode,
        totalQuestions,
        mcqPercent,
        doctorPercent,
        topicFocus,
        examTitle,
        recommendedMinutes,
        includeCognitiveBalance,
      }),
    [
      schemaMode,
      subjectName,
      subjectCode,
      totalQuestions,
      mcqPercent,
      doctorPercent,
      topicFocus,
      examTitle,
      recommendedMinutes,
      includeCognitiveBalance,
    ],
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(promptText);
      setCopied(true);
      setCopyFallbackHint(false);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.select();
        try {
          document.execCommand('copy');
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2200);
        } catch {
          setCopyFallbackHint(true);
        }
      } else {
        setCopyFallbackHint(true);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-prompt-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="my-6 w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="ai-prompt-modal-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
              AI Copy Prompt
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Configure your exact exam schema, copy the prompt into any AI chat, then paste the returned JSON straight into IT Exam Studio.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Copy Prompt"
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Schema Mode Segmented Toggle */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setSchemaMode('bundle')}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                schemaMode === 'bundle'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Named Exam Bundle
            </button>
            <button
              type="button"
              onClick={() => setSchemaMode('array')}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                schemaMode === 'array'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              JSON Question Array
            </button>
          </div>

          <p className="font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
            {splits.mcqCount} MCQ · {splits.tfCount} T/F · {splits.doctorCount} Doc / {splits.nonDoctorCount} Non-Doc
          </p>
        </div>

        {/* Quick Builder Controls */}
        <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-950">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Total Questions
            <input
              type="number"
              min={1}
              max={200}
              value={totalQuestions}
              onChange={(e) => setTotalQuestions(Math.max(1, Math.min(200, Number(e.target.value) || 1)))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <div className="mt-1.5 flex gap-1.5">
              {[20, 30, 60, 90].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setTotalQuestions(preset);
                    setRecommendedMinutes(Math.max(15, Math.round(preset * 1.5)));
                  }}
                  className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums ${
                    totalQuestions === preset
                      ? 'border-blue-700 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </label>

          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            MCQ / T/F Split ({splits.mcqPercent}% / {splits.tfPercent}%)
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={mcqPercent}
              onChange={(e) => setMcqPercent(Number(e.target.value))}
              className="mt-2.5 w-full accent-blue-700"
            />
            <span className="mt-1 block font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
              {splits.mcqCount} MCQ · {splits.tfCount} True/False
            </span>
          </label>

          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Doctor / Non-Doctor ({splits.doctorPercent}% / {splits.nonDoctorPercent}%)
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={doctorPercent}
              onChange={(e) => setDoctorPercent(Number(e.target.value))}
              className="mt-2.5 w-full accent-blue-700"
            />
            <span className="mt-1 block font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
              {splits.doctorCount} Doctor · {splits.nonDoctorCount} Non-Doctor
            </span>
          </label>
        </div>

        {/* Optional Metadata */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {schemaMode === 'bundle' && (
            <>
              <label className="text-xs font-medium text-slate-700 sm:col-span-2 dark:text-slate-300">
                Exam Title (optional)
                <input
                  type="text"
                  value={examTitle}
                  onChange={(e) => setExamTitle(e.target.value)}
                  placeholder={`e.g., ${subjectName} Midterm Mock`}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </label>
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Time Limit (min)
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={recommendedMinutes}
                  onChange={(e) => setRecommendedMinutes(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </label>
            </>
          )}
          <label className={`text-xs font-medium text-slate-700 dark:text-slate-300 ${schemaMode === 'bundle' ? 'sm:col-span-2' : 'sm:col-span-2'}`}>
            Topic / Chapter Focus (optional)
            <input
              type="text"
              value={topicFocus}
              onChange={(e) => setTopicFocus(e.target.value)}
              placeholder="e.g., Chapter 3–4, Deadlocks, CPU Scheduling..."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </label>
          <label className="flex items-center gap-2 self-end pb-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={includeCognitiveBalance}
              onChange={(e) => setIncludeCognitiveBalance(e.target.checked)}
              className="h-4 w-4 accent-blue-700"
            />
            Balance 4 cognitive categories
          </label>
        </div>

        {/* Live Read-Only Prompt Preview */}
        <div className="mt-4">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Live Prompt Preview
            <textarea
              ref={textareaRef}
              readOnly
              rows={9}
              value={promptText}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
            />
          </label>
          {copyFallbackHint && (
            <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
              Clipboard access was blocked — press Ctrl+C / Cmd+C to copy the selected prompt above.
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          {onOpenSmartPaste ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSmartPaste();
              }}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
              Paste Result Now
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors ${
                copied
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500'
              }`}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy Prompt
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
