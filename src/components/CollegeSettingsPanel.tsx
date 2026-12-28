import { useEffect, useState } from 'react';
import { Check, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  CollegeGradingConfig,
  CourseworkTemplateItem,
  GpaScaleBand,
} from '../types/exam';
import {
  clampScore,
  createDefaultCollegeConfig,
  normalizeCollegeConfig,
} from '../utils/gradingEngine';
import { makeId } from '../utils/workspaceStore';
import { formatTranslation, useLanguage } from '../i18n/LanguageContext';

interface CollegeSettingsPanelProps {
  collegeConfig: CollegeGradingConfig;
  ungradedSubjectCount: number;
  onSave: (nextConfig: CollegeGradingConfig, applyToUngraded: boolean) => void;
  onCancel?: () => void;
  compact?: boolean;
}

export function CollegeSettingsPanel({
  collegeConfig,
  ungradedSubjectCount,
  onSave,
  onCancel,
  compact = false,
}: CollegeSettingsPanelProps) {
  const { t } = useLanguage();
  const [draft, setDraft] = useState<CollegeGradingConfig>(() =>
    normalizeCollegeConfig(collegeConfig),
  );
  const [applyToUngraded, setApplyToUngraded] = useState(true);
  const [showScale, setShowScale] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  useEffect(() => {
    setDraft(normalizeCollegeConfig(collegeConfig));
  }, [collegeConfig]);

  const courseworkTotal = draft.courseworkItems.reduce(
    (sum, item) => sum + (Number.isFinite(item.maxScore) ? item.maxScore : 0),
    0,
  );
  const totalSubjectMax = Math.round((draft.finalExamMax + courseworkTotal) * 100) / 100;

  const updateCourseworkItem = (
    id: string,
    patch: Partial<CourseworkTemplateItem>,
  ) => {
    setDraft((prev) => ({
      ...prev,
      courseworkItems: prev.courseworkItems.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }));
    setSavedFeedback(null);
  };

  const addCourseworkItem = () => {
    const nextItem: CourseworkTemplateItem = {
      id: makeId('cw'),
      label: `Component ${draft.courseworkItems.length + 1}`,
      maxScore: 5,
    };
    setDraft((prev) => ({
      ...prev,
      courseworkItems: [...prev.courseworkItems, nextItem],
    }));
    setSavedFeedback(null);
  };

  const removeCourseworkItem = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      courseworkItems: prev.courseworkItems.filter((item) => item.id !== id),
    }));
    setSavedFeedback(null);
  };

  const updateScaleBand = (index: number, patch: Partial<GpaScaleBand>) => {
    setDraft((prev) => ({
      ...prev,
      gpaScale: prev.gpaScale.map((band, i) =>
        i === index ? { ...band, ...patch } : band,
      ),
    }));
    setSavedFeedback(null);
  };

  const addScaleBand = () => {
    setDraft((prev) => ({
      ...prev,
      gpaScale: [...prev.gpaScale, { letter: 'D-', minPercent: 45, points: 0.7 }],
    }));
    setSavedFeedback(null);
  };

  const removeScaleBand = (index: number) => {
    if (draft.gpaScale.length <= 1) return;
    setDraft((prev) => ({
      ...prev,
      gpaScale: prev.gpaScale.filter((_, i) => i !== index),
    }));
    setSavedFeedback(null);
  };

  const handleResetDefaults = () => {
    setDraft(createDefaultCollegeConfig());
    setSavedFeedback(null);
  };

  const handleSave = () => {
    const normalized = normalizeCollegeConfig(draft);
    onSave(normalized, applyToUngraded);
    setSavedFeedback(
      applyToUngraded && ungradedSubjectCount > 0
        ? formatTranslation(t('collegeSettingsAppliedMsg'), { count: ungradedSubjectCount })
        : t('collegeSettingsSavedMsg'),
    );
  };

  return (
    <div className={compact ? 'space-y-5' : 'space-y-6'}>
      {/* Summary Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            {t('collegeBlueprintTitle')}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {t('collegeBlueprintDesc')}
          </p>
        </div>
        <div className="text-end tabular-nums">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {t('defaultTotalScore')}
          </p>
          <p className="font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
            <span dir="ltr">{totalSubjectMax} {t('pts')}</span>{' '}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
              {formatTranslation(t('finalAndCwShort'), {
                finalMax: draft.finalExamMax,
                cwMax: Math.round(courseworkTotal * 100) / 100,
              })}
            </span>
          </p>
        </div>
      </div>

      {/* Primary Inputs: Final Exam, Credit Hours, Passing % */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
          {t('finalExamLabelField')}
          <input
            type="text"
            value={draft.finalExamLabel}
            onChange={(e) => {
              setDraft((p) => ({ ...p, finalExamLabel: e.target.value }));
              setSavedFeedback(null);
            }}
            placeholder={t('finalExamSection')}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </label>

        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
          {t('finalExamMaxScore')}
          <input
            type="number"
            min={0}
            max={1000}
            step="0.5"
            value={draft.finalExamMax}
            onChange={(e) => {
              setDraft((p) => ({
                ...p,
                finalExamMax: clampScore(Number(e.target.value), 0, 1000),
              }));
              setSavedFeedback(null);
            }}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </label>

        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
          {t('defaultCreditHours')}
          <input
            type="number"
            min={0.5}
            max={12}
            step="0.5"
            value={draft.defaultCreditHours}
            onChange={(e) => {
              setDraft((p) => ({
                ...p,
                defaultCreditHours: clampScore(Number(e.target.value), 0.5, 12),
              }));
              setSavedFeedback(null);
            }}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </label>

        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
          {t('passingThresholdPercent')}
          <input
            type="number"
            min={0}
            max={100}
            step="1"
            value={draft.passingPercent}
            onChange={(e) => {
              setDraft((p) => ({
                ...p,
                passingPercent: clampScore(Number(e.target.value), 0, 100),
              }));
              setSavedFeedback(null);
            }}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </label>
      </div>

      {/* Coursework Breakdown List */}
      <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {formatTranslation(t('courseworkComponentsTitle'), {
                pts: Math.round(courseworkTotal * 100) / 100,
              })}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('courseworkComponentsDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={addCourseworkItem}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t('addComponent')}
          </button>
        </div>

        {draft.courseworkItems.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 px-4 py-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            {t('noDefaultComponents')}
          </p>
        ) : (
          <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {draft.courseworkItems.map((item, idx) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center gap-3 bg-white px-3.5 py-2.5 sm:flex-nowrap dark:bg-slate-950"
              >
                <span className="w-6 shrink-0 font-mono text-xs text-slate-400 tabular-nums">
                  {String.fromCharCode(65 + idx)}.
                </span>
                <input
                  type="text"
                  aria-label={`Coursework component ${idx + 1} label`}
                  value={item.label}
                  onChange={(e) => updateCourseworkItem(item.id, { label: e.target.value })}
                  placeholder="e.g., Midterm Exam"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <label className="flex shrink-0 items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  {t('maxLabel')}
                  <input
                    type="number"
                    min={0}
                    max={500}
                    step="0.5"
                    aria-label={`${item.label} max score`}
                    value={item.maxScore}
                    onChange={(e) =>
                      updateCourseworkItem(item.id, {
                        maxScore: clampScore(Number(e.target.value), 0, 500),
                      })
                    }
                    className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => removeCourseworkItem(item.id)}
                  aria-label={`Remove ${item.label}`}
                  className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Collapsible 4.0 GPA Scale Table */}
      <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t('gpaScaleMapping')}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {formatTranslation(t('gpaBandsSummary'), {
                count: draft.gpaScale.length,
                min: draft.gpaScale[0]?.minPercent ?? 95,
                pts: (draft.gpaScale[0]?.points ?? 4).toFixed(2),
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowScale((prev) => !prev)}
            className="whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {showScale ? t('hideGpaScale') : t('customizeGpaScale')}
          </button>
        </div>

        {showScale && (
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {draft.gpaScale.map((band, idx) => (
                <div
                  key={`${band.letter}-${idx}`}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-950"
                >
                  <input
                    type="text"
                    aria-label="Letter grade"
                    value={band.letter}
                    onChange={(e) => updateScaleBand(idx, { letter: e.target.value })}
                    className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-center text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <label className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                    ≥%
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      value={band.minPercent}
                      onChange={(e) =>
                        updateScaleBand(idx, {
                          minPercent: clampScore(Number(e.target.value), 0, 100),
                        })
                      }
                      className="w-16 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <label className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                    GPA
                    <input
                      type="number"
                      min={0}
                      max={4}
                      step="0.1"
                      value={band.points}
                      onChange={(e) =>
                        updateScaleBand(idx, {
                          points: clampScore(Number(e.target.value), 0, 4.0),
                        })
                      }
                      className="w-16 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={draft.gpaScale.length <= 1}
                    onClick={() => removeScaleBand(idx)}
                    aria-label={`Remove ${band.letter}`}
                    className="ms-auto rounded p-1 text-slate-400 hover:text-red-600 disabled:opacity-30 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={addScaleBand}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {t('addGpaBand')}
            </button>
          </div>
        )}
      </div>

      {/* Apply Option & Action Row */}
      <div className="space-y-4 border-t border-slate-200 pt-4 dark:border-slate-800">
        {ungradedSubjectCount > 0 && (
          <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={applyToUngraded}
              onChange={(e) => setApplyToUngraded(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 dark:border-slate-700"
            />
            <span>
              {formatTranslation(t('applyToUngradedDetail'), {
                count: ungradedSubjectCount,
                word: ungradedSubjectCount === 1 ? t('subjectSingular') : t('subjectPlural'),
              })}
            </span>
          </label>
        )}

        {savedFeedback && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            <Check className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
            {savedFeedback}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            {t('resetToStandard')}
          </button>

          <div className="flex items-center gap-2">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="whitespace-nowrap rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {t('close')}
              </button>
            )}
            <button
              type="button"
              onClick={handleSave}
              className="whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {t('saveCollegeSettings')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
