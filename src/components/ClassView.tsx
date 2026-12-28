import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  Download,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import { ClassScoreRecord, WorkspaceState } from '../types/exam';
import {
  LeaderboardRow,
  LeaderboardSortColumn,
  LeaderboardSortDir,
  buildLeaderboardView,
  exportClassScoresToCsv,
  normalizeLabelKey,
} from '../utils/classLeaderboard';
import { triggerFileDownload } from '../utils/importExport';
import { ConfirmModal } from './ActionDialogs';
import { ClassAiPromptModal } from './ClassAiPromptModal';
import { ClassImportModal } from './ClassImportModal';
import { ClassScoreModal } from './ClassScoreModal';
import { useLanguage } from '../i18n/LanguageContext';

interface ClassViewProps {
  workspace: WorkspaceState;
  selfDisplayName: string;
  onReplaceClassScores: (nextScores: ClassScoreRecord[], notice?: string) => void;
}

export function ClassView({
  workspace,
  selfDisplayName,
  onReplaceClassScores,
}: ClassViewProps) {
  const { t } = useLanguage();
  const classScores = useMemo(() => workspace.classScores ?? [], [workspace.classScores]);

  const [selectedSubjectKeys, setSelectedSubjectKeys] = useState<string[]>([]);
  const [subjectMenuOpen, setSubjectMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [includeSelf, setIncludeSelf] = useState(true);
  const [includeFinal, setIncludeFinal] = useState(false);
  const [sortColumn, setSortColumn] = useState<LeaderboardSortColumn>('coursework');
  const [sortDir, setSortDir] = useState<LeaderboardSortDir>('desc');

  const [aiPromptOpen, setAiPromptOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [modalSubjectId, setModalSubjectId] = useState<string | undefined>(undefined);
  const [scoreModalState, setScoreModalState] = useState<{
    open: boolean;
    record: ClassScoreRecord | null;
  }>({ open: false, record: null });
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [confirmDeleteRow, setConfirmDeleteRow] = useState<LeaderboardRow | null>(null);

  const filterMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!subjectMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (filterMenuRef.current && !filterMenuRef.current.contains(e.target as Node)) {
        setSubjectMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSubjectMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [subjectMenuOpen]);

  const leaderboard = useMemo(
    () =>
      buildLeaderboardView({
        workspace,
        classScores,
        includeSelf,
        includeFinal,
        selfDisplayName,
        selectedSubjectKeys,
        searchQuery,
        sortColumn,
        sortDir,
      }),
    [
      workspace,
      classScores,
      includeSelf,
      includeFinal,
      selfDisplayName,
      selectedSubjectKeys,
      searchQuery,
      sortColumn,
      sortDir,
    ],
  );

  const cwColumns = useMemo(
    () => leaderboard.columns.filter((c) => !c.isFinal),
    [leaderboard.columns],
  );
  const finalColumns = useMemo(
    () => (includeFinal ? leaderboard.columns.filter((c) => c.isFinal) : []),
    [leaderboard.columns, includeFinal],
  );

  const handleToggleIncludeFinal = (next: boolean) => {
    setIncludeFinal(next);
    if (!next) {
      const sortingHiddenFinal =
        sortColumn === 'total' ||
        (sortColumn.startsWith('comp:') &&
          leaderboard.columns.some((c) => c.isFinal && `comp:${c.key}` === sortColumn));
      if (sortingHiddenFinal) {
        setSortColumn('coursework');
        setSortDir('desc');
      }
    } else if (sortColumn === 'coursework') {
      setSortColumn('total');
      setSortDir('desc');
    }
  };

  // Drop stale filter keys if subjects/scores were deleted
  useEffect(() => {
    if (selectedSubjectKeys.length === 0) return;
    const valid = new Set(leaderboard.subjectOptions.map((o) => o.key));
    const filtered = selectedSubjectKeys.filter((k) => valid.has(k));
    if (filtered.length !== selectedSubjectKeys.length) {
      setSelectedSubjectKeys(filtered);
    }
  }, [leaderboard.subjectOptions, selectedSubjectKeys]);

  const handleSort = (column: LeaderboardSortColumn) => {
    if (sortColumn === column) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumn(column);
      setSortDir(column === 'rank' || column === 'name' || column === 'subject' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (column: LeaderboardSortColumn) => {
    if (sortColumn !== column) {
      return <ArrowUpDown className="h-3.5 w-3.5 shrink-0 opacity-40" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 shrink-0 text-blue-700 dark:text-blue-400" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 shrink-0 text-blue-700 dark:text-blue-400" aria-hidden="true" />
    );
  };

  const toggleSubjectKey = (key: string) => {
    setSelectedSubjectKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const selectedFilterSummary = useMemo(() => {
    if (selectedSubjectKeys.length === 0) return t('allSubjectsFilter');
    if (selectedSubjectKeys.length === 1) {
      return (
        leaderboard.subjectOptions.find((o) => o.key === selectedSubjectKeys[0])?.name ??
        t('allSubjectsFilter')
      );
    }
    return t('multiSubjectsSelected', { count: selectedSubjectKeys.length });
  }, [selectedSubjectKeys, leaderboard.subjectOptions, t]);

  const singleSelectedSubjectId = useMemo(() => {
    if (selectedSubjectKeys.length !== 1) return undefined;
    return leaderboard.subjectOptions.find((o) => o.key === selectedSubjectKeys[0])?.subjectId;
  }, [selectedSubjectKeys, leaderboard.subjectOptions]);

  const handleSaveRecord = (record: ClassScoreRecord) => {
    const exists = classScores.some((r) => r.id === record.id);
    const next = exists
      ? classScores.map((r) => (r.id === record.id ? record : r))
      : [...classScores, record];
    onReplaceClassScores(next);
    setScoreModalState({ open: false, record: null });
  };

  const handleDeleteRowRecords = (row: LeaderboardRow) => {
    const ids = new Set(row.sourceRecords.map((r) => r.id));
    onReplaceClassScores(classScores.filter((r) => !ids.has(r.id)));
    setConfirmDeleteRow(null);
  };

  const handleExportCsv = () => {
    const csv = exportClassScoresToCsv(
      leaderboard.rows,
      leaderboard.columns,
      leaderboard.hasBonusColumn,
      { includeFinal },
    );
    triggerFileDownload(
      includeFinal ? 'class-leaderboard-full.csv' : 'class-leaderboard-cw.csv',
      csv,
      'text/csv;charset=utf-8',
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
            {t('classSubtitle')}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
            {t('classTitle')}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setModalSubjectId(singleSelectedSubjectId);
              setAiPromptOpen(true);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Sparkles className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            {t('classAiPromptBtn')}
          </button>
          <button
            type="button"
            onClick={() => {
              setModalSubjectId(singleSelectedSubjectId);
              setImportOpen(true);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            {t('importScoresBtn')}
          </button>
          <button
            type="button"
            onClick={() => {
              setModalSubjectId(singleSelectedSubjectId);
              setScoreModalState({ open: true, record: null });
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t('addStudentBtn')}
          </button>
        </div>
      </div>

      {/* Rank KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-6 border-y border-slate-200 py-5 lg:grid-cols-4 dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t('yourRankLabel')}
          </p>
          <p className="font-display mt-1 font-mono text-2xl font-bold text-blue-700 tabular-nums dark:text-blue-400">
            {leaderboard.stats.myRank !== null ? (
              <span dir="ltr">
                #{leaderboard.stats.myRank}{' '}
                <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  / {leaderboard.stats.totalStudents}
                </span>
              </span>
            ) : (
              '—'
            )}
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t('yourScoreLabel')}
          </p>
          <p className="font-display mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {leaderboard.stats.myScore !== null ? leaderboard.stats.myScore : '—'}
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t('classAverageLabel')}
          </p>
          <p className="font-display mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {leaderboard.stats.classAverage !== null ? leaderboard.stats.classAverage : '—'}
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t('topScoreLabel')}
          </p>
          <p className="font-display mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
            {leaderboard.stats.topScore !== null ? leaderboard.stats.topScore : '—'}
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Multi-Subject Filter Dropdown */}
          <div ref={filterMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setSubjectMenuOpen((v) => !v)}
              aria-expanded={subjectMenuOpen}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <span>{selectedFilterSummary}</span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            </button>

            {subjectMenuOpen && (
              <div className="absolute start-0 top-10 z-30 w-72 rounded-xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setSelectedSubjectKeys([])}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-start text-xs font-semibold ${
                    selectedSubjectKeys.length === 0
                      ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{t('allSubjectsFilter')}</span>
                  <span className="font-mono text-[11px] opacity-75 tabular-nums">
                    {leaderboard.subjectOptions.length}
                  </span>
                </button>

                <div className="my-1 h-px bg-slate-200 dark:bg-slate-800" />

                <div className="max-h-60 space-y-0.5 overflow-y-auto">
                  {leaderboard.subjectOptions.length === 0 ? (
                    <p className="px-2.5 py-2 text-xs text-slate-500 dark:text-slate-400">
                      {t('noSubjectsYet')}
                    </p>
                  ) : (
                    leaderboard.subjectOptions.map((opt) => {
                      const checked = selectedSubjectKeys.includes(opt.key);
                      return (
                        <div
                          key={opt.key}
                          className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSubjectKey(opt.key)}
                            aria-label={opt.name}
                            className="h-3.5 w-3.5 shrink-0 accent-blue-700"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedSubjectKeys([opt.key]);
                              setSubjectMenuOpen(false);
                            }}
                            className="min-w-0 flex-1 truncate text-start text-xs font-medium text-slate-800 hover:text-blue-700 dark:text-slate-200 dark:hover:text-blue-400"
                          >
                            {opt.name}
                          </button>
                          <span className="shrink-0 font-mono text-[10px] text-slate-400 tabular-nums">
                            {opt.importedCount}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          <label className="relative flex items-center">
            <Search
              className="pointer-events-none absolute start-3 h-3.5 w-3.5 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchStudentPlaceholder')}
              className="w-52 rounded-lg border border-slate-300 bg-white py-2 pe-3 ps-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </label>

          <div
            role="group"
            aria-label={t('classScoreScopeAria')}
            className="inline-flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800"
          >
            <button
              type="button"
              onClick={() => handleToggleIncludeFinal(false)}
              aria-pressed={!includeFinal}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                !includeFinal
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {t('cwOnlyMode')}
            </button>
            <button
              type="button"
              onClick={() => handleToggleIncludeFinal(true)}
              aria-pressed={includeFinal}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                includeFinal
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {t('includeFinalMode')}
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={includeSelf}
              onChange={(e) => setIncludeSelf(e.target.checked)}
              className="h-4 w-4 accent-blue-700"
            />
            {t('includeMyScores')}
          </label>
        </div>

        {classScores.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/70 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t('clearAllClassBtn')}
            </button>
          </div>
        )}
      </div>

      {/* Leaderboard Table or Empty State */}
      {leaderboard.rows.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <Trophy
            className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600"
            aria-hidden="true"
          />
          <p className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
            {t('classEmptyTitle')}
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {t('classEmptyDesc')}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => setAiPromptOpen(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <Sparkles className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
              {t('classAiPromptBtn')}
            </button>
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {t('importScoresBtn')}
            </button>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-950">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3 text-start">
                    <button
                      type="button"
                      onClick={() => handleSort('rank')}
                      className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-blue-700 dark:text-slate-200 dark:hover:text-blue-400"
                    >
                      {t('rankCol')}
                      {renderSortIcon('rank')}
                    </button>
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 text-start">
                    <button
                      type="button"
                      onClick={() => handleSort('name')}
                      className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-blue-700 dark:text-slate-200 dark:hover:text-blue-400"
                    >
                      {t('studentNameLabel')}
                      {renderSortIcon('name')}
                    </button>
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 text-start">
                    <button
                      type="button"
                      onClick={() => handleSort('subject')}
                      className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-blue-700 dark:text-slate-200 dark:hover:text-blue-400"
                    >
                      {t('subjectSingular')}
                      {renderSortIcon('subject')}
                    </button>
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 text-end">
                    <button
                      type="button"
                      onClick={() => handleSort('coursework')}
                      className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-blue-700 dark:text-slate-200 dark:hover:text-blue-400"
                    >
                      <span>
                        {t('courseworkTotalCol')}
                        {leaderboard.courseworkMax !== undefined
                          ? ` (${leaderboard.courseworkMax})`
                          : ''}
                      </span>
                      {renderSortIcon('coursework')}
                    </button>
                  </th>
                  {cwColumns.map((col) => {
                    const sortKey: LeaderboardSortColumn = `comp:${col.key}`;
                    return (
                      <th key={col.key} className="whitespace-nowrap px-4 py-3 text-end">
                        <button
                          type="button"
                          onClick={() => handleSort(sortKey)}
                          className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-blue-700 dark:text-slate-200 dark:hover:text-blue-400"
                        >
                          <span>
                            {col.label}
                            {col.maxScore !== undefined ? ` (${col.maxScore})` : ''}
                          </span>
                          {renderSortIcon(sortKey)}
                        </button>
                      </th>
                    );
                  })}
                  {leaderboard.hasBonusColumn && (
                    <th className="whitespace-nowrap px-4 py-3 text-end">
                      <button
                        type="button"
                        onClick={() => handleSort('bonus')}
                        className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-blue-700 dark:text-slate-200 dark:hover:text-blue-400"
                      >
                        {t('bonusLabel')}
                        {renderSortIcon('bonus')}
                      </button>
                    </th>
                  )}
                  {finalColumns.map((col) => {
                    const sortKey: LeaderboardSortColumn = `comp:${col.key}`;
                    return (
                      <th key={col.key} className="whitespace-nowrap px-4 py-3 text-end">
                        <button
                          type="button"
                          onClick={() => handleSort(sortKey)}
                          className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-blue-700 dark:text-slate-200 dark:hover:text-blue-400"
                        >
                          <span>
                            {col.label}
                            {col.maxScore !== undefined ? ` (${col.maxScore})` : ''}
                          </span>
                          {renderSortIcon(sortKey)}
                        </button>
                      </th>
                    );
                  })}
                  {includeFinal && (
                    <th className="whitespace-nowrap px-4 py-3 text-end">
                      <button
                        type="button"
                        onClick={() => handleSort('total')}
                        className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-blue-700 dark:text-slate-200 dark:hover:text-blue-400"
                      >
                        <span>
                          {t('totalScoreCol')}
                          {leaderboard.totalMax !== undefined
                            ? ` (${leaderboard.totalMax})`
                            : ''}
                        </span>
                        {renderSortIcon('total')}
                      </button>
                    </th>
                  )}
                  <th className="whitespace-nowrap px-4 py-3 text-end font-semibold text-slate-500 dark:text-slate-400">
                    {t('actionsCol')}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {leaderboard.rows.map((row) => (
                  <tr
                    key={row.rowKey}
                    className={
                      row.isSelf
                        ? 'bg-blue-50/70 dark:bg-blue-950/30'
                        : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                    }
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      #{row.rank}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {row.studentName}
                        </span>
                        {row.isSelf && (
                          <span className="font-mono text-[10px] font-bold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                            {t('youTag')}
                          </span>
                        )}
                      </div>
                      {row.studentCode && (
                        <span dir="ltr" className="block font-mono text-[10px] text-slate-500 dark:text-slate-400">
                          {row.studentCode}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-300">
                      {row.subjectCount > 1
                        ? t('multiSubjectsSelected', { count: row.subjectCount })
                        : row.subjectLabel}
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-3 text-end font-mono tabular-nums ${
                        includeFinal
                          ? 'font-semibold text-slate-800 dark:text-slate-200'
                          : 'font-bold text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {row.courseworkTotal}
                    </td>
                    {cwColumns.map((col) => {
                      const val = row.componentScores[col.key];
                      return (
                        <td
                          key={col.key}
                          className="whitespace-nowrap px-4 py-3 text-end font-mono tabular-nums text-slate-700 dark:text-slate-300"
                        >
                          {val !== undefined ? val : '—'}
                        </td>
                      );
                    })}
                    {leaderboard.hasBonusColumn && (
                      <td className="whitespace-nowrap px-4 py-3 text-end font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                        {row.bonus > 0 ? `+${row.bonus}` : '—'}
                      </td>
                    )}
                    {finalColumns.map((col) => {
                      const val = row.componentScores[col.key];
                      return (
                        <td
                          key={col.key}
                          className="whitespace-nowrap px-4 py-3 text-end font-mono tabular-nums text-slate-700 dark:text-slate-300"
                        >
                          {val !== undefined ? val : '—'}
                        </td>
                      );
                    })}
                    {includeFinal && (
                      <td className="whitespace-nowrap px-4 py-3 text-end font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {row.totalScore}
                      </td>
                    )}
                    <td className="whitespace-nowrap px-4 py-3 text-end">
                      {row.isSelf ? (
                        <span className="text-[11px] text-slate-400 dark:text-slate-500">
                          {t('syncedFromGrades')}
                        </span>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          {row.sourceRecords.length === 1 && (
                            <button
                              type="button"
                              aria-label={`${t('edit')} ${row.studentName}`}
                              onClick={() =>
                                setScoreModalState({ open: true, record: row.sourceRecords[0] })
                              }
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label={`${t('delete')} ${row.studentName}`}
                            onClick={() => setConfirmDeleteRow(row)}
                            className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {selectedSubjectKeys.length !== 1 && leaderboard.rows.length > 0 && (
            <p className="border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              {t('classAggregateHint')}
            </p>
          )}
        </div>
      )}

      {/* Modals */}
      {aiPromptOpen && (
        <ClassAiPromptModal
          subjects={workspace.subjects}
          collegeConfig={workspace.collegeConfig}
          defaultSubjectId={modalSubjectId}
          defaultIncludeFinal={includeFinal}
          onClose={() => setAiPromptOpen(false)}
          onOpenImport={(subId) => {
            setModalSubjectId(subId);
            setImportOpen(true);
          }}
        />
      )}

      {importOpen && (
        <ClassImportModal
          subjects={workspace.subjects}
          collegeConfig={workspace.collegeConfig}
          existingScores={classScores}
          defaultSubjectId={modalSubjectId}
          onImport={(nextScores, count) => {
            const targetSub = workspace.subjects.find((s) => s.id === modalSubjectId);
            if (targetSub && selectedSubjectKeys.length === 1) {
              const matched = leaderboard.subjectOptions.find(
                (o) => normalizeLabelKey(o.name) === normalizeLabelKey(targetSub.name),
              );
              if (matched) setSelectedSubjectKeys([matched.key]);
            }
            onReplaceClassScores(nextScores, t('classImportedNotice', { count }));
            setImportOpen(false);
          }}
          onOpenAiPrompt={(subId) => {
            setModalSubjectId(subId);
            setAiPromptOpen(true);
          }}
          onClose={() => setImportOpen(false)}
        />
      )}

      {scoreModalState.open && (
        <ClassScoreModal
          subjects={workspace.subjects}
          collegeConfig={workspace.collegeConfig}
          initialRecord={scoreModalState.record}
          defaultSubjectId={modalSubjectId}
          defaultIncludeFinal={includeFinal}
          onSave={handleSaveRecord}
          onClose={() => setScoreModalState({ open: false, record: null })}
        />
      )}

      {confirmDeleteRow && (
        <ConfirmModal
          title={t('deleteStudentTitle', { name: confirmDeleteRow.studentName })}
          description={t('deleteStudentDesc', { count: confirmDeleteRow.sourceRecords.length })}
          confirmLabel={t('delete')}
          destructive
          onConfirm={() => handleDeleteRowRecords(confirmDeleteRow)}
          onCancel={() => setConfirmDeleteRow(null)}
        />
      )}

      {confirmClearAll && (
        <ConfirmModal
          title={t('clearAllClassTitle')}
          description={t('clearAllClassDesc')}
          confirmLabel={t('deleteAll')}
          destructive
          onConfirm={() => {
            onReplaceClassScores([]);
            setConfirmClearAll(false);
          }}
          onCancel={() => setConfirmClearAll(false)}
        />
      )}
    </div>
  );
}
