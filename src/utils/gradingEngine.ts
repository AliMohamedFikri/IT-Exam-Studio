import {
  CollegeGradingConfig,
  CourseworkTemplateItem,
  GpaScaleBand,
  Subject,
  SubjectBonusItem,
  SubjectGradeConfig,
  SubjectGradeItem,
} from '../types/exam';

export const DEFAULT_GPA_SCALE: GpaScaleBand[] = [
  { letter: 'A+', minPercent: 95, points: 4.0 },
  { letter: 'A', minPercent: 90, points: 4.0 },
  { letter: 'A-', minPercent: 85, points: 3.7 },
  { letter: 'B+', minPercent: 80, points: 3.3 },
  { letter: 'B', minPercent: 75, points: 3.0 },
  { letter: 'B-', minPercent: 70, points: 2.7 },
  { letter: 'C+', minPercent: 65, points: 2.3 },
  { letter: 'C', minPercent: 60, points: 2.0 },
  { letter: 'C-', minPercent: 55, points: 1.7 },
  { letter: 'D', minPercent: 50, points: 1.0 },
  { letter: 'F', minPercent: 0, points: 0.0 },
];

export const DEFAULT_COURSEWORK_ITEMS: CourseworkTemplateItem[] = [
  { id: 'cw-midterm', label: 'Midterm Exam', maxScore: 15 },
  { id: 'cw-oral', label: 'Oral Exam', maxScore: 10 },
  { id: 'cw-practical', label: 'Practical Exam', maxScore: 15 },
];

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function clampScore(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, round2(val)));
}

export function createDefaultCollegeConfig(nowIso: string = new Date().toISOString()): CollegeGradingConfig {
  return {
    finalExamLabel: 'Final Exam',
    finalExamMax: 60,
    defaultCreditHours: 3,
    passingPercent: 60,
    courseworkItems: DEFAULT_COURSEWORK_ITEMS.map((item) => ({ ...item })),
    gpaScale: DEFAULT_GPA_SCALE.map((band) => ({ ...band })),
    updatedAt: nowIso,
  };
}

export function normalizeGpaScale(scale?: GpaScaleBand[]): GpaScaleBand[] {
  if (!Array.isArray(scale) || scale.length === 0) {
    return DEFAULT_GPA_SCALE.map((b) => ({ ...b }));
  }
  const cleaned = scale
    .slice(0, 20)
    .map((band) => ({
      letter: String(band?.letter ?? '').trim().slice(0, 8) || 'F',
      minPercent: clampScore(Number(band?.minPercent ?? 0), 0, 100),
      points: clampScore(Number(band?.points ?? 0), 0, 4.0),
    }))
    .sort((a, b) => b.minPercent - a.minPercent);

  return cleaned.length > 0 ? cleaned : DEFAULT_GPA_SCALE.map((b) => ({ ...b }));
}

export function normalizeCourseworkTemplate(items?: CourseworkTemplateItem[]): CourseworkTemplateItem[] {
  if (!Array.isArray(items)) {
    return DEFAULT_COURSEWORK_ITEMS.map((i) => ({ ...i }));
  }
  return items.slice(0, 20).map((item, idx) => ({
    id:
      typeof item?.id === 'string' && /^[a-zA-Z0-9_\-]+$/.test(item.id.trim())
        ? item.id.trim().slice(0, 80)
        : `cw-${idx + 1}`,
    label: String(item?.label ?? '').trim().slice(0, 80) || `Coursework ${idx + 1}`,
    maxScore: clampScore(Number(item?.maxScore ?? 0), 0, 500),
  }));
}

