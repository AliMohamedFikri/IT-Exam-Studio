import {
  ClassScoreRecord,
  CollegeGradingConfig,
  Subject,
  WorkspaceState,
} from '../types/exam';
import {
  clampScore,
  computeSubjectGradeStats,
  hasAnySubjectScore,
} from './gradingEngine';
import { cleanAiPastedInput, escapeCsvCell, parseCsv } from './importExport';
import { makeId } from './workspaceStore';

export type LeaderboardSortColumn =
  | 'rank'
  | 'name'
  | 'subject'
  | 'coursework'
  | 'total'
  | 'bonus'
  | `comp:${string}`;

export type LeaderboardSortDir = 'asc' | 'desc';

export type ClassAiFormat = 'csv' | 'json' | 'tsv';

export interface ComponentColumnDef {
  key: string; // normalized lowercase key
  label: string; // display label
  maxScore?: number;
  isFinal?: boolean;
}

export interface LeaderboardSubjectOption {
  key: string; // subjectId if linked, else `name:<normalized>`
  subjectId?: string;
  name: string;
  code?: string;
  fromWorkspace: boolean;
  importedCount: number;
  components: ComponentColumnDef[];
}

export interface LeaderboardRow {
  rowKey: string;
  studentName: string;
  studentCode?: string;
  isSelf: boolean;
  rank: number;
  subjectLabel: string;
  subjectCount: number;
  componentScores: Record<string, number>;
  bonus: number;
  courseworkTotal: number;
  finalTotal: number;
  totalScore: number;
  sourceRecords: ClassScoreRecord[];
}

export interface LeaderboardStats {
  totalStudents: number;
  myRank: number | null;
  myScore: number | null;
  classAverage: number | null;
  topScore: number | null;
}

