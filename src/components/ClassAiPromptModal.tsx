import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ClipboardPaste, Copy, X } from 'lucide-react';
import { CollegeGradingConfig, Subject } from '../types/exam';
import {
  ClassAiFormat,
  buildClassScoreAiPrompt,
  getSubjectComponentDefs,
} from '../utils/classLeaderboard';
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
  subjects,
  collegeConfig,
  defaultSubjectId,
  defaultIncludeFinal = false,
  onClose,
  onOpenImport,
}: ClassAiPromptModalProps) {
  const { t } = useLanguage();
  const [selectedSubjectId, setSelectedSubjectId] = useState(
    defaultSubjectId ?? subjects[0]?.id ?? '',
  );
  const [customSubjectName, setCustomSubjectName] = useState('');
  const [format, setFormat] = useState<ClassAiFormat>('csv');
  const [includeFinal, setIncludeFinal] = useState(defaultIncludeFinal);
  const [includeStudentCode, setIncludeStudentCode] = useState(false);
  const [includeBonus, setIncludeBonus] = useState(true);
  const [copied, setCopied] = useState(false);
  const [copyFallback, setCopyFallback] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const activeSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId),
    [subjects, selectedSubjectId],
  );

  const components = useMemo(
    () => getSubjectComponentDefs(activeSubject, collegeConfig, { includeFinal }),
    [activeSubject, collegeConfig, includeFinal],
  );

  const subjectName = activeSubject?.name ?? (customSubjectName.trim() || 'Subject');

  const promptText = useMemo(
    () =>
      buildClassScoreAiPrompt({
        subjectName,
        components,
        includeStudentCode,
        includeBonus,
        includeFinal,
        format,
      }),
    [subjectName, components, includeStudentCode, includeBonus, includeFinal, format],
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(promptText);
      setCopied(true);
      setCopyFallback(false);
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
          setCopyFallback(true);
        }
      } else {
        setCopyFallback(true);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="class-ai-prompt-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="my-6 w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="class-ai-prompt-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-100"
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
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Target format toggle */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
            {(
              [
                { id: 'csv', label: 'CSV' },
                { id: 'tsv', label: 'TSV / Excel' },
                { id: 'json', label: 'JSON' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFormat(item.id)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  format === item.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {components.length} {t('classComponentsLabel')}
          </span>
        </div>

        {/* Subject & options */}
        <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950">
          {subjects.length > 0 ? (
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t('targetSubjectLabel')}
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.code ? `${sub.name} (${sub.code})` : sub.name}
                  </option>
                ))}
                <option value="">{t('otherCustomSubject')}</option>
              </select>
            </label>
          ) : (
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t('subjectNameLabel')}
              <input
                type="text"
                value={customSubjectName}
                onChange={(e) => setCustomSubjectName(e.target.value)}
                placeholder={t('subjectNamePlaceholder')}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
          )}

          {subjects.length > 0 && !selectedSubjectId ? (
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t('subjectNameLabel')}
              <input
                type="text"
                value={customSubjectName}
                onChange={(e) => setCustomSubjectName(e.target.value)}
                placeholder={t('subjectNamePlaceholder')}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
          ) : null}

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs font-medium text-slate-700 sm:col-span-2 dark:text-slate-300">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={includeFinal}
                onChange={(e) => setIncludeFinal(e.target.checked)}
                className="h-4 w-4 accent-blue-700"
              />
              {t('includeFinalCol')}
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={includeStudentCode}
                onChange={(e) => setIncludeStudentCode(e.target.checked)}
                className="h-4 w-4 accent-blue-700"
              />
              {t('includeStudentId')}
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={includeBonus}
                onChange={(e) => setIncludeBonus(e.target.checked)}
                className="h-4 w-4 accent-blue-700"
              />
              {t('includeBonusCol')}
            </label>
          </div>
        </div>

        {/* Live prompt preview */}
        <div className="mt-4">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            {t('livePromptPreview')}
            <textarea
              ref={textareaRef}
              readOnly
              rows={9}
              dir="ltr"
              value={promptText}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
            />
          </label>
          {copyFallback && (
            <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
              {t('copyFallbackHint')}
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenImport(selectedSubjectId || undefined);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
            {t('pasteResultNow')}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {t('close')}
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors ${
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
