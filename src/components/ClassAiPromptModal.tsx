import { useEffect, useRef, useState } from 'react';
import { Check, ClipboardPaste, Copy, X } from 'lucide-react';
import { CollegeGradingConfig, Subject } from '../types/exam';
import { SAMPLE_CLASS_SHEET_SCHEMA_PROMPT } from '../utils/classLeaderboard';
import { useLanguage } from '../i18n/LanguageContext';

interface ClassAiPromptModalProps {
  subjects: Subject[];
  collegeConfig: CollegeGradingConfig;
  defaultSubjectId?: string;
  defaultIncludeFinal?: boolean;
  onClose: () => void;
  onOpenImport: (subjectId?: string) => void;
}

export function ClassAiPromptModal({
  defaultSubjectId,
  onClose,
  onOpenImport,
}: ClassAiPromptModalProps) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [copyFallback, setCopyFallback] = useState(false);
  const preRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(SAMPLE_CLASS_SHEET_SCHEMA_PROMPT);
      setCopied(true);
      setCopyFallback(false);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const node = preRef.current;
      if (node) {
        const range = document.createRange();
        range.selectNodeContents(node);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
        try {
          document.execCommand('copy');
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2200);
        } catch {
          setCopyFallback(true);
        }
      } else {
        setCopyFallback(true);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="class-ai-prompt-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Pinned Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <h2
              id="class-ai-prompt-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {t('classAiPromptTitle')}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t('classAiPromptDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('closeDialog')}
            className="shrink-0 rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Single Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
            {t('classSamplePromptLabel')}
          </p>
          <pre
            ref={preRef}
            dir="ltr"
            tabIndex={0}
            className="mt-2 select-all whitespace-pre-wrap break-words rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:focus:border-blue-500"
          >
            {SAMPLE_CLASS_SHEET_SCHEMA_PROMPT}
          </pre>
          {copyFallback && (
            <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
              {t('copyFallbackHint')}
            </p>
          )}
        </div>

        {/* Pinned Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-3.5 dark:border-slate-800 dark:bg-slate-900/80">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenImport(defaultSubjectId || undefined);
            }}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
            {t('pasteResultNow')}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {t('close')}
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors ${
                copied
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500'
              }`}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('copiedPrompt')}
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('copyPrompt')}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