export function normalizeLabelKey(label: string): string {
  return String(label ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function normalizeStudentKey(name: string): string {
  return String(name ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function makeSubjectFilterKey(subjectId: string | undefined, subjectName: string): string {
  return subjectId ? subjectId : `name:${normalizeLabelKey(subjectName)}`;
}

export function roundScore(n: number): number {
  return Math.round(n * 100) / 100;
}

const FINAL_LABEL_PATTERN = /^(final(\s+exam)?|written\s+final|فاينال|النهائي|الامتحان\s+النهائي)$/i;

export function isFinalComponentLabel(
  label: string,
  knownFinalKeys?: ReadonlySet<string>,
): boolean {
  const key = normalizeLabelKey(label);
  if (!key) return false;
  if (knownFinalKeys?.has(key)) return true;
  return FINAL_LABEL_PATTERN.test(key);
}

export function getSubjectComponentDefs(
  subject: Subject | undefined,
  collegeConfig: CollegeGradingConfig,
  options?: { includeFinal?: boolean },
): ComponentColumnDef[] {
  const includeFinal = options?.includeFinal ?? true;
  const defs: ComponentColumnDef[] = [];
  const seen = new Set<string>();
  const addDef = (label: string, maxScore?: number, isFinal = false) => {
    const clean = label.trim();
    if (!clean) return;
    if (isFinal && !includeFinal) return;
    const key = normalizeLabelKey(clean);
    if (seen.has(key)) return;
    seen.add(key);
    defs.push({ key, label: clean, maxScore, ...(isFinal ? { isFinal: true } : {}) });
  };

  if (subject) {
    for (const item of subject.gradeConfig.courseworkItems) {
      addDef(item.label, item.maxScore, false);
    }
    addDef(subject.gradeConfig.finalExamLabel, subject.gradeConfig.finalMax, true);
  } else {
    for (const item of collegeConfig.courseworkItems) {
      addDef(item.label, item.maxScore, false);
    }
    addDef(collegeConfig.finalExamLabel, collegeConfig.finalExamMax, true);
  }
  return defs;
}

export function buildSelfClassScoreRecords(
  workspace: WorkspaceState,
  selfDisplayName: string,
): ClassScoreRecord[] {
  const cleanName = selfDisplayName.trim() || 'You';
  const records: ClassScoreRecord[] = [];
  for (const subject of workspace.subjects) {
    if (!hasAnySubjectScore(subject.gradeConfig)) continue;
    const stats = computeSubjectGradeStats(subject, workspace.collegeConfig);
    const componentScores: Record<string, number> = {};
    for (const item of subject.gradeConfig.courseworkItems) {
      if (item.earnedScore !== undefined && Number.isFinite(item.earnedScore)) {
        componentScores[item.label.trim()] = roundScore(item.earnedScore);
      }
    }
    if (subject.gradeConfig.finalEarned !== undefined && Number.isFinite(subject.gradeConfig.finalEarned)) {
      componentScores[subject.gradeConfig.finalExamLabel.trim()] = roundScore(subject.gradeConfig.finalEarned);
    }
    const bonus = stats.courseworkBonusApplied > 0 ? roundScore(stats.courseworkBonusApplied) : undefined;
    records.push({
      id: `self-${subject.id}`,
      studentName: cleanName,
      subjectId: subject.id,
      subjectName: subject.name,
      componentScores,
      bonus,
      totalScore: roundScore(stats.totalEarned),
      updatedAt: subject.updatedAt ?? new Date().toISOString(),
    });
  }
  return records;
}

export function getAvailableLeaderboardSubjects(
  workspace: WorkspaceState,
  classScores: ClassScoreRecord[],
): LeaderboardSubjectOption[] {
  const map = new Map<string, LeaderboardSubjectOption>();

  for (const subject of workspace.subjects) {
    const key = makeSubjectFilterKey(subject.id, subject.name);
    map.set(key, {
      key,
      subjectId: subject.id,
      name: subject.name,
      code: subject.code || undefined,
      fromWorkspace: true,
      importedCount: 0,
      components: getSubjectComponentDefs(subject, workspace.collegeConfig),
    });
  }

  for (const rec of classScores) {
    // Try matching by subjectId first, then by normalized subject name
    let key = rec.subjectId && map.has(rec.subjectId)
      ? rec.subjectId
      : undefined;
    if (!key) {
      const targetNorm = normalizeLabelKey(rec.subjectName);
      for (const [k, opt] of map.entries()) {
        if (normalizeLabelKey(opt.name) === targetNorm) {
          key = k;
          break;
        }
      }
    }
    if (!key) {
      key = makeSubjectFilterKey(undefined, rec.subjectName);
      map.set(key, {
        key,
        name: rec.subjectName,
        fromWorkspace: false,
        importedCount: 0,
        components: [],
      });
    }
    const opt = map.get(key)!;
    opt.importedCount += 1;
    const seen = new Set(opt.components.map((c) => c.key));
    const knownFinalKeys = new Set(
      opt.components.filter((c) => c.isFinal).map((c) => c.key),
    );
    for (const label of Object.keys(rec.componentScores ?? {})) {
      const ck = normalizeLabelKey(label);
      if (ck && !seen.has(ck)) {
        seen.add(ck);
        const isFinal = isFinalComponentLabel(label, knownFinalKeys);
        opt.components.push({
          key: ck,
          label: label.trim(),
          ...(isFinal ? { isFinal: true } : {}),
        });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
}

function resolveRecordSubjectKey(
  rec: ClassScoreRecord,
  options: LeaderboardSubjectOption[],
): string {
  if (rec.subjectId) {
    const exact = options.find((o) => o.subjectId === rec.subjectId);
    if (exact) return exact.key;
  }
  const targetNorm = normalizeLabelKey(rec.subjectName);
  const byName = options.find((o) => normalizeLabelKey(o.name) === targetNorm);
  return byName ? byName.key : makeSubjectFilterKey(undefined, rec.subjectName);
}

export function buildLeaderboardView(params: {
  workspace: WorkspaceState;
  classScores: ClassScoreRecord[];
  includeSelf: boolean;
  includeFinal?: boolean;
  selfDisplayName: string;
  selectedSubjectKeys: string[]; // empty array = All Subjects
  searchQuery: string;
  sortColumn: LeaderboardSortColumn;
  sortDir: LeaderboardSortDir;
}): {
  subjectOptions: LeaderboardSubjectOption[];
  columns: ComponentColumnDef[];
  hasBonusColumn: boolean;
  courseworkMax?: number;
  finalMax?: number;
  totalMax?: number;
  rows: LeaderboardRow[];
  stats: LeaderboardStats;
} {
  const {
    workspace,
    classScores,
    includeSelf,
    includeFinal = false,
    selfDisplayName,
    selectedSubjectKeys,
    searchQuery,
    sortColumn,
    sortDir,
  } = params;

  const subjectOptions = getAvailableLeaderboardSubjects(workspace, classScores);
  const filterSet =
    selectedSubjectKeys.length > 0 ? new Set(selectedSubjectKeys) : null;

  const selfRecords = includeSelf
    ? buildSelfClassScoreRecords(workspace, selfDisplayName)
    : [];

  const allEntries: Array<{ rec: ClassScoreRecord; isSelf: boolean; subKey: string; subName: string }> = [];
  for (const rec of classScores) {
    const subKey = resolveRecordSubjectKey(rec, subjectOptions);
    if (filterSet && !filterSet.has(subKey)) continue;
    const matchedOpt = subjectOptions.find((o) => o.key === subKey);
    allEntries.push({
      rec,
      isSelf: false,
      subKey,
      subName: matchedOpt?.name ?? rec.subjectName,
    });
  }
  for (const rec of selfRecords) {
    const subKey = resolveRecordSubjectKey(rec, subjectOptions);
    if (filterSet && !filterSet.has(subKey)) continue;
    allEntries.push({ rec, isSelf: true, subKey, subName: rec.subjectName });
  }

  // Known Final Exam column keys across selected subjects + college config
  const activeSubjectOpts = filterSet
    ? subjectOptions.filter((o) => filterSet.has(o.key))
    : subjectOptions;
  const knownFinalKeys = new Set<string>([
    normalizeLabelKey(workspace.collegeConfig.finalExamLabel),
  ]);
  for (const opt of subjectOptions) {
    for (const c of opt.components) {
      if (c.isFinal) knownFinalKeys.add(c.key);
    }
  }

  // Dynamic component columns from selected subjects + actual entry data
  const colMap = new Map<string, ComponentColumnDef>();
  for (const opt of activeSubjectOpts) {
    for (const c of opt.components) {
      const isFinal = Boolean(c.isFinal || isFinalComponentLabel(c.label, knownFinalKeys));
      if (isFinal && !includeFinal) continue;
      if (!colMap.has(c.key)) {
        colMap.set(c.key, {
          key: c.key,
          label: c.label,
          maxScore: activeSubjectOpts.length === 1 ? c.maxScore : undefined,
          ...(isFinal ? { isFinal: true } : {}),
        });
      }
    }
  }
  let hasBonusColumn = false;
  for (const { rec } of allEntries) {
    if ((rec.bonus ?? 0) > 0) hasBonusColumn = true;
    for (const label of Object.keys(rec.componentScores ?? {})) {
      const ck = normalizeLabelKey(label);
      if (!ck) continue;
      const isFinal = isFinalComponentLabel(label, knownFinalKeys);
      if (isFinal && !includeFinal) continue;
      if (!colMap.has(ck)) {
        colMap.set(ck, {
          key: ck,
          label: label.trim(),
          ...(isFinal ? { isFinal: true } : {}),
        });
      }
    }
  }
  // Keep coursework columns first, then Final column(s) at the end
  const columns = Array.from(colMap.values()).sort((a, b) => {
    if (Boolean(a.isFinal) === Boolean(b.isFinal)) return 0;
    return a.isFinal ? 1 : -1;
  });

  // Compute max denominators when a single workspace-linked subject is selected
  let courseworkMax: number | undefined;
  let finalMax: number | undefined;
  let totalMax: number | undefined;
  if (activeSubjectOpts.length === 1 && activeSubjectOpts[0].fromWorkspace) {
    const cwDefs = activeSubjectOpts[0].components.filter((c) => !c.isFinal && c.maxScore !== undefined);
    const finDef = activeSubjectOpts[0].components.find((c) => c.isFinal && c.maxScore !== undefined);
    const linkedSubject = workspace.subjects.find((s) => s.id === activeSubjectOpts[0].subjectId);
    const sumCw = cwDefs.reduce((sum, c) => sum + (c.maxScore ?? 0), 0);
    const cwCap = linkedSubject?.gradeConfig.courseworkMaxCap ?? sumCw;
    if (cwCap > 0) courseworkMax = roundScore(cwCap);
    if (finDef?.maxScore !== undefined) finalMax = roundScore(finDef.maxScore);
    if (courseworkMax !== undefined || finalMax !== undefined) {
      totalMax = roundScore((courseworkMax ?? 0) + (finalMax ?? 0));
    }
  }

  // Aggregate one row per student (summing selected subjects)
  const grouped = new Map<
    string,
    {
      rowKey: string;
      studentName: string;
      studentCode?: string;
      isSelf: boolean;
      subjects: Set<string>;
      componentScores: Record<string, number>;
      bonus: number;
      courseworkTotal: number;
      finalTotal: number;
      totalScore: number;
      sourceRecords: ClassScoreRecord[];
    }
  >();

  for (const { rec, isSelf, subName } of allEntries) {
    const rowKey = isSelf ? '__self__' : normalizeStudentKey(rec.studentName);
    let agg = grouped.get(rowKey);
    if (!agg) {
      agg = {
        rowKey,
        studentName: rec.studentName.trim(),
        studentCode: rec.studentCode?.trim() || undefined,
        isSelf,
        subjects: new Set<string>(),
        componentScores: {},
        bonus: 0,
        courseworkTotal: 0,
        finalTotal: 0,
        totalScore: 0,
        sourceRecords: [],
      };
      grouped.set(rowKey, agg);
    }
    if (!agg.studentCode && rec.studentCode) agg.studentCode = rec.studentCode.trim();
    agg.subjects.add(subName);
    const recBonus = Number.isFinite(rec.bonus) ? Number(rec.bonus) : 0;
    agg.bonus = roundScore(agg.bonus + recBonus);

    const compEntries = Object.entries(rec.componentScores ?? {}).filter(
      ([, val]) => typeof val === 'number' && Number.isFinite(val),
    );
    let recCw = 0;
    let recFinal = 0;
    for (const [label, val] of compEntries) {
      const ck = normalizeLabelKey(label);
      const isFinal = isFinalComponentLabel(label, knownFinalKeys);
      if (isFinal) {
        recFinal += val;
      } else {
        recCw += val;
      }
      if (includeFinal || !isFinal) {
        agg.componentScores[ck] = roundScore((agg.componentScores[ck] ?? 0) + val);
      }
    }

    if (compEntries.length === 0) {
      // Fallback for single-total imported rows with no per-component breakdown
      const rawTotal = Number.isFinite(rec.totalScore) ? Number(rec.totalScore) : recBonus;
      agg.courseworkTotal = roundScore(agg.courseworkTotal + rawTotal);
      agg.totalScore = roundScore(agg.totalScore + rawTotal);
    } else {
      const cwWithBonus = roundScore(recCw + recBonus);
      const fullRecTotal = Number.isFinite(rec.totalScore)
        ? Number(rec.totalScore)
        : roundScore(cwWithBonus + recFinal);
      agg.courseworkTotal = roundScore(agg.courseworkTotal + cwWithBonus);
      agg.finalTotal = roundScore(agg.finalTotal + recFinal);
      agg.totalScore = roundScore(agg.totalScore + (includeFinal ? fullRecTotal : cwWithBonus));
    }

    if (!isSelf) {
      agg.sourceRecords.push(rec);
    }
  }

  const getRankScore = (item: { courseworkTotal: number; totalScore: number }) =>
    includeFinal ? item.totalScore : item.courseworkTotal;

  // Assign tie-aware competition ranks (1, 2, 2, 4) based on active ranking metric DESC
  const sortedForRank = Array.from(grouped.values()).sort((a, b) => {
    const diff = getRankScore(b) - getRankScore(a);
    if (diff !== 0) return diff;
    return a.studentName.localeCompare(b.studentName);
  });

  const rankedRows: LeaderboardRow[] = [];
  let prevScore: number | null = null;
  let currentRank = 0;
  for (let i = 0; i < sortedForRank.length; i += 1) {
    const item = sortedForRank[i];
    const activeScore = getRankScore(item);
    if (prevScore === null || activeScore !== prevScore) {
      currentRank = i + 1;
      prevScore = activeScore;
    }
    const subNames = Array.from(item.subjects);
    rankedRows.push({
      rowKey: item.rowKey,
      studentName: item.studentName,
      studentCode: item.studentCode,
      isSelf: item.isSelf,
      rank: currentRank,
      subjectLabel:
        subNames.length === 1
          ? subNames[0]
          : `${subNames.length} subjects`,
      subjectCount: subNames.length,
      componentScores: item.componentScores,
      bonus: item.bonus,
      courseworkTotal: item.courseworkTotal,
      finalTotal: item.finalTotal,
      totalScore: item.totalScore,
      sourceRecords: item.sourceRecords,
    });
  }

  // Compute stats across the full filtered cohort (before text search)
  const totalStudents = rankedRows.length;
  const selfRow = rankedRows.find((r) => r.isSelf) ?? null;
  const classAverage =
    totalStudents > 0
      ? roundScore(rankedRows.reduce((s, r) => s + getRankScore(r), 0) / totalStudents)
      : null;
  const topScore = totalStudents > 0 ? getRankScore(rankedRows[0]) : null;

  // Apply search query
  const q = searchQuery.trim().toLowerCase();
  const visible = q
    ? rankedRows.filter(
        (r) =>
          r.studentName.toLowerCase().includes(q) ||
          (r.studentCode?.toLowerCase().includes(q) ?? false),
      )
    : rankedRows;

  // Apply active header column sort
  const factor = sortDir === 'asc' ? 1 : -1;
  const sortedVisible = [...visible].sort((a, b) => {
    let cmp = 0;
    if (sortColumn === 'rank') {
      cmp = a.rank - b.rank;
    } else if (sortColumn === 'name') {
      cmp = a.studentName.localeCompare(b.studentName);
    } else if (sortColumn === 'subject') {
      cmp = a.subjectLabel.localeCompare(b.subjectLabel);
    } else if (sortColumn === 'coursework') {
      cmp = a.courseworkTotal - b.courseworkTotal;
    } else if (sortColumn === 'bonus') {
      cmp = a.bonus - b.bonus;
    } else if (sortColumn.startsWith('comp:')) {
      const ck = sortColumn.slice(5);
      const av = a.componentScores[ck] ?? -1;
      const bv = b.componentScores[ck] ?? -1;
      cmp = av - bv;
    } else {
      cmp = getRankScore(a) - getRankScore(b);
    }
    if (cmp !== 0) return cmp * factor;
    return a.studentName.localeCompare(b.studentName);
  });

  return {
    subjectOptions,
    columns,
    hasBonusColumn,
    courseworkMax,
    finalMax,
    totalMax,
    rows: sortedVisible,
    stats: {
      totalStudents,
      myRank: selfRow ? selfRow.rank : null,
      myScore: selfRow ? getRankScore(selfRow) : null,
      classAverage,
      topScore,
    },
  };
}

// ---------- Smart Import Parser (CSV / TSV Excel Paste / JSON) ----------

export interface ParsedClassTable {
  detectedFormat: 'json' | 'tsv' | 'csv';
  headers: string[];
  rows: Record<string, string>[];
  errors: string[];
}

function parseDelimitedText(text: string, delimiter: '\t' | ','): string[][] {
  if (delimiter === ',') return parseCsv(text);
  // Simple TSV parser supporting quoted fields from Excel/Sheets paste
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === '\t') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\r') {
      continue;
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  rows.push(row);
  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

export function parseClassScoresText(rawText: string): ParsedClassTable {
  const cleaned = cleanAiPastedInput(rawText).cleaned.trim();
  if (!cleaned) {
    return {
      detectedFormat: 'csv',
      headers: [],
      rows: [],
      errors: ['Paste CSV, TSV (Excel/Sheets), or JSON data first.'],
    };
  }

  // Try JSON first when text starts with [ or {
  if (cleaned.startsWith('[') || cleaned.startsWith('{')) {
    try {
      const parsed = JSON.parse(cleaned);
      const list: unknown[] = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as Record<string, unknown>).students)
          ? ((parsed as Record<string, unknown>).students as unknown[])
          : parsed && typeof parsed === 'object' && Array.isArray((parsed as Record<string, unknown>).records)
            ? ((parsed as Record<string, unknown>).records as unknown[])
            : parsed && typeof parsed === 'object'
              ? [parsed]
              : [];

      const headerSet = new Set<string>();
      const rows: Record<string, string>[] = [];
      for (const item of list) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
        const flat: Record<string, string> = {};
        for (const [k, v] of Object.entries(item as Record<string, unknown>)) {
          if (k === 'componentScores' || k === 'scores' || k === 'components') {
            if (v && typeof v === 'object' && !Array.isArray(v)) {
              for (const [ck, cv] of Object.entries(v as Record<string, unknown>)) {
                headerSet.add(ck);
                flat[ck] = cv === null || cv === undefined ? '' : String(cv);
              }
            }
          } else {
            headerSet.add(k);
            flat[k] = v === null || v === undefined ? '' : String(v);
          }
        }
        rows.push(flat);
      }

      if (rows.length === 0) {
        return {
          detectedFormat: 'json',
          headers: [],
          rows: [],
          errors: ['JSON contained no student row objects.'],
        };
      }
      return {
        detectedFormat: 'json',
        headers: Array.from(headerSet),
        rows,
        errors: [],
      };
    } catch {
      return {
        detectedFormat: 'json',
        headers: [],
        rows: [],
        errors: ['Invalid JSON syntax. Check brackets, quotes, and commas.'],
      };
    }
  }

  // Detect TSV vs CSV by inspecting the first non-empty line
  const firstLine = cleaned.split(/\r?\n/).find((l: string) => l.trim().length > 0) ?? '';
  const detectedFormat: 'tsv' | 'csv' =
    firstLine.includes('\t') && (firstLine.split('\t').length >= firstLine.split(',').length)
      ? 'tsv'
      : 'csv';

  const matrix = parseDelimitedText(cleaned, detectedFormat === 'tsv' ? '\t' : ',');
  if (matrix.length < 2) {
    return {
      detectedFormat,
      headers: matrix[0] ?? [],
      rows: [],
      errors: ['Include a header row followed by at least one student row.'],
    };
  }

  const headers = matrix[0].map((h, i) => h.trim() || `Column ${i + 1}`);
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < matrix.length; i += 1) {
    const line = matrix[i];
    if (!line.some((c) => c.trim().length > 0)) continue;
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = (line[idx] ?? '').trim();
    });
    rows.push(obj);
  }

  return { detectedFormat, headers, rows, errors: [] };
}

export type HeaderTargetRole =
  | 'ignore'
  | 'name'
  | 'code'
  | 'subject'
  | 'bonus'
  | 'total'
  | `comp:${string}`;

export function autoMapHeadersToComponents(
  headers: string[],
  componentLabels: string[],
): Record<string, HeaderTargetRole> {
  const mapping: Record<string, HeaderTargetRole> = {};
  let nameAssigned = false;
  let codeAssigned = false;
  let subjectAssigned = false;
  let bonusAssigned = false;
  let totalAssigned = false;

  const compMap = componentLabels.map((label) => ({
    label,
    norm: normalizeLabelKey(label),
  }));

  for (const h of headers) {
    const norm = normalizeLabelKey(h).replace(/[_-]+/g, ' ');

    if (!nameAssigned && /^(student ?name|full ?name|name|student|الاسم|اسم الطالب)$/.test(norm)) {
      mapping[h] = 'name';
      nameAssigned = true;
      continue;
    }
    if (!codeAssigned && /^(student ?id|student ?code|id|code|roll|seat|رقم الجلوس|الكود)$/.test(norm)) {
      mapping[h] = 'code';
      codeAssigned = true;
      continue;
    }
    if (!subjectAssigned && /^(subject|course|module|subject ?name|المادة)$/.test(norm)) {
      mapping[h] = 'subject';
      subjectAssigned = true;
      continue;
    }
    if (!bonusAssigned && /(bonus|extra|بونص)/.test(norm)) {
      mapping[h] = 'bonus';
      bonusAssigned = true;
      continue;
    }
    if (!totalAssigned && /^(total|total ?score|sum|grand ?total|المجموع|الدرجة النهائية|الاجمالي)$/.test(norm)) {
      mapping[h] = 'total';
      totalAssigned = true;
      continue;
    }

    // Match against known subject grading component labels
    const matchedComp = compMap.find(
      (c) => c.norm === norm || (norm.length >= 3 && (c.norm.includes(norm) || norm.includes(c.norm))),
    );
    if (matchedComp) {
      mapping[h] = `comp:${matchedComp.label}`;
      continue;
    }

    // Fallback: treat any remaining numeric-looking score column (not rank/no/#) as custom component
    if (/^(#|no\.?|rank|seq|serial|م|الترتيب)$/.test(norm)) {
      mapping[h] = 'ignore';
    } else if (/^(final|midterm|mid|oral|practical|lab|quiz|quizzes|assignment|assignments|cw|coursework|attendance|project)/.test(norm)) {
      mapping[h] = `comp:${h.trim()}`;
    } else {
      mapping[h] = 'ignore';
    }
  }

  return mapping;
}

function parseNumericScore(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '—' || /^n\/?a$/i.test(cleaned)) {
    return undefined;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : undefined;
}

export function materializeImportedClassScores(params: {
  rows: Record<string, string>[];
  mapping: Record<string, HeaderTargetRole>;
  defaultSubjectId?: string;
  defaultSubjectName: string;
  existingScores: ClassScoreRecord[];
  mode: 'merge' | 'replace-subject';
}): {
  nextScores: ClassScoreRecord[];
  importedCount: number;
  skippedCount: number;
  warnings: string[];
} {
  const {
    rows,
    mapping,
    defaultSubjectId,
    defaultSubjectName,
    existingScores,
    mode,
  } = params;

  const warnings: string[] = [];
  const now = new Date().toISOString().slice(0, 24);
  const incomingRecords: ClassScoreRecord[] = [];
  let skippedCount = 0;

  const hasNameCol = Object.values(mapping).includes('name');
  if (!hasNameCol) {
    return {
      nextScores: existingScores,
      importedCount: 0,
      skippedCount: rows.length,
      warnings: ['Map at least one column to Student Name before importing.'],
    };
  }

  rows.forEach((row, idx) => {
    let studentName = '';
    let studentCode: string | undefined;
    let subjectName = defaultSubjectName.trim();
    let bonus: number | undefined;
    let explicitTotal: number | undefined;
    const componentScores: Record<string, number> = {};

    for (const [header, role] of Object.entries(mapping)) {
      const val = row[header] ?? '';
      if (role === 'ignore') continue;
      if (role === 'name') {
        studentName = val.trim().slice(0, 120);
      } else if (role === 'code') {
        const c = val.trim().slice(0, 40);
        if (c) studentCode = c;
      } else if (role === 'subject') {
        const s = val.trim().slice(0, 160);
        if (s) subjectName = s;
      } else if (role === 'bonus') {
        const num = parseNumericScore(val);
        if (num !== undefined) bonus = roundScore(clampScore(num, 0, 500));
      } else if (role === 'total') {
        const num = parseNumericScore(val);
        if (num !== undefined) explicitTotal = roundScore(clampScore(num, 0, 5000));
      } else if (role.startsWith('comp:')) {
        const compLabel = role.slice(5).trim().slice(0, 80);
        const num = parseNumericScore(val);
        if (compLabel && num !== undefined) {
          componentScores[compLabel] = roundScore(clampScore(num, 0, 1000));
        }
      }
    }

    if (!studentName) {
      skippedCount += 1;
      if (warnings.length < 5) {
        warnings.push(`Row ${idx + 1} skipped (missing student name).`);
      }
      return;
    }

    if (!subjectName) {
      skippedCount += 1;
      if (warnings.length < 5) {
        warnings.push(`Row ${idx + 1} skipped (missing subject name).`);
      }
      return;
    }

    const compSum = Object.values(componentScores).reduce((s, n) => s + n, 0) + (bonus ?? 0);
    const totalScore = roundScore(
      clampScore(
        Object.keys(componentScores).length > 0 || (bonus ?? 0) > 0
          ? explicitTotal !== undefined
            ? explicitTotal
            : compSum
          : explicitTotal ?? 0,
        0,
        5000,
      ),
    );

    const linkedSubjectId =
      defaultSubjectId && normalizeLabelKey(subjectName) === normalizeLabelKey(defaultSubjectName)
        ? defaultSubjectId
        : undefined;

    incomingRecords.push({
      id: makeId('cs'),
      studentName,
      studentCode,
      subjectId: linkedSubjectId,
      subjectName,
      componentScores,
      bonus,
      totalScore,
      updatedAt: now,
    });
  });

  if (incomingRecords.length === 0) {
    return { nextScores: existingScores, importedCount: 0, skippedCount, warnings };
  }

  let base = [...existingScores];
  if (mode === 'replace-subject') {
    const replacedNorm = new Set(incomingRecords.map((r) => normalizeLabelKey(r.subjectName)));
    base = base.filter(
      (r) =>
        !replacedNorm.has(normalizeLabelKey(r.subjectName)) &&
        !(defaultSubjectId && r.subjectId === defaultSubjectId),
    );
  }

  const byStudentSubject = new Map<string, number>();
  base.forEach((rec, i) => {
    byStudentSubject.set(`${normalizeStudentKey(rec.studentName)}::${normalizeLabelKey(rec.subjectName)}`, i);
  });

  for (const inc of incomingRecords) {
    const k = `${normalizeStudentKey(inc.studentName)}::${normalizeLabelKey(inc.subjectName)}`;
    const existingIdx = byStudentSubject.get(k);
    if (existingIdx !== undefined) {
      base[existingIdx] = { ...inc, id: base[existingIdx].id };
    } else {
      byStudentSubject.set(k, base.length);
      base.push(inc);
    }
  }

  return {
    nextScores: base,
    importedCount: incomingRecords.length,
    skippedCount,
    warnings,
  };
}

// ---------- AI Prompt Builder for Converting PDFs / Images / Unstructured Lists ----------

export function buildClassScoreAiPrompt(params: {
  subjectName: string;
  components: ComponentColumnDef[];
  includeStudentCode: boolean;
  includeBonus: boolean;
  includeFinal?: boolean;
  format: ClassAiFormat;
}): string {
  const {
    subjectName,
    components,
    includeStudentCode,
    includeBonus,
    includeFinal = false,
    format,
  } = params;
  const visibleComponents = includeFinal
    ? components
    : components.filter((c) => !c.isFinal && !isFinalComponentLabel(c.label));
  const totalColName = includeFinal ? 'Total Score' : 'Coursework Total';
  const totalFieldName = includeFinal ? 'totalScore' : 'courseworkTotal';
  const scopeLabel = includeFinal ? 'full scores (Coursework + Final Exam)' : 'Coursework scores only (exclude Final Exam)';

  const cols: string[] = ['Student Name'];
  if (includeStudentCode) cols.push('Student ID');
  cols.push('Subject');
  for (const c of visibleComponents) {
    cols.push(c.label);
  }
  if (includeBonus) cols.push('Bonus');
  cols.push(totalColName);

  const compRules =
    visibleComponents.length > 0
      ? visibleComponents
          .map((c) =>
            c.maxScore !== undefined
              ? `- "${c.label}" (numeric, max ${c.maxScore})`
              : `- "${c.label}" (numeric)`,
          )
          .join('\n')
      : '- Keep each numeric coursework assessment column found in the document.';

  const sampleScores = visibleComponents.map((c) =>
    c.maxScore ? Math.round(c.maxScore * 0.85 * 10) / 10 : 0,
  );
  const sampleTotal = roundScore(sampleScores.reduce((s, n) => s + n, 0));

  if (format === 'json') {
    const sampleObj: Record<string, string | number> = {
      studentName: 'Sara Ahmed',
      ...(includeStudentCode ? { studentCode: '2026014' } : {}),
      subjectName: subjectName || 'Subject Name',
      ...Object.fromEntries(visibleComponents.map((c, i) => [c.label, sampleScores[i]])),
      ...(includeBonus ? { Bonus: 0 } : {}),
      [totalFieldName]: sampleTotal,
    };
    return [
      `Extract all student ${scopeLabel} from the attached grade sheet (PDF, image, Excel, or text) and convert them into a valid JSON array.`,
      `Return ONLY the raw JSON array inside a single code block — no explanations or extra text.`,
      '',
      `Target Subject: "${subjectName || 'Subject Name'}"`,
      `Required fields per student object:`,
      `- "studentName" (string, exact full name)`,
      ...(includeStudentCode ? [`- "studentCode" (string, seat/ID number if available, else omit)`] : []),
      `- "subjectName" (string, use "${subjectName || 'Subject Name'}")`,
      compRules,
      ...(includeBonus ? [`- "Bonus" (numeric, 0 if none)`] : []),
      `- "${totalFieldName}" (numeric sum of the included columns)`,
      '',
      `Rules:`,
      `- Leave missing/absent component scores blank or 0 (never put "N/A", "ABS", or text inside numeric fields).`,
      `- Preserve exact decimals (e.g., 17.5).`,
      `- Include every student row — do not skip or summarize.`,
      '',
      `Example JSON structure:`,
      JSON.stringify([sampleObj], null, 2),
    ].join('\n');
  }

  const sepLabel = format === 'tsv' ? 'TAB-separated (TSV / Excel paste)' : 'CSV (comma-separated)';
  const sep = format === 'tsv' ? '\t' : ',';
  const sampleRow = [
    'Sara Ahmed',
    ...(includeStudentCode ? ['2026014'] : []),
    subjectName || 'Subject Name',
    ...sampleScores.map((n) => String(n)),
    ...(includeBonus ? ['0'] : []),
    String(sampleTotal),
  ].join(sep);

  return [
    `Extract all student ${scopeLabel} from the attached grade sheet (PDF, image, Excel, or text) and convert them into clean ${sepLabel} format.`,
    `Return ONLY the ${format.toUpperCase()} text inside a single code block — no explanations, notes, or markdown tables.`,
    '',
    `Exact header columns (in order):`,
    cols.join(sep),
    '',
    `Target Subject: "${subjectName || 'Subject Name'}"`,
    `Score columns:`,
    compRules,
    '',
    `Rules:`,
    `- First line must be the exact header row above.`,
    `- Keep numeric fields strictly numeric (no units, no "/20", no "ABS" or "N/A" — leave blank if absent).`,
    `- Preserve exact decimals (e.g., 17.5).`,
    format === 'csv'
      ? `- Wrap any name containing a comma in double quotes.`
      : `- Separate every column with a single TAB character so it pastes directly into Excel or IT Exam Studio.`,
    `- Include every single student row with no omissions.`,
    '',
    `Example output:`,
    cols.join(sep),
    sampleRow,
  ].join('\n');
}

export function exportClassScoresToCsv(
  rows: LeaderboardRow[],
  columns: ComponentColumnDef[],
  hasBonusColumn: boolean,
  options?: { includeFinal?: boolean },
): string {
  const includeFinal = options?.includeFinal ?? true;
  const esc = (val: string | number) =>
    typeof val === 'number' ? String(val) : escapeCsvCell(String(val ?? ''));
  const cwColumns = columns.filter((c) => !c.isFinal);
  const finalColumns = includeFinal ? columns.filter((c) => c.isFinal) : [];
  const header = [
    'Rank',
    'Student Name',
    'Student ID',
    'Subject',
    'Coursework Total',
    ...cwColumns.map((c) => c.label),
    ...(hasBonusColumn ? ['Bonus'] : []),
    ...finalColumns.map((c) => c.label),
    ...(includeFinal ? ['Total Score'] : []),
  ];
  const lines = [header.map(esc).join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.rank,
        r.studentName,
        r.studentCode ?? '',
        r.subjectLabel,
        r.courseworkTotal,
        ...cwColumns.map((c) =>
          r.componentScores[c.key] !== undefined ? r.componentScores[c.key] : '',
        ),
        ...(hasBonusColumn ? [r.bonus > 0 ? r.bonus : ''] : []),
        ...finalColumns.map((c) =>
          r.componentScores[c.key] !== undefined ? r.componentScores[c.key] : '',
        ),
        ...(includeFinal ? [r.totalScore] : []),
      ]
        .map(esc)
        .join(','),
    );
  }
  return lines.join('\n');
}

/** Single fixed copy-ready sample CSV schema prompt for converting grade sheets. */
export const SAMPLE_CLASS_SHEET_SCHEMA_PROMPT = [
  'Extract all student scores from the attached grade sheet (PDF, image, Excel, or text) and convert them into clean CSV format.',
  'Return ONLY the raw CSV text inside a single code block — no explanations, notes, or markdown tables.',
  '',
  'Exact header columns (in order):',
  'Student Name,Student ID,Subject,Midterm Exam,Oral Exam,Practical,Bonus,Coursework Total',
  '',
  'Rules:',
  '- First line must be the exact header row above.',
  '- Keep numeric fields strictly numeric (no units, no "/20", no "ABS" or "N/A" — leave blank if absent, or 0 for no bonus).',
  '- Preserve exact decimals (e.g., 17.5).',
  '- Wrap any name containing a comma in double quotes.',
  '- Include every single student row with no omissions.',
  '',
  'Example output:',
  'Student Name,Student ID,Subject,Midterm Exam,Oral Exam,Practical,Bonus,Coursework Total',
  'Sara Ahmed,2026014,Network & Wireless,18,8.5,14,0,40.5',
  'Omar Hassan,2026029,Network & Wireless,16.5,9,13.5,1,40',
].join('\n');

