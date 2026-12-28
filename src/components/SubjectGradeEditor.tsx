import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Minus,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  CollegeGradingConfig,
  Subject,
  SubjectBonusItem,
  SubjectGradeConfig,
  SubjectGradeItem,
} from '../types/exam';
import {
  clampScore,
  computeSubjectGradeStats,
  normalizeSubjectGradeConfig,
} from '../utils/gradingEngine';
import { makeId } from '../utils/workspaceStore';
import { useLanguage } from '../i18n/LanguageContext';

interface SubjectGradeEditorProps {
  subject: Subject;
  collegeConfig: CollegeGradingConfig;
  defaultShowStructureEditor?: boolean;
  onUpdateGradeConfig: (
    subjectId: string,
    updater: (prev: SubjectGradeConfig, subject: Subject) => {
      gradeConfig: SubjectGradeConfig;
      creditHours?: number;
    },
  ) => void;
  onResetToCollege: (subjectId: string) => void;
}

export function SubjectGradeEditor({
  subject,
  collegeConfig,
  defaultShowStructureEditor = false,
  onUpdateGradeConfig,
  onResetToCollege,
}: SubjectGradeEditorProps) {
  const { t } = useLanguage();
  const [editingFlow, setEditingFlow] = useState(defaultShowStructureEditor);
  const [newLabel, setNewLabel] = useState('');
  const [newMax, setNewMax] = useState('5');
  const [newBonusLabel, setNewBonusLabel] = useState('');
  const [newBonusScore, setNewBonusScore] = useState('2');
  const [newBonusTargetId, setNewBonusTargetId] = useState('');

  const cfg = normalizeSubjectGradeConfig(subject.gradeConfig, collegeConfig);
  const bonusItems = cfg.bonusItems ?? [];
  const stats = computeSubjectGradeStats(subject, collegeConfig);
  const courseworkLabelMap = new Map(cfg.courseworkItems.map((it) => [it.id, it]));

  const handleFinalEarnedChange = (raw: string) => {
    const trimmed = raw.trim();
    const parsed = trimmed === '' ? undefined : clampScore(Number(trimmed), 0, cfg.finalMax);
    onUpdateGradeConfig(subject.id, (prev) => ({
      gradeConfig: { ...prev, finalEarned: parsed },
    }));
  };

  const handleCourseworkEarnedChange = (itemId: string, maxScore: number, raw: string) => {
    const trimmed = raw.trim();
    const parsed = trimmed === '' ? undefined : clampScore(Number(trimmed), 0, maxScore);
    onUpdateGradeConfig(subject.id, (prev) => ({
      gradeConfig: {
        ...prev,
        courseworkItems: prev.courseworkItems.map((it) =>
          it.id === itemId ? { ...it, earnedScore: parsed } : it,
        ),
      },
    }));
  };

  const handleCourseworkPatch = (itemId: string, patch: Partial<SubjectGradeItem>) => {
    onUpdateGradeConfig(subject.id, (prev) => ({
      gradeConfig: {
        ...prev,
        courseworkItems: prev.courseworkItems.map((it) => {
          if (it.id !== itemId) return it;
          const nextMax = patch.maxScore !== undefined ? clampScore(patch.maxScore, 0, 500) : it.maxScore;
          const nextEarned =
            it.earnedScore !== undefined ? clampScore(it.earnedScore, 0, nextMax) : undefined;
          return {
            ...it,
            ...patch,
            maxScore: nextMax,
            earnedScore: nextEarned,
          };
        }),
      },
    }));
  };

  const handleAddCourseworkItem = () => {
    const label = newLabel.trim() || `Quiz ${cfg.courseworkItems.length + 1}`;
    const maxScore = clampScore(Number(newMax || 5), 0, 500);
    onUpdateGradeConfig(subject.id, (prev) => ({
      gradeConfig: {
        ...prev,
        courseworkItems: [
          ...prev.courseworkItems,
          { id: makeId('cw'), label, maxScore },
        ],
      },
    }));
    setNewLabel('');
    setNewMax('5');
  };

  const handleRemoveCourseworkItem = (itemId: string) => {
    // Safely reassign any bonuses targeting the removed item back to Full Coursework
    onUpdateGradeConfig(subject.id, (prev) => ({
      gradeConfig: {
        ...prev,
        courseworkItems: prev.courseworkItems.filter((it) => it.id !== itemId),
        bonusItems: (prev.bonusItems ?? []).map((b) =>
          b.targetItemId === itemId ? { ...b, targetItemId: undefined } : b,
        ),
      },
    }));
    if (newBonusTargetId === itemId) setNewBonusTargetId('');
  };

  const handleCourseworkCapChange = (raw: string) => {
    const trimmed = raw.trim();
    const parsed = trimmed === '' ? undefined : clampScore(Number(trimmed), 0, 1000);
    onUpdateGradeConfig(subject.id, (prev) => ({
      gradeConfig: {
        ...prev,
        courseworkMaxCap: parsed,
      },
    }));
  };

  const handleAddBonusItem = () => {
    const label = newBonusLabel.trim() || `Bonus ${bonusItems.length + 1}`;
    const score = clampScore(Number(newBonusScore || 0), 0, 100);
    const validTarget =
      newBonusTargetId && courseworkLabelMap.has(newBonusTargetId)
        ? newBonusTargetId
        : undefined;
    onUpdateGradeConfig(subject.id, (prev) => ({
      gradeConfig: {
        ...prev,
        bonusItems: [
          ...(prev.bonusItems ?? []),
          {
            id: makeId('bonus'),
            label,
            score,
            ...(validTarget ? { targetItemId: validTarget } : {}),
          },
        ],
      },
    }));
    setNewBonusLabel('');
    setNewBonusScore('2');
    setNewBonusTargetId('');
  };

  const handleBonusPatch = (bonusId: string, patch: Partial<SubjectBonusItem>) => {
    onUpdateGradeConfig(subject.id, (prev) => ({
      gradeConfig: {
        ...prev,
        bonusItems: (prev.bonusItems ?? []).map((item) => {
          if (item.id !== bonusId) return item;
          const nextTarget =
            'targetItemId' in patch
              ? patch.targetItemId && courseworkLabelMap.has(patch.targetItemId)
                ? patch.targetItemId
                : undefined
              : item.targetItemId;
          const updated: SubjectBonusItem = {
            id: item.id,
            label: patch.label !== undefined ? patch.label : item.label,
            score: patch.score !== undefined ? clampScore(patch.score, 0, 100) : item.score,
          };
          if (nextTarget) updated.targetItemId = nextTarget;
          return updated;
        }),
      },
    }));
  };

  const handleRemoveBonusItem = (bonusId: string) => {
    onUpdateGradeConfig(subject.id, (prev) => ({
      gradeConfig: {
        ...prev,
        bonusItems: (prev.bonusItems ?? []).filter((item) => item.id !== bonusId),
      },
    }));
  };

  const renderStatus = () => {
    if (stats.status === 'passed') {
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t('statusPassed')}
        </span>
      );
    }
    if (stats.status === 'at-risk') {
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-red-700 dark:text-red-400">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t('statusAtRisk')}
        </span>
      );
    }
    if (stats.status === 'in-progress') {
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-blue-700 dark:text-blue-400">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t('statusInProgress')}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-slate-500 dark:text-slate-400">
        <Minus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {t('statusUngraded')}
      </span>
    );
  };

  return (
    <div className="space-y-8">
      {/* Live Score Summary Band */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end dark:border-slate-800">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 tabular-nums">
            <span
              dir="ltr"
              className="font-display font-mono text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              {stats.hasAnyScore ? `${stats.totalEarned} / ${stats.displayMax}` : `— / ${stats.totalMax}`}
            </span>
            {stats.isPartialScore && (
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {t('ofTotalUngraded', {
                  total: stats.totalMax,
                  remaining: stats.ungradedRemaining,
                })}
              </span>
            )}
            <span className="font-mono text-sm font-semibold text-blue-700 dark:text-blue-400">
              {stats.hasAnyScore ? (
                <span dir="ltr">
                  {stats.effectivePercent}% · {stats.letterGrade} ({stats.gpaPoints?.toFixed(2)} GPA)
                </span>
              ) : (
                t('noScoresEntered')
              )}
            </span>
            {renderStatus()}
          </div>

          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <bdi>{cfg.finalExamLabel}</bdi>
              <span dir="ltr" className="inline-block font-medium text-slate-700 dark:text-slate-300">
                {stats.finalEarned ?? '—'} / {stats.finalMax}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex flex-wrap items-center gap-1.5">
              <span>{t('courseworkSection')}</span>
              <span dir="ltr" className="inline-block font-medium text-slate-700 dark:text-slate-300">
                {stats.courseworkEarned} / {stats.courseworkMax}
              </span>
              {stats.courseworkBonusApplied > 0 && (
                <span>
                  ({t('itemBonusAppliedNote', { applied: stats.courseworkBonusApplied })})
                </span>
              )}
              {stats.isCourseworkCapped && (
                <span>
                  ({t('itemBonusCappedNote', { raw: stats.courseworkRawEarned })})
                </span>
              )}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEditingFlow((prev) => !prev)}
            aria-expanded={editingFlow}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
              editingFlow
                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {editingFlow ? t('hideStructure') : t('configureStructure')}
          </button>
          <button
            type="button"
            onClick={() => onResetToCollege(subject.id)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {t('resetToDefault')}
          </button>
        </div>
      </div>

      {/* Section 1: Final Exam Score */}
      <div className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {t('finalExamSection')}
          </h3>
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
            <span dir="ltr" className="inline-block">
              {stats.finalEarned ?? '—'} / {cfg.finalMax}
            </span>
            <span>{t('pts')}</span>
          </span>
        </div>

        <div className="max-w-xs space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <label
              htmlFor={`final-earned-${subject.id}`}
              className="font-medium text-slate-700 dark:text-slate-300"
            >
              {cfg.finalExamLabel}
            </label>
            <span dir="ltr" className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
              / {cfg.finalMax}
            </span>
          </div>
          <div className="relative">
            <input
              id={`final-earned-${subject.id}`}
              type="number"
              min={0}
              max={cfg.finalMax}
              step="0.5"
              value={cfg.finalEarned ?? ''}
              placeholder="—"
              onChange={(e) => handleFinalEarnedChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 pe-9 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {cfg.finalEarned !== undefined && (
              <button
                type="button"
                aria-label={t('clearScoreAria', { label: cfg.finalExamLabel })}
                onClick={() => handleFinalEarnedChange('')}
                className="absolute end-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Section 2: Regular Coursework Scores */}
      <div className="space-y-3 border-t border-slate-200 pt-6 dark:border-slate-800">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {t('courseworkSection')}
          </h3>
          <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {t('courseworkSubtotal', {
              earned: stats.regularCourseworkEarned,
              max: stats.regularCourseworkMax,
            })}
            {cfg.courseworkMaxCap !== undefined
              ? t('courseworkCapSuffix', { cap: stats.courseworkMax })
              : ''}
          </span>
        </div>

        {cfg.courseworkItems.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('noCourseworkItems')}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cfg.courseworkItems.map((item) => {
              const itemStat = stats.itemBonusStats[item.id];
              const hasTargetedBonus = itemStat && itemStat.bonusRaw > 0;
              return (
                <div key={item.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label
                      htmlFor={`cw-earned-${subject.id}-${item.id}`}
                      className="truncate font-medium text-slate-700 dark:text-slate-300"
                    >
                      {item.label}
                    </label>
                    <span dir="ltr" className="shrink-0 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                      / {item.maxScore}
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      id={`cw-earned-${subject.id}-${item.id}`}
                      type="number"
                      min={0}
                      max={item.maxScore}
                      step="0.5"
                      value={item.earnedScore ?? ''}
                      placeholder="—"
                      onChange={(e) =>
                        handleCourseworkEarnedChange(item.id, item.maxScore, e.target.value)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 pe-9 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                    {item.earnedScore !== undefined && (
                      <button
                        type="button"
                        aria-label={t('clearScoreAria', { label: item.label })}
                        onClick={() => handleCourseworkEarnedChange(item.id, item.maxScore, '')}
                        className="absolute end-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  {hasTargetedBonus && (
                    <p className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                      <span className="font-semibold text-blue-700 dark:text-blue-400">
                        {t('itemEffectiveCaption', {
                          effective: itemStat.effectiveEarned,
                          max: item.maxScore,
                        })}
                      </span>{' '}
                      <span>
                        ({t('itemBonusAppliedNote', { applied: itemStat.bonusApplied })}
                        {itemStat.isCapped
                          ? ` · ${t('itemBonusCappedNote', { raw: itemStat.rawTotal })}`
                          : ''}
                        )
                      </span>
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 3: Dynamic Coursework Bonus (Target-Scoped, No Overflow) */}
      <div className="space-y-4 border-t border-slate-200 pt-6 dark:border-slate-800">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-baseline">
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t('courseworkBonusSection')}
            </h3>
            <p className="max-w-2xl text-xs text-slate-500 dark:text-slate-400">
              {t('courseworkBonusDesc', { cwMax: stats.courseworkMax })}
            </p>
          </div>
          <p className="shrink-0 font-mono text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200">
            {t('bonusSummaryEquation', {
              base: stats.regularCourseworkEarned,
              bonus: stats.courseworkBonusApplied,
              earned: stats.courseworkEarned,
              max: stats.courseworkMax,
            })}
            {stats.isAnyBonusCapped && (
              <>
                {' '}
                <span className="ms-1 font-medium text-amber-700 dark:text-amber-400">
                  {t('bonusCappedTag')}
                </span>
              </>
            )}
          </p>
        </div>

        {bonusItems.length > 0 && (
          <div className="divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {bonusItems.map((item) => {
              const targetItem = item.targetItemId
                ? courseworkLabelMap.get(item.targetItemId)
                : undefined;
              const targetStat = targetItem ? stats.itemBonusStats[targetItem.id] : undefined;
              const targetCapped = Boolean(targetStat?.isCapped);

              return (
                <div key={item.id} className="space-y-1 py-2.5">
                  <div className="flex flex-wrap items-center gap-2.5 sm:flex-nowrap">
                    <input
                      type="text"
                      aria-label={t('bonusLabelAria')}
                      value={item.label}
                      onChange={(e) => handleBonusPatch(item.id, { label: e.target.value })}
                      className="min-w-[140px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                    <select
                      aria-label={t('bonusTargetAria')}
                      value={targetItem ? targetItem.id : ''}
                      onChange={(e) =>
                        handleBonusPatch(item.id, {
                          targetItemId: e.target.value || undefined,
                        })
                      }
                      className="min-w-[165px] max-w-[230px] shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="">
                        {t('bonusTargetFullCw', { max: stats.courseworkMax })}
                      </option>
                      {cfg.courseworkItems.map((cw) => (
                        <option key={cw.id} value={cw.id}>
                          {t('bonusTargetItem', { label: cw.label, max: cw.maxScore })}
                        </option>
                      ))}
                    </select>
                    <label className="flex shrink-0 items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <span dir="ltr">+</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        aria-label={t('bonusScoreAria', { label: item.label })}
                        value={item.score}
                        onChange={(e) =>
                          handleBonusPatch(item.id, { score: Number(e.target.value) })
                        }
                        className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <span>{t('pts')}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => handleRemoveBonusItem(item.id)}
                      aria-label={t('removeBonusAria', { label: item.label })}
                      className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  {targetCapped && targetStat && targetItem && (
                    <p className="font-mono text-[11px] font-medium text-amber-700 tabular-nums dark:text-amber-400">
                      {targetStat.bonusApplied === 0
                        ? t('bonusItemZeroAppliedHint', {
                            raw: targetStat.bonusRaw,
                            target: targetItem.label,
                          })
                        : t('bonusItemCappedHint', {
                            applied: targetStat.bonusApplied,
                            raw: targetStat.bonusRaw,
                            targetMax: targetItem.maxScore,
                          })}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Add Bonus Form with Target Limit Dropdown */}
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={newBonusLabel}
            onChange={(e) => setNewBonusLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddBonusItem();
              }
            }}
            placeholder={t('newBonusLabelPlaceholder')}
            aria-label={t('newBonusLabelAria')}
            className="min-w-[160px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="whitespace-nowrap">{t('bonusTargetLabel')}</span>
            <select
              value={newBonusTargetId}
              onChange={(e) => setNewBonusTargetId(e.target.value)}
              aria-label={t('newBonusTargetAria')}
              className="max-w-[220px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">
                {t('bonusTargetFullCw', { max: stats.courseworkMax })}
              </option>
              {cfg.courseworkItems.map((cw) => (
                <option key={cw.id} value={cw.id}>
                  {t('bonusTargetItem', { label: cw.label, max: cw.maxScore })}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="whitespace-nowrap">{t('bonusScoreLabel')}</span>
            <input
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={newBonusScore}
              onChange={(e) => setNewBonusScore(e.target.value)}
              aria-label={t('newBonusScoreAria')}
              className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </label>
          <button
            type="button"
            onClick={handleAddBonusItem}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {t('addBonus')}
          </button>
        </div>
      </div>

      {/* Section 4: Collapsible Grading Structure & Max Cap Override */}
      {editingFlow && (
        <div className="space-y-6 border-t border-slate-200 pt-6 dark:border-slate-800">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t('creditHours')}
              <input
                type="number"
                min={0.5}
                max={12}
                step="0.5"
                value={subject.creditHours}
                onChange={(e) => {
                  const val = clampScore(Number(e.target.value), 0.5, 12);
                  onUpdateGradeConfig(subject.id, (prev) => ({
                    gradeConfig: prev,
                    creditHours: val,
                  }));
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t('finalExamLabelField')}
              <input
                type="text"
                value={cfg.finalExamLabel}
                onChange={(e) =>
                  onUpdateGradeConfig(subject.id, (prev) => ({
                    gradeConfig: { ...prev, finalExamLabel: e.target.value || 'Final Exam' },
                  }))
                }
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
                value={cfg.finalMax}
                onChange={(e) => {
                  const nextFinalMax = clampScore(Number(e.target.value), 0, 1000);
                  onUpdateGradeConfig(subject.id, (prev) => ({
                    gradeConfig: {
                      ...prev,
                      finalMax: nextFinalMax,
                      finalEarned:
                        prev.finalEarned !== undefined
                          ? clampScore(prev.finalEarned, 0, nextFinalMax)
                          : undefined,
                    },
                  }));
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>

            <div className="space-y-1.5">
              <label
                htmlFor={`cw-cap-${subject.id}`}
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t('courseworkMaxCapOptional')}
              </label>
              <div className="relative">
                <input
                  id={`cw-cap-${subject.id}`}
                  type="number"
                  min={0}
                  max={1000}
                  step="0.5"
                  value={cfg.courseworkMaxCap ?? ''}
                  placeholder={t('autoCapPlaceholder', { max: stats.regularCourseworkMax })}
                  onChange={(e) => handleCourseworkCapChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 pe-9 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                {cfg.courseworkMaxCap !== undefined && (
                  <button
                    type="button"
                    aria-label={t('resetCwCapAria')}
                    onClick={() => handleCourseworkCapChange('')}
                    className="absolute end-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t('courseworkStructureHeading', {
                  sum: stats.regularCourseworkMax,
                  cap: stats.courseworkMax,
                })}
              </p>
            </div>

            <div className="divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {cfg.courseworkItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center gap-3 py-2.5 sm:flex-nowrap"
                >
                  <input
                    type="text"
                    aria-label={t('courseworkLabelAria')}
                    value={item.label}
                    onChange={(e) =>
                      handleCourseworkPatch(item.id, { label: e.target.value })
                    }
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <label className="flex shrink-0 items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    {t('maxLabel')}
                    <input
                      type="number"
                      min={0}
                      max={500}
                      step="0.5"
                      aria-label={`${item.label} ${t('maxLabel')}`}
                      value={item.maxScore}
                      onChange={(e) =>
                        handleCourseworkPatch(item.id, {
                          maxScore: Number(e.target.value),
                        })
                      }
                      className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => handleRemoveCourseworkItem(item.id)}
                    aria-label={`${t('delete')} ${item.label}`}
                    className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>

            {/* Add new coursework component */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCourseworkItem();
                  }
                }}
                placeholder={t('newCourseworkPlaceholder')}
                aria-label={t('newCourseworkLabelAria')}
                className="min-w-[180px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                {t('maxLabel')}
                <input
                  type="number"
                  min={0}
                  max={500}
                  step="0.5"
                  value={newMax}
                  onChange={(e) => setNewMax(e.target.value)}
                  aria-label={t('newCourseworkMaxAria')}
                  className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </label>
              <button
                type="button"
                onClick={handleAddCourseworkItem}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {t('addCourseworkItem')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
