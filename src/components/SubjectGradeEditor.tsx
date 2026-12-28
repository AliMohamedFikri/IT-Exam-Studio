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
  SubjectGradeConfig,
  SubjectGradeItem,
} from '../types/exam';
import {
  clampScore,
  computeSubjectGradeStats,
  normalizeSubjectGradeConfig,
} from '../utils/gradingEngine';
import { makeId } from '../utils/workspaceStore';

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
  const [editingFlow, setEditingFlow] = useState(defaultShowStructureEditor);
  const [newLabel, setNewLabel] = useState('');
  const [newMax, setNewMax] = useState('5');

  const cfg = normalizeSubjectGradeConfig(subject.gradeConfig, collegeConfig);
  const stats = computeSubjectGradeStats(subject, collegeConfig);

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
    onUpdateGradeConfig(subject.id, (prev) => ({
      gradeConfig: {
        ...prev,
        courseworkItems: prev.courseworkItems.filter((it) => it.id !== itemId),
      },
    }));
  };

  const renderStatus = () => {
    if (stats.status === 'passed') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Passed
        </span>
      );
    }
    if (stats.status === 'at-risk') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-400">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          At Risk
        </span>
      );
    }
    if (stats.status === 'in-progress') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          In Progress
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        Ungraded
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Live Breakdown Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            Total:{' '}
            <span className="font-mono">
              {stats.totalEarned} / {stats.totalMax}
            </span>
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            Coursework:{' '}
            <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
              {stats.courseworkEarned} / {stats.courseworkMax}
            </span>
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            {cfg.finalExamLabel}:{' '}
            <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
              {stats.finalEarned ?? '—'} / {stats.finalMax}
            </span>
          </span>
          <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">
            {stats.hasAnyScore ? `${stats.effectivePercent}% · ${stats.letterGrade} (${stats.gpaPoints?.toFixed(2)} GPA)` : 'No scores entered'}
          </span>
          {renderStatus()}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEditingFlow((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              editingFlow
                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            {editingFlow ? 'Done Editing Flow' : 'Customize Weights & Items'}
          </button>
          <button
            type="button"
            onClick={() => onResetToCollege(subject.id)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset to College Default
          </button>
        </div>
      </div>

      {/* Earned Score Entry Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <label
              htmlFor={`final-earned-${subject.id}`}
              className="font-medium text-slate-700 dark:text-slate-300"
            >
              {cfg.finalExamLabel}
            </label>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
              / {cfg.finalMax}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <input
              id={`final-earned-${subject.id}`}
              type="number"
              min={0}
              max={cfg.finalMax}
              step="0.5"
              value={cfg.finalEarned ?? ''}
              placeholder="—"
              onChange={(e) => handleFinalEarnedChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {cfg.finalEarned !== undefined && (
              <button
                type="button"
                aria-label={`Clear ${cfg.finalExamLabel} score`}
                onClick={() => handleFinalEarnedChange('')}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {cfg.courseworkItems.map((item) => (
          <div key={item.id} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <label
                htmlFor={`cw-earned-${subject.id}-${item.id}`}
                className="truncate font-medium text-slate-700 dark:text-slate-300"
              >
                {item.label}
              </label>
              <span className="shrink-0 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                / {item.maxScore}
              </span>
            </div>
            <div className="flex items-center gap-1">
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
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {item.earnedScore !== undefined && (
                <button
                  type="button"
                  aria-label={`Clear ${item.label} score`}
                  onClick={() => handleCourseworkEarnedChange(item.id, item.maxScore, '')}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Dynamic Flow Editor (Credit Hours, Final Max, Add Quiz, Edit Max Scores, Remove Items) */}
      {editingFlow && (
        <div className="space-y-4 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Credit Hours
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
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Final Exam Label
              <input
                type="text"
                value={cfg.finalExamLabel}
                onChange={(e) =>
                  onUpdateGradeConfig(subject.id, (prev) => ({
                    gradeConfig: { ...prev, finalExamLabel: e.target.value || 'Final Exam' },
                  }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Final Exam Max Score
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
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Coursework Structure (Total {stats.courseworkMax} pts)
            </p>
            <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {cfg.courseworkItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center gap-2.5 bg-white px-3 py-2 sm:flex-nowrap dark:bg-slate-950"
                >
                  <input
                    type="text"
                    aria-label="Coursework label"
                    value={item.label}
                    onChange={(e) =>
                      handleCourseworkPatch(item.id, { label: e.target.value })
                    }
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <label className="flex shrink-0 items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                    Max
                    <input
                      type="number"
                      min={0}
                      max={500}
                      step="0.5"
                      aria-label={`${item.label} max`}
                      value={item.maxScore}
                      onChange={(e) =>
                        handleCourseworkPatch(item.id, {
                          maxScore: Number(e.target.value),
                        })
                      }
                      className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => handleRemoveCourseworkItem(item.id)}
                    aria-label={`Delete ${item.label}`}
                    className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>

            {/* Add new coursework component */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="New item label (e.g., Quiz)"
                aria-label="New coursework component label"
                className="min-w-[160px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                Max
                <input
                  type="number"
                  min={0}
                  max={500}
                  step="0.5"
                  value={newMax}
                  onChange={(e) => setNewMax(e.target.value)}
                  aria-label="New coursework component max score"
                  className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </label>
              <button
                type="button"
                onClick={handleAddCourseworkItem}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Coursework Item
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
