import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Upload, X } from 'lucide-react';
import { ClassScoreRecord, CollegeGradingConfig, Subject } from '../types/exam';
import {
  HeaderTargetRole,
  autoMapHeadersToComponents,
  getSubjectComponentDefs,
  materializeImportedClassScores,
  parseClassScoresText,
} from '../utils/classLeaderboard';
import { useLanguage } from '../i18n/LanguageContext';

interface ClassImportModalProps {
  subjects: Subject[];
  collegeConfig: CollegeGradingConfig;
  existingScores: ClassScoreRecord[];
  defaultSubjectId?: string;
  onImport: (nextScores: ClassScoreRecord[], importedCount: number) => void;
  onOpenAiPrompt: (subjectId?: string) => void;
  onClose: () => void;
}

export function ClassImportModal({
  subjects,
  collegeConfig,
  existingScores,
  defaultSubjectId,
  onImport,
  onOpenAiPrompt,
  onClose,
}: ClassImportModalProps) {
  const { t } = useLanguage();
  const [rawText, setRawText] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState(
    defaultSubjectId ?? subjects[0]?.id ?? '',
  );
  const [customSubjectName, setCustomSubjectName] = useState('');
  const [mode, setMode] = useState<'merge' | 'replace-subject'>('merge');
  const [mappingOverrides, setMappingOverrides] = useState<Record<string, HeaderTargetRole>>({});
  const [importError, setImportError] = useState<string | null>(null);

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

  const componentDefs = useMemo(
    () => getSubjectComponentDefs(activeSubject, collegeConfig),
    [activeSubject, collegeConfig],
  );

  const parsed = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseClassScoresText(rawText);
  }, [rawText]);

  const effectiveMapping = useMemo<Record<string, HeaderTargetRole>>(() => {
    if (!parsed || parsed.headers.length === 0) return {};
    const auto = autoMapHeadersToComponents(
      parsed.headers,
      componentDefs.map((c) => c.label),
    );
    const merged: Record<string, HeaderTargetRole> = {};
    for (const h of parsed.headers) {
      merged[h] = mappingOverrides[h] ?? auto[h] ?? 'ignore';
    }
    return merged;
  }, [parsed, componentDefs, mappingOverrides]);

  const handleFilePick = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setRawText(String(reader.result ?? ''));
      setMappingOverrides({});
      setImportError(null);
    };
    reader.readAsText(file);
  };

  const handleCommit = () => {
    if (!parsed || parsed.rows.length === 0) {
      setImportError(t('classPasteValidDataError'));
      return;
    }
    const defaultSubjectName = (activeSubject?.name ?? customSubjectName.trim()).slice(0, 160);
    const hasSubjectCol = Object.values(effectiveMapping).includes('subject');
    if (!defaultSubjectName && !hasSubjectCol) {
      setImportError(t('subjectNameRequired'));
      return;
    }
    const result = materializeImportedClassScores({
      rows: parsed.rows,
      mapping: effectiveMapping,
      defaultSubjectId: activeSubject?.id,
      defaultSubjectName: defaultSubjectName || 'General',
      existingScores,
      mode,
    });
    if (result.importedCount === 0) {
      setImportError(result.warnings[0] ?? t('classPasteValidDataError'));
      return;
    }
    onImport(result.nextScores, result.importedCount);
  };

  const previewRows = parsed?.rows.slice(0, 5) ?? [];

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="class-import-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="my-6 w-full max-w-4xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="class-import-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-100"
            >
              {t('classImportTitle')}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t('classImportDesc')}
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

        {/* Target subject & mode */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {subjects.length > 0 ? (
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t('defaultSubjectLabel')}
              <select
                value={selectedSubjectId}
                onChange={(e) => {
                  setSelectedSubjectId(e.target.value);
                  setMappingOverrides({});
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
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
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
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
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
          ) : (
            <div className="flex flex-col justify-end text-xs font-medium text-slate-700 dark:text-slate-300">
              <span className="mb-1">{t('importBehaviorLabel')}</span>
              <div className="flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setMode('merge')}
                  className={`flex-1 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                    mode === 'merge'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t('mergeUpdateMode')}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('replace-subject')}
                  className={`flex-1 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                    mode === 'replace-subject'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t('replaceSubjectMode')}
                </button>
              </div>
            </div>
          )}

          <div className="flex items-end">
            <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-blue-500">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {t('uploadCsvJsonTsv')}
              <input
                type="file"
                accept=".csv,.tsv,.json,.txt,text/csv,application/json,text/tab-separated-values"
                className="sr-only"
                onChange={(e) => handleFilePick(e.target.files?.[0])}
              />
            </label>
          </div>
        </div>

        {/* Paste box */}
        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between gap-2">
            <label
              htmlFor="class-import-textarea"
              className="text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {t('pasteExcelCsvJson')}
            </label>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAiPrompt(selectedSubjectId || undefined);
              }}
              className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
            >
              {t('needAiConvertLink')}
            </button>
          </div>
          <textarea
            id="class-import-textarea"
            rows={6}
            dir="ltr"
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              setMappingOverrides({});
              setImportError(null);
            }}
            placeholder={'Student Name,Midterm,Oral,Final Exam\nSara Ahmed,18,19,54\nOmar Hassan,17,18,52'}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        {/* Parse errors */}
        {parsed && parsed.errors.length > 0 && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{parsed.errors[0]}</span>
          </div>
        )}

        {/* Column mapping + preview */}
        {parsed && parsed.rows.length > 0 && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {t('mapColumnsHeading')} ({parsed.rows.length} {t('rowsDetected')} · {parsed.detectedFormat.toUpperCase()})
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3 lg:grid-cols-4 dark:border-slate-800 dark:bg-slate-950">
              {parsed.headers.map((header) => (
                <label key={header} className="space-y-1 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  <span dir="ltr" className="block truncate font-mono text-slate-900 dark:text-slate-200">
                    {header}
                  </span>
                  <select
                    value={effectiveMapping[header] ?? 'ignore'}
                    onChange={(e) =>
                      setMappingOverrides((prev) => ({
                        ...prev,
                        [header]: e.target.value as HeaderTargetRole,
                      }))
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="ignore">{t('mapIgnore')}</option>
                    <option value="name">{t('studentNameLabel')}</option>
                    <option value="code">{t('studentIdOptional')}</option>
                    <option value="subject">{t('subjectSingular')}</option>
                    <option value="bonus">{t('bonusLabel')}</option>
                    <option value="total">{t('totalLabel')}</option>
                    <optgroup label={t('scoreBreakdownTitle')}>
                      {componentDefs.map((c) => (
                        <option key={c.key} value={`comp:${c.label}`}>
                          {c.label}
                        </option>
                      ))}
                      {!componentDefs.some(
                        (c) => c.label.toLowerCase() === header.trim().toLowerCase(),
                      ) && (
                        <option value={`comp:${header.trim()}`}>
                          {header.trim()} ({t('customColSuffix')})
                        </option>
                      )}
                    </optgroup>
                  </select>
                </label>
              ))}
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
                <thead className="bg-slate-50 dark:bg-slate-950">
                  <tr>
                    {parsed.headers.map((h) => (
                      <th
                        key={h}
                        className="whitespace-nowrap px-3 py-2 text-start font-semibold text-slate-600 dark:text-slate-300"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
                  {previewRows.map((r, i) => (
                    <tr key={i}>
                      {parsed.headers.map((h) => (
                        <td
                          key={h}
                          className="whitespace-nowrap px-3 py-1.5 font-mono text-slate-700 tabular-nums dark:text-slate-300"
                        >
                          {r[h] || '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {importError && (
          <p role="alert" className="mt-3 text-xs font-medium text-red-600 dark:text-red-400">
            {importError}
          </p>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            disabled={!parsed || parsed.rows.length === 0}
            onClick={handleCommit}
            className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {parsed && parsed.rows.length > 0
              ? t('importRowsCountBtn', { count: parsed.rows.length })
              : t('importScoresBtn')}
          </button>
        </div>
      </div>
    </div>
  );
}