export function normalizeCollegeConfig(
  raw?: Partial<CollegeGradingConfig> | null,
  fallbackNow: string = new Date().toISOString(),
): CollegeGradingConfig {
  const defaults = createDefaultCollegeConfig(fallbackNow);
  if (!raw || typeof raw !== 'object') return defaults;

  return {
    finalExamLabel: String(raw.finalExamLabel ?? '').trim().slice(0, 80) || defaults.finalExamLabel,
    finalExamMax:
      typeof raw.finalExamMax === 'number' && Number.isFinite(raw.finalExamMax)
        ? clampScore(raw.finalExamMax, 0, 1000)
        : defaults.finalExamMax,
    defaultCreditHours:
      typeof raw.defaultCreditHours === 'number' && Number.isFinite(raw.defaultCreditHours)
        ? clampScore(raw.defaultCreditHours, 0.5, 12)
        : defaults.defaultCreditHours,
    passingPercent:
      typeof raw.passingPercent === 'number' && Number.isFinite(raw.passingPercent)
        ? clampScore(raw.passingPercent, 0, 100)
        : defaults.passingPercent,
    courseworkItems: Array.isArray(raw.courseworkItems)
      ? normalizeCourseworkTemplate(raw.courseworkItems)
      : defaults.courseworkItems,
    gpaScale: normalizeGpaScale(raw.gpaScale),
    updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt.length >= 10 ? raw.updatedAt : fallbackNow,
  };
}

export function createSubjectGradeConfigFromCollege(
  config: CollegeGradingConfig,
  nowIso: string = new Date().toISOString(),
): SubjectGradeConfig {
  return {
    finalExamLabel: config.finalExamLabel.trim() || 'Final Exam',
    finalMax: clampScore(config.finalExamMax, 0, 1000),
    finalEarned: undefined,
    courseworkItems: config.courseworkItems.map((item) => ({
      id: item.id,
      label: item.label,
      maxScore: clampScore(item.maxScore, 0, 500),
      earnedScore: undefined,
    })),
    bonusItems: [],
    updatedAt: nowIso,
  };
}

