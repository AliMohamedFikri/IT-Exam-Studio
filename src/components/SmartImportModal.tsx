import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { Question } from '../types/exam';
import {
  ImportValidationResult,
  getCsvTemplate,
  getJsonTemplate,
  triggerFileDownload,
  validateSmartImport,
} from '../utils/importExport';
import { useLanguage } from '../i18n/LanguageContext';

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

const PREVIEW_COLLAPSED_COUNT = 20;

export function SmartImportModal({
  subjectId,
  mode,
  targetExamTitle,
  onCancel,
  onOpenAiPrompt,
  onImportQuestions,
  onImportBundle,
}: SmartImportModalProps) {
  const { t } = useLanguage();
  const [step, setStep] = useState<'input' | 'review'>('input');
  const [formatHint, setFormatHint] = useState<'auto' | 'json' | 'csv'>('auto');
  const [rawText, setRawText] = useState('');
  const [validation, setValidation] = useState<ImportValidationResult | null>(null);
  const [showAllPreview, setShowAllPreview] = useState(false);
  const [bundleTitle, setBundleTitle] = useState('');
  const [bundleSubtitle, setBundleSubtitle] = useState('');
  const [bundleMinutes, setBundleMinutes] = useState(30);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [step]);

  const runValidationAndReview = (text: string, hint: 'auto' | 'json' | 'csv') => {
    const res = validateSmartImport(text, subjectId, hint);
    setValidation(res);
    setShowAllPreview(false);
    if (res.bundleMeta) {
      setBundleTitle(res.bundleMeta.title);
      setBundleSubtitle(res.bundleMeta.subtitle);
      setBundleMinutes(res.bundleMeta.recommendedMinutes);
    } else if (mode === 'create-exam' && res.validRows.length > 0 && !bundleTitle) {
      setBundleTitle('Imported Exam');
      setBundleSubtitle(`${res.validRows.length} questions · Smart Paste import`);
      setBundleMinutes(Math.max(15, Math.round(res.validRows.length * 1.5)));
    }
    setStep('review');
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const hint = file.name.toLowerCase().endsWith('.csv') ? 'csv' : 'auto';
    setFormatHint(hint);
    setRawText(text);
    runValidationAndReview(text, hint);
  };

  const handleClearInput = () => {
    setRawText('');
    setValidation(null);
    setBundleTitle('');
    setBundleSubtitle('');
    setBundleMinutes(30);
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

  const detectedFormatLabel =
    validation?.formatDetected === 'bundle'
      ? t('importFormatBundle')
      : validation?.formatDetected === 'json'
        ? t('importFormatJson')
        : t('importFormatCsv');

  const visibleValidRows =
    validation && showAllPreview
      ? validation.validRows
      : (validation?.validRows.slice(0, PREVIEW_COLLAPSED_COUNT) ?? []);

  const hasHiddenRows = (validation?.validRows.length ?? 0) > PREVIEW_COLLAPSED_COUNT;

  return (
    <div
      className="fixed inset-0 z-[72] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="smart-import-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Pinned Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2
                id="smart-import-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                {mode === 'create-exam'
                  ? t('importExamTitle')
                  : t('importQuestionsIntoTitle', { title: targetExamTitle ?? 'Exam' })}
              </h2>
              <div className="flex items-center gap-1.5 text-xs tabular-nums">
                <span
                  className={
                    step === 'input'
                      ? 'font-semibold text-blue-700 dark:text-blue-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }
                >
                  {t('importStepInput')}
                </span>
                <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span
                  className={
                    step === 'review'
                      ? 'font-semibold text-blue-700 dark:text-blue-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }
                >
                  {t('importStepReview')}
                </span>
              </div>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('importExamDesc')}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t('closeDialog')}
            className="shrink-0 rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Single Scrollable Body */}
        <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {step === 'input' ? (
            <div className="space-y-4">
              {/* Format Toggle + Sample Prompt + Template Downloads */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                  {(['auto', 'json', 'csv'] as const).map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => {
                        setFormatHint(h);
                        setValidation(null);
                      }}
                      className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold uppercase transition-colors ${
                        formatHint === h
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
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
                    className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-950"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('aiCopyPrompt')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      triggerFileDownload(
                        'exam-bundle-template.json',
                        getJsonTemplate(),
                        'application/json',
                      )
                    }
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    JSON
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      triggerFileDownload(
                        'questions-template.csv',
                        getCsvTemplate(),
                        'text/csv;charset=utf-8',
                      )
                    }
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    CSV
                  </button>
                </div>
              </div>

              {/* File Upload Dropzone */}
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-700 transition-colors hover:border-blue-500 hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:border-blue-500 dark:hover:bg-blue-950/30">
                <Upload className="h-4 w-4 text-slate-400" aria-hidden="true" />
                {t('importUploadHint')}
                <input
                  type="file"
                  accept=".json,.csv,application/json,text/csv"
                  className="sr-only"
                  onChange={(e) => {
                    void handleFileUpload(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>

              {/* Paste Input */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor="smart-import-textarea"
                    className="font-medium text-slate-700 dark:text-slate-300"
                  >
                    {t('importPasteLabel')}
                  </label>
                  {rawText.length > 0 && (
                    <div className="flex shrink-0 items-center gap-2.5 tabular-nums">
                      <span className="text-slate-400 dark:text-slate-500">
                        {t('importCharactersCount', { count: rawText.length })}
                      </span>
                      <button
                        type="button"
                        onClick={handleClearInput}
                        className="font-medium text-slate-500 transition-colors hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
                      >
                        {t('importClearInput')}
                      </button>
                    </div>
                  )}
                </div>
                <textarea
                  id="smart-import-textarea"
                  dir="ltr"
                  spellCheck={false}
                  rows={12}
                  value={rawText}
                  onChange={(e) => {
                    setRawText(e.target.value);
                    setValidation(null);
                  }}
                  placeholder={t('importPastePlaceholder')}
                  className="min-h-[240px] w-full resize-y rounded-xl border border-slate-300 bg-white p-3.5 font-mono text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500"
                />
              </div>
            </div>
          ) : (
            validation && (
              <div className="space-y-4">
                {validation.cleaningNotes.length > 0 && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                    <Sparkles
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                      aria-hidden="true"
                    />
                    <span>
                      {t('importCleanedPrefix')} {validation.cleaningNotes.join(' ')}
                    </span>
                  </div>
                )}

                {/* Unboxed Summary Row */}
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-slate-200 pb-3 text-xs tabular-nums dark:border-slate-800">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {t('importDetectedLabel')} {detectedFormatLabel}
                  </span>
                  <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-medium text-emerald-700 dark:text-emerald-400">
                    {t('importValidCount', { count: validation.validRows.length })}
                  </span>
                  <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className={
                      validation.invalidRows.length > 0
                        ? 'font-medium text-red-600 dark:text-red-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }
                  >
                    {t('importInvalidCount', { count: validation.invalidRows.length })}
                  </span>
                </div>

                {validation.validRows.length === 0 && (
                  <div className="rounded-xl border border-red-200 bg-red-50/70 px-4 py-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                    {t('importNoValidRows')}
                  </div>
                )}

                {mode === 'create-exam' && validation.validRows.length > 0 && (
                  <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-950">
                    <label className="text-xs font-medium text-slate-700 sm:col-span-2 dark:text-slate-300">
                      {t('importExamTitleLabel')}
                      <input
                        type="text"
                        value={bundleTitle}
                        onChange={(e) => setBundleTitle(e.target.value)}
                        placeholder="Imported Exam"
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-blue-500"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t('importMinutesLabel')}
                      <input
                        type="number"
                        min={5}
                        max={300}
                        value={bundleMinutes}
                        onChange={(e) => setBundleMinutes(Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-blue-500"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-700 sm:col-span-3 dark:text-slate-300">
                      {t('importSubtitleLabel')}
                      <input
                        type="text"
                        value={bundleSubtitle}
                        onChange={(e) => setBundleSubtitle(e.target.value)}
                        placeholder={t('importSubtitlePlaceholder')}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-blue-500"
                      />
                    </label>
                  </div>
                )}

                {validation.validRows.length > 0 && (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
                    <div className="divide-y divide-slate-200 dark:divide-slate-800">
                      {visibleValidRows.map((q, idx) => (
                        <div key={q.id} className="flex items-start gap-2.5 px-3.5 py-2.5 text-xs">
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-slate-800 dark:text-slate-200">
                              <span className="me-1 font-mono text-slate-400 tabular-nums dark:text-slate-500">
                                {idx + 1}.
                              </span>
                              {q.stem}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {q.format.toUpperCase()} · {q.topic} ·{' '}
                              {q.mindStyle === 'doctor' ? 'Doctor-Mind' : 'Non-Doctor'}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>

                    {hasHiddenRows && (
                      <button
                        type="button"
                        onClick={() => setShowAllPreview((prev) => !prev)}
                        className="flex w-full items-center justify-center gap-1.5 border-t border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-blue-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/60 dark:text-blue-400 dark:hover:bg-slate-800/80"
                      >
                        {showAllPreview ? (
                          <>
                            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                            {t('importShowFewerQuestions')}
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                            {t('importShowAllQuestions', { count: validation.validRows.length })}
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}

                {validation.invalidRows.length > 0 && (
                  <div className="space-y-1.5 rounded-xl border border-red-200 bg-red-50/70 p-3.5 dark:border-red-900/60 dark:bg-red-950/30">
                    {validation.invalidRows.map((row) => (
                      <div
                        key={`${row.rowNumber}-${row.preview}`}
                        className="text-xs text-red-800 dark:text-red-300"
                      >
                        <span className="font-mono font-semibold tabular-nums">
                          {t('importRowLabel', { num: row.rowNumber })}
                        </span>{' '}
                        {row.preview} — {row.errors.join(' ')}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          )}
        </div>

        {/* Pinned Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-3.5 dark:border-slate-800 dark:bg-slate-900/80">
          {step === 'review' ? (
            <button
              type="button"
              onClick={() => setStep('input')}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
              {t('importBackToEdit')}
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="shrink-0 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {t('cancel')}
            </button>

            {step === 'input' ? (
              <button
                type="button"
                disabled={!rawText.trim()}
                onClick={() => runValidationAndReview(rawText, formatHint)}
                className="shrink-0 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {t('importCleanPreview')}
              </button>
            ) : (
              <button
                type="button"
                disabled={!validation || validation.validRows.length === 0}
                onClick={handleConfirm}
                className="shrink-0 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {mode === 'create-exam'
                  ? t('importCreateExamBtn', { count: validation?.validRows.length ?? 0 })
                  : t('importAddQuestionsBtn', { count: validation?.validRows.length ?? 0 })}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
