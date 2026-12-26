import { useEffect, useState } from 'react';
import { CheckCircle2, Copy, Download, Sparkles, Upload, X } from 'lucide-react';
import { Question } from '../types/exam';
import {
  ImportValidationResult,
  getCsvTemplate,
  getJsonTemplate,
  triggerFileDownload,
  validateSmartImport,
} from '../utils/importExport';

interface SmartImportModalProps {
  subjectId: string;
  /** 'create-exam' imports a named bundle as a new exam (or wraps an array into a new exam); 'append-to-exam' appends valid rows to an existing exam. */
  mode: 'create-exam' | 'append-to-exam';
  targetExamTitle?: string;
  onCancel: () => void;
  onOpenAiPrompt: () => void;
  onImportQuestions?: (questions: Question[]) => void;
  onImportBundle?: (bundle: {
    title: string;
    subtitle: string;
    recommendedMinutes: number;
    questions: Question[];
  }) => void;
}

export function SmartImportModal({
  subjectId,
  mode,
  targetExamTitle,
  onCancel,
  onOpenAiPrompt,
  onImportQuestions,
  onImportBundle,
}: SmartImportModalProps) {
  const [formatHint, setFormatHint] = useState<'auto' | 'json' | 'csv'>('auto');
  const [rawText, setRawText] = useState('');
  const [validation, setValidation] = useState<ImportValidationResult | null>(null);
  const [bundleTitle, setBundleTitle] = useState('');
  const [bundleSubtitle, setBundleSubtitle] = useState('');
  const [bundleMinutes, setBundleMinutes] = useState(30);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const runValidation = (text: string, hint: 'auto' | 'json' | 'csv') => {
    const res = validateSmartImport(text, subjectId, hint);
    setValidation(res);
    if (res.bundleMeta) {
      setBundleTitle(res.bundleMeta.title);
      setBundleSubtitle(res.bundleMeta.subtitle);
      setBundleMinutes(res.bundleMeta.recommendedMinutes);
    } else if (mode === 'create-exam' && res.validRows.length > 0 && !bundleTitle) {
      setBundleTitle('Imported Exam');
      setBundleSubtitle(`${res.validRows.length} questions · Smart Paste import`);
      setBundleMinutes(Math.max(15, Math.round(res.validRows.length * 1.5)));
    }
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const hint = file.name.toLowerCase().endsWith('.csv') ? 'csv' : 'auto';
    setFormatHint(hint);
    setRawText(text);
    runValidation(text, hint);
  };

  const handleConfirm = () => {
    if (!validation || validation.validRows.length === 0) return;
    if (mode === 'create-exam' && onImportBundle) {
      onImportBundle({
        title: bundleTitle.trim() || 'Imported Exam',
        subtitle:
          bundleSubtitle.trim() || `${validation.validRows.length} questions · Imported exam`,
        recommendedMinutes: Math.max(5, Math.min(300, Number(bundleMinutes) || 30)),
        questions: validation.validRows,
      });
    } else if (onImportQuestions) {
      onImportQuestions(validation.validRows);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[72] flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="smart-import-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="my-6 w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="smart-import-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {mode === 'create-exam'
                ? 'Import Exam (Smart Paste / JSON / CSV)'
                : `Smart Paste into "${targetExamTitle ?? 'Exam'}"`}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Automatically strips Markdown code fences and extra chat prose, then previews every question before saving.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close import modal"
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Mode bar + AI Copy + Template Downloads */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
            {(['auto', 'json', 'csv'] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => {
                  setFormatHint(h);
                  setValidation(null);
                }}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold uppercase ${
                  formatHint === h
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {h === 'auto' ? 'Auto' : h.toUpperCase()}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onCancel();
                onOpenAiPrompt();
              }}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              AI Copy Prompt
            </button>
            <button
              type="button"
              onClick={() =>
                triggerFileDownload('exam-bundle-template.json', getJsonTemplate(), 'application/json')
              }
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              JSON
            </button>
            <button
              type="button"
              onClick={() =>
                triggerFileDownload('questions-template.csv', getCsvTemplate(), 'text/csv;charset=utf-8')
              }
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              CSV
            </button>
          </div>
        </div>

        {/* File Picker + Paste Area */}
        <div className="mt-4 space-y-3">
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-700 hover:border-blue-500 hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300">
            <Upload className="h-4 w-4 text-slate-400" aria-hidden="true" />
            Upload a .json or .csv file
            <input
              type="file"
              accept=".json,.csv,application/json,text/csv"
              className="sr-only"
              onChange={(e) => handleFileUpload(e.target.files?.[0])}
            />
          </label>

          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Paste AI Response (Markdown fences & intro text are cleaned automatically)
            <textarea
              rows={7}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                setValidation(null);
              }}
              placeholder={'Paste raw JSON, a ```json fenced AI response, a Named Exam Bundle { title, recommendedMinutes, questions }, or CSV rows...'}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </label>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!rawText.trim()}
              onClick={() => runValidation(rawText, formatHint)}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Clean & Preview
            </button>
          </div>
        </div>

        {/* Cleaning Notices + Preview Results */}
        {validation && (
          <div className="mt-5 space-y-4 border-t border-slate-200 pt-4 dark:border-slate-800">
            {validation.cleaningNotes.length > 0 && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>Smart Paste cleaned input: {validation.cleaningNotes.join(' ')}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Detected:{' '}
                {validation.formatDetected === 'bundle'
                  ? 'Named Exam Bundle'
                  : validation.formatDetected === 'json'
                  ? 'JSON Question Array'
                  : 'CSV Rows'}
              </span>
              <div className="flex items-center gap-3 font-medium">
                <span className="text-emerald-700 dark:text-emerald-400">
                  {validation.validRows.length} valid
                </span>
                <span className={validation.invalidRows.length > 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-400'}>
                  {validation.invalidRows.length} invalid
                </span>
              </div>
            </div>

            {mode === 'create-exam' && validation.validRows.length > 0 && (
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-950">
                <label className="text-xs font-medium text-slate-700 sm:col-span-2 dark:text-slate-300">
                  Exam Title
                  <input
                    type="text"
                    value={bundleTitle}
                    onChange={(e) => setBundleTitle(e.target.value)}
                    placeholder="Imported Exam"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Minutes
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={bundleMinutes}
                    onChange={(e) => setBundleMinutes(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="text-xs font-medium text-slate-700 sm:col-span-3 dark:text-slate-300">
                  Subtitle (optional)
                  <input
                    type="text"
                    value={bundleSubtitle}
                    onChange={(e) => setBundleSubtitle(e.target.value)}
                    placeholder="Topics or exam scope..."
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </label>
              </div>
            )}

            {validation.validRows.length > 0 && (
              <div className="max-h-40 divide-y divide-slate-200 overflow-y-auto rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950">
                {validation.validRows.slice(0, 12).map((q, idx) => (
                  <div key={q.id} className="flex items-start gap-2.5 px-3 py-2 text-xs">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {idx + 1}. {q.stem}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {q.format.toUpperCase()} · {q.topic} · {q.mindStyle === 'doctor' ? 'Doctor-Mind' : 'Non-Doctor'}
                      </p>
                    </div>
                  </div>
                ))}
                {validation.validRows.length > 12 && (
                  <p className="px-3 py-2 text-center text-[11px] text-slate-500 dark:text-slate-400">
                    + {validation.validRows.length - 12} more valid questions
                  </p>
                )}
              </div>
            )}

            {validation.invalidRows.length > 0 && (
              <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-xl border border-red-200 bg-red-50/70 p-3 dark:border-red-900/60 dark:bg-red-950/30">
                {validation.invalidRows.map((row) => (
                  <div key={`${row.rowNumber}-${row.preview}`} className="text-xs text-red-800 dark:text-red-300">
                    <span className="font-mono font-semibold">Row {row.rowNumber}:</span>{' '}
                    {row.preview} — {row.errors.join(' ')}
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onCancel}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={validation.validRows.length === 0}
                onClick={handleConfirm}
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {mode === 'create-exam'
                  ? `Create Exam (${validation.validRows.length} Q)`
                  : `Add ${validation.validRows.length} Questions`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