export function normalizeSubjectGradeConfig(
  raw: Partial<SubjectGradeConfig> | undefined | null,
  fallbackCollege: CollegeGradingConfig,
): SubjectGradeConfig {
  if (!raw || typeof raw !== 'object') {
    return createSubjectGradeConfigFromCollege(fallbackCollege);
  }
  const finalMax =
    typeof raw.finalMax === 'number' && Number.isFinite(raw.finalMax)
      ? clampScore(raw.finalMax, 0, 1000)
      : fallbackCollege.finalExamMax;

  const finalEarned =
    typeof raw.finalEarned === 'number' && Number.isFinite(raw.finalEarned)
      ? clampScore(raw.finalEarned, 0, finalMax)
      : undefined;

  const courseworkMaxCap =
    typeof raw.courseworkMaxCap === 'number' && Number.isFinite(raw.courseworkMaxCap)
      ? clampScore(raw.courseworkMaxCap, 0, 1000)
      : undefined;

  const courseworkItems: SubjectGradeItem[] = Array.isArray(raw.courseworkItems)
    ? raw.courseworkItems.slice(0, 30).map((item, idx) => {
        const maxScore = clampScore(Number(item?.maxScore ?? 0), 0, 500);
        const earnedScore =
          typeof item?.earnedScore === 'number' && Number.isFinite(item.earnedScore)
            ? clampScore(item.earnedScore, 0, maxScore)
            : undefined;
        return {
          id:
            typeof item?.id === 'string' && /^[a-zA-Z0-9_\-]+$/.test(item.id.trim())
              ? item.id.trim().slice(0, 80)
              : `cw-${idx + 1}`,
          label: String(item?.label ?? '').trim().slice(0, 80) || `Item ${idx + 1}`,
          maxScore,
          ...(earnedScore !== undefined ? { earnedScore } : {}),
        };
      })
    : createSubjectGradeConfigFromCollege(fallbackCollege).courseworkItems;

  const courseworkIdSet = new Set(courseworkItems.map((it) => it.id));
  const bonusItems: SubjectBonusItem[] = Array.isArray(raw.bonusItems)
    ? raw.bonusItems.slice(0, 20).map((item, idx) => {
        const rawTarget =
          typeof item?.targetItemId === 'string' ? item.targetItemId.trim() : '';
        const targetItemId =
          rawTarget && rawTarget !== 'coursework' && courseworkIdSet.has(rawTarget)
            ? rawTarget
            : undefined;
        return {
          id:
            typeof item?.id === 'string' && /^[a-zA-Z0-9_\-]+$/.test(item.id.trim())
              ? item.id.trim().slice(0, 80)
              : `bonus-${idx + 1}`,
          label: String(item?.label ?? '').trim().slice(0, 80) || `Bonus ${idx + 1}`,
          score: clampScore(Number(item?.score ?? 0), 0, 100),
          ...(targetItemId ? { targetItemId } : {}),
        };
      })
    : [];

  return {
    finalExamLabel: String(raw.finalExamLabel ?? '').trim().slice(0, 80) || fallbackCollege.finalExamLabel || 'Final Exam',
    finalMax,
    ...(finalEarned !== undefined ? { finalEarned } : {}),
    ...(courseworkMaxCap !== undefined ? { courseworkMaxCap } : {}),
    courseworkItems,
    bonusItems,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

export function resolveGpaForPercent(
  percent: number,
  scale: GpaScaleBand[],
): { letter: string; points: number } {
  const sorted = normalizeGpaScale(scale);
  for (const band of sorted) {
    if (percent >= band.minPercent) {
      return { letter: band.letter, points: band.points };
    }
  }
  const lowest = sorted[sorted.length - 1];
  return lowest ? { letter: lowest.letter, points: lowest.points } : { letter: 'F', points: 0.0 };
}

export function hasAnySubjectScore(gradeConfig: SubjectGradeConfig): boolean {
  return (
    gradeConfig.finalEarned !== undefined ||
    gradeConfig.courseworkItems.some((item) => item.earnedScore !== undefined) ||
    (gradeConfig.bonusItems ?? []).some((item) => item.score > 0)
  );
}

export type SubjectGradeStatus = 'passed' | 'in-progress' | 'at-risk' | 'ungraded';

export interface CourseworkItemBonusStat {
  itemId: string;
  maxScore: number;
  baseEarned: number | undefined;
  bonusRaw: number;
  bonusApplied: number;
  rawTotal: number;
  effectiveEarned: number;
  isCapped: boolean;
}

export interface SubjectGradeStats {
  subjectId: string;
  creditHours: number;
  finalLabel: string;
  finalMax: number;
  finalEarned: number | undefined;
  regularCourseworkMax: number;
  regularCourseworkEarned: number;
  courseworkMaxCap: number | undefined;
  bonusEarned: number;
  bonusCount: number;
  targetedBonusRaw: number;
  targetedBonusApplied: number;
  fullCourseworkBonusRaw: number;
  fullCourseworkBonusApplied: number;
  courseworkBonusApplied: number;
  courseworkRawEarned: number;
  isCourseworkCapped: boolean;
  isAnyBonusCapped: boolean;
  itemBonusStats: Record<string, CourseworkItemBonusStat>;
  courseworkMax: number;
  courseworkEarned: number;
  courseworkGradedMax: number;
  courseworkEnteredCount: number;
  courseworkTotalCount: number;
  totalMax: number;
  totalEarned: number;
  gradedMax: number;
  isPartialScore: boolean;
  displayMax: number;
  ungradedRemaining: number;
  overallPercent: number;
  gradedPercent: number;
  effectivePercent: number;
  hasAnyScore: boolean;
  isComplete: boolean;
  letterGrade: string;
  gpaPoints: number | null;
  status: SubjectGradeStatus;
}

export function computeSubjectGradeStats(
  subject: Subject,
  collegeConfig: CollegeGradingConfig,
): SubjectGradeStats {
  const cfg = normalizeSubjectGradeConfig(subject.gradeConfig, collegeConfig);
  const creditHours = clampScore(
    Number(subject.creditHours ?? collegeConfig.defaultCreditHours),
    0.5,
    12,
  );

  const bonusItems = cfg.bonusItems ?? [];
  const courseworkIdSet = new Set(cfg.courseworkItems.map((it) => it.id));
  const rawBonusByItem = new Map<string, number>();
  let fullCourseworkBonusRaw = 0;
  let targetedBonusRaw = 0;
  let bonusEarned = 0;

  for (const bonus of bonusItems) {
    bonusEarned += bonus.score;
    const targetId = bonus.targetItemId;
    if (targetId && courseworkIdSet.has(targetId)) {
      rawBonusByItem.set(targetId, (rawBonusByItem.get(targetId) ?? 0) + bonus.score);
      targetedBonusRaw += bonus.score;
    } else {
      fullCourseworkBonusRaw += bonus.score;
    }
  }

  let regularCourseworkMax = 0;
  let regularCourseworkEarned = 0;
  let afterItemBonusEarned = 0;
  let targetedBonusApplied = 0;
  let anyItemCapped = false;
  let courseworkGradedMax = 0;
  let courseworkEnteredCount = 0;
  const itemBonusStats: Record<string, CourseworkItemBonusStat> = {};

  for (const item of cfg.courseworkItems) {
    regularCourseworkMax += item.maxScore;
    const itemBonusRaw = round2(rawBonusByItem.get(item.id) ?? 0);
    const hasBaseScore = item.earnedScore !== undefined;
    const baseNum = hasBaseScore ? item.earnedScore! : 0;

    if (hasBaseScore) {
      regularCourseworkEarned += baseNum;
      courseworkEnteredCount++;
    }
    if (hasBaseScore || itemBonusRaw > 0) {
      courseworkGradedMax += item.maxScore;
    }

    const rawTotal = round2(baseNum + itemBonusRaw);
    const effectiveEarned = round2(Math.min(item.maxScore, rawTotal));
    const itemBonusApplied = round2(Math.max(0, effectiveEarned - baseNum));
    const isItemCapped = rawTotal > item.maxScore;
    if (isItemCapped) anyItemCapped = true;

    afterItemBonusEarned += effectiveEarned;
    targetedBonusApplied += itemBonusApplied;

    itemBonusStats[item.id] = {
      itemId: item.id,
      maxScore: item.maxScore,
      baseEarned: item.earnedScore,
      bonusRaw: itemBonusRaw,
      bonusApplied: itemBonusApplied,
      rawTotal,
      effectiveEarned,
      isCapped: isItemCapped,
    };
  }

  const safeRegularMax = round2(regularCourseworkMax);
  const safeRegularEarned = round2(regularCourseworkEarned);
  const safeBonusEarned = round2(bonusEarned);
  const safeTargetedBonusRaw = round2(targetedBonusRaw);
  const safeTargetedBonusApplied = round2(targetedBonusApplied);
  const safeFullCwBonusRaw = round2(fullCourseworkBonusRaw);
  const safeAfterItemBonus = round2(afterItemBonusEarned);

  const courseworkMax = round2(
    cfg.courseworkMaxCap !== undefined ? cfg.courseworkMaxCap : safeRegularMax,
  );
  const courseworkRawEarned = round2(safeAfterItemBonus + safeFullCwBonusRaw);
  const courseworkEarned = round2(Math.min(courseworkMax, courseworkRawEarned));
  const fullCourseworkBonusApplied = round2(Math.max(0, courseworkEarned - safeAfterItemBonus));
  const courseworkBonusApplied = round2(safeTargetedBonusApplied + fullCourseworkBonusApplied);
  const isCourseworkCapped = courseworkRawEarned > courseworkMax;
  const isAnyBonusCapped = anyItemCapped || isCourseworkCapped;

  const finalMax = cfg.finalMax;
  const finalEarned = cfg.finalEarned;
  const totalMax = round2(finalMax + courseworkMax);
  const totalEarned = round2((finalEarned ?? 0) + courseworkEarned);
  const gradedMax = round2((finalEarned !== undefined ? finalMax : 0) + courseworkGradedMax);

  const hasAnyScore =
    finalEarned !== undefined || courseworkEnteredCount > 0 || safeBonusEarned > 0;
  const isComplete =
    totalMax > 0 &&
    (finalMax === 0 || finalEarned !== undefined) &&
    courseworkEnteredCount === cfg.courseworkItems.length;

  const overallPercent = totalMax > 0 ? round1(Math.min(100, (totalEarned / totalMax) * 100)) : 0;
  const gradedPercent = gradedMax > 0 ? round1(Math.min(100, (totalEarned / gradedMax) * 100)) : 0;
  const isPartialScore = !isComplete && hasAnyScore && gradedMax > 0;
  const displayMax = isPartialScore ? gradedMax : totalMax;
  const ungradedRemaining = round2(Math.max(0, totalMax - gradedMax));
  const effectivePercent = isComplete ? overallPercent : gradedMax > 0 ? gradedPercent : overallPercent;

  let letterGrade = '—';
  let gpaPoints: number | null = null;
  let status: SubjectGradeStatus = 'ungraded';

  if (hasAnyScore) {
    const resolved = resolveGpaForPercent(effectivePercent, collegeConfig.gpaScale);
    letterGrade = resolved.letter;
    gpaPoints = resolved.points;

    if (effectivePercent < collegeConfig.passingPercent) {
      status = 'at-risk';
    } else if (isComplete) {
      status = 'passed';
    } else {
      status = 'in-progress';
    }
  }

  return {
    subjectId: subject.id,
    creditHours,
    finalLabel: cfg.finalExamLabel,
    finalMax,
    finalEarned,
    regularCourseworkMax: safeRegularMax,
    regularCourseworkEarned: safeRegularEarned,
    courseworkMaxCap: cfg.courseworkMaxCap,
    bonusEarned: safeBonusEarned,
    bonusCount: bonusItems.length,
    targetedBonusRaw: safeTargetedBonusRaw,
    targetedBonusApplied: safeTargetedBonusApplied,
    fullCourseworkBonusRaw: safeFullCwBonusRaw,
    fullCourseworkBonusApplied,
    courseworkBonusApplied,
    courseworkRawEarned,
    isCourseworkCapped,
    isAnyBonusCapped,
    itemBonusStats,
    courseworkMax,
    courseworkEarned,
    courseworkGradedMax: round2(courseworkGradedMax),
    courseworkEnteredCount,
    courseworkTotalCount: cfg.courseworkItems.length,
    totalMax,
    totalEarned,
    gradedMax,
    isPartialScore,
    displayMax,
    ungradedRemaining,
    overallPercent,
    gradedPercent,
    effectivePercent,
    hasAnyScore,
    isComplete,
    letterGrade,
    gpaPoints,
    status,
  };
}

export interface AggregateGradeStats {
  subjectCount: number;
  gradedCount: number;
  completedCount: number;
  passedCount: number;
  inProgressCount: number;
  atRiskCount: number;
  ungradedCount: number;
  totalCredits: number;
  gradedCredits: number;
  completedCredits: number;
  gpa: number | null;
  averagePercent: number | null;
}

export function computeAggregateGradeStats(
  subjects: Subject[],
  collegeConfig: CollegeGradingConfig,
): AggregateGradeStats {
  let totalCredits = 0;
  let gradedCredits = 0;
  let completedCredits = 0;
  let weightedPoints = 0;
  let weightedPercent = 0;

  let gradedCount = 0;
  let completedCount = 0;
  let passedCount = 0;
  let inProgressCount = 0;
  let atRiskCount = 0;
  let ungradedCount = 0;

  for (const subject of subjects) {
    const stat = computeSubjectGradeStats(subject, collegeConfig);
    totalCredits += stat.creditHours;

    if (stat.status === 'passed') passedCount++;
    else if (stat.status === 'in-progress') inProgressCount++;
    else if (stat.status === 'at-risk') atRiskCount++;
    else ungradedCount++;

    if (stat.isComplete) {
      completedCount++;
      completedCredits += stat.creditHours;
    }

    if (stat.hasAnyScore && stat.gpaPoints !== null) {
      gradedCount++;
      gradedCredits += stat.creditHours;
      weightedPoints += stat.gpaPoints * stat.creditHours;
      weightedPercent += stat.effectivePercent * stat.creditHours;
    }
  }

  return {
    subjectCount: subjects.length,
    gradedCount,
    completedCount,
    passedCount,
    inProgressCount,
    atRiskCount,
    ungradedCount,
    totalCredits: round1(totalCredits),
    gradedCredits: round1(gradedCredits),
    completedCredits: round1(completedCredits),
    gpa: gradedCredits > 0 ? round2(weightedPoints / gradedCredits) : null,
    averagePercent: gradedCredits > 0 ? round1(weightedPercent / gradedCredits) : null,
  };
}
