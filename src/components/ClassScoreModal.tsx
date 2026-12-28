import { FormEvent, useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { ClassScoreRecord, CollegeGradingConfig, Subject } from '../types/exam';
import {
  getSubjectComponentDefs,
  isFinalComponentLabel,
  normalizeLabelKey,
  roundScore,
} from '../utils/classLeaderboard';
import { clampScore } from '../utils/gradingEngine';
import { makeId } from '../utils/workspaceStore';
import { useLanguage } from '../i18n/LanguageContext';

interface ClassScoreModalProps {
  subjects: Subject[];
  collegeConfig: CollegeGradingConfig;
  initialRecord?: ClassScoreRecord | null;
  defaultSubjectId?: string;
  defaultIncludeFinal?: boolean;
  onSave: (record: ClassScoreRecord) => void;
  onClose: () => void;
}

export function ClassScoreModal({
  subjects,
  collegeConfig,
  initialRecord,
  defaultSubjectId,
  defaultIncludeFinal = false,
  onSave,
  onClose,
}: ClassScoreModalProps) {
  const { t } = useLanguage();
  const [studentName, setStudentName] = useState(initialRecord?.studentName ?? '');
  const [studentCode, setStudentCode] = useState(initialRecord?.studentCode ?? '');
  const [includeFinal, setIncludeFinal] = useState(defaultIncludeFinal);
  const [selectedSubjectId, setSelectedSubjectId] = useState(() => {
    if (initialRecord?.subjectId) return initialRecord.subjectId;
    if (initialRecord?.subjectName) {
      const match = subjects.find(
        (s) => normalizeLabelKey(s.name) === normalizeLabelKey(initialRecord.subjectName),
      );
      return match?.id ?? '';
    }
    return defaultSubjectId ?? subjects[0]?.id ?? '';
  });
  const [customSubjectName, setCustomSubjectName] = useState(() => {
    if (initialRecord && !initialRecord.subjectId) {
      const match = subjects.find(
        (s) => normalizeLabelKey(s.name) === normalizeLabelKey(initialRecord.subjectName),
      );
      return match ? '' : initialRecord.subjectName;
    }
    return '';
  });

  const activeSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId),
    [subjects, selectedSubjectId],
  );

  const allComponentDefs = useMemo(() => {
    const base = getSubjectComponentDefs(activeSubject, collegeConfig, { includeFinal: true });
    if (!initialRecord) return base;
    const seen = new Set(base.map((c) => c.key));
    const knownFinalKeys = new Set(base.filter((c) => c.isFinal).map((c) => c.key));
    const merged = [...base];
    for (const label of Object.keys(initialRecord.componentScores ?? {})) {
      const k = normalizeLabelKey(label);
      if (k && !seen.has(k)) {
        seen.add(k);
        const isFinal = isFinalComponentLabel(label, knownFinalKeys);
        merged.push({ key: k, label: label.trim(), ...(isFinal ? { isFinal: true } : {}) });
      }
    }
    return merged;
  }, [activeSubject, collegeConfig, initialRecord]);

  const componentDefs = useMemo(
    () => (includeFinal ? allComponentDefs : allComponentDefs.filter((d) => !d.isFinal)),
    [allComponentDefs, includeFinal],
  );

  const [scoresByKey, setScoresByKey] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    if (initialRecord?.componentScores) {
      for (const [k, v] of Object.entries(initialRecord.componentScores)) {
        map[normalizeLabelKey(k)] = String(v);
      }
    }
    return map;
  });
  const [bonusInput, setBonusInput] = useState(
    initialRecord?.bonus !== undefined ? String(initialRecord.bonus) : '',
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const computedTotal = useMemo(() => {
    let sum = 0;
    for (const def of componentDefs) {
      const val = Number(scoresByKey[def.key]);
      if (Number.isFinite(val) && val > 0) sum += val;
    }
    const b = Number(bonusInput);
    if (Number.isFinite(b) && b > 0) sum += b;
    return roundScore(sum);
  }, [componentDefs, scoresByKey, bonusInput]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = studentName.trim().slice(0, 120);
    if (!cleanName) {
      setError(t('classStudentNameRequired'));
      return;
    }
    const finalSubjectName = (activeSubject?.name ?? customSubjectName.trim()).slice(0, 160);
    if (!finalSubjectName) {
      setError(t('subjectNameRequired'));
      return;
    }

    const componentScores: Record<string, number> = {};
    // Always preserve untouched Final Exam scores when editing in Coursework Only mode
    for (const def of allComponentDefs) {
      const raw = scoresByKey[def.key]?.trim() ?? '';
      if (!raw) continue;
      if (def.isFinal && !includeFinal) {
        const preserved = Number(raw);
        if (Number.isFinite(preserved) && preserved >= 0) {
          componentScores[def.label] = roundScore(clampScore(preserved, 0, 1000));
        }
        continue;
      }
      const num = Number(raw);
      if (!Number.isFinite(num) || num < 0) {
        setError(t('classInvalidNumberError', { field: def.label }));
        return;
      }
      componentScores[def.label] = roundScore(clampScore(num, 0, 1000));
    }

    let bonus: number | undefined;
    if (bonusInput.trim()) {
      const b = Number(bonusInput.trim());
      if (!Number.isFinite(b) || b < 0) {
        setError(t('classInvalidNumberError', { field: t('bonusLabel') }));
        return;
      }
      bonus = roundScore(clampScore(b, 0, 500));
    }

    const total = roundScore(
      clampScore(
        Object.values(componentScores).reduce((s, n) => s + n, 0) + (bonus ?? 0),
        0,
        5000,
      ),
    );

    onSave({
      id: initialRecord?.id ?? makeId('cs'),
      studentName: cleanName,
      studentCode: studentCode.trim().slice(0, 40) || undefined,
      subjectId: activeSubject?.id,
      subjectName: finalSubjectName,
      componentScores,
      bonus,
      totalScore: total,
      updatedAt: new Date().toISOString().slice(0, 24),
    });
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="class-score-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="my-6 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-4">
          <h2
            id="class-score-modal-title"
            className="text-lg font-bold text-slate-900 dark:text-slate-100"
          >
            {initialRecord ? t('editStudentScore') : t('addStudentScore')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('closeDialog')}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="text-xs font-medium text-slate-700 sm:col-span-2 dark:text-slate-300">
              {t('studentNameLabel')}
              <input
                type="text"
                autoFocus
                required
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder={t('studentNamePlaceholder')}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>

            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t('studentIdOptional')}
              <input
                type="text"
                dir="ltr"
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
                placeholder="e.g., 2026014"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {subjects.length > 0 && (
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t('subjectSingular')}
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.code ? `${sub.name} (${sub.code})` : sub.name}
                    </option>
                  ))}
                  <option value="">{t('otherCustomSubject')}</option>
                </select>
              </label>
            )}

            {(subjects.length === 0 || !selectedSubjectId) && (
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t('subjectNameLabel')}
                <input
                  type="text"
                  required
                  value={customSubjectName}
                  onChange={(e) => setCustomSubjectName(e.target.value)}
                  placeholder={t('subjectNamePlaceholder')}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </label>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t('scoreBreakdownTitle')}
                </span>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  <input
                    type="checkbox"
                    checked={includeFinal}
                    onChange={(e) => setIncludeFinal(e.target.checked)}
                    className="h-3.5 w-3.5 accent-blue-700"
                  />
                  {t('includeFinalCol')}
                </label>
              </div>
              <span className="font-mono text-xs font-bold text-blue-700 tabular-nums dark:text-blue-400">
                {includeFinal ? t('totalLabel') : t('courseworkTotalCol')}: {computedTotal}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {componentDefs.map((def) => (
                <label
                  key={def.key}
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  <span className="block truncate">
                    {def.label}
                    {def.maxScore !== undefined ? ` (/${def.maxScore})` : ''}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    step="any"
                    dir="ltr"
                    value={scoresByKey[def.key] ?? ''}
                    onChange={(e) =>
                      setScoresByKey((prev) => ({
                        ...prev,
                        [def.key]: e.target.value,
                      }))
                    }
                    placeholder="—"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </label>
              ))}

              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                <span className="block truncate">{t('bonusLabel')}</span>
                <input
                  type="number"
                  min={0}
                  max={500}
                  step="any"
                  dir="ltr"
                  value={bonusInput}
                  onChange={(e) => setBonusInput(e.target.value)}
                  placeholder="0"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </label>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {t('cancel')}
          </button>
          <button
            type="submit"
            className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {t('save')}
          </button>
        </div>
      </form>
    </div>
  );
}
