import {
  ClassScoreRecord,
  CollegeGradingConfig,
  ExamAttemptRecord,
  SubjectGradeConfig,
} from '../types/exam';
import {
  normalizeCollegeConfig,
  normalizeSubjectGradeConfig,
} from './gradingEngine';
import { makeId } from './workspaceStore';

export function safeCloudId(raw: string, prefix: string): string {
  const cleaned = String(raw ?? '').replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 120);
  return cleaned.length > 0 ? cleaned : makeId(prefix);
}

export function compactObject<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as T;
}

export function isoNow(): string {
  return new Date().toISOString().slice(0, 24);
}

export function validIso(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length >= 10) return trimmed.slice(0, 40);
  }
  return fallback;
}

export const VALID_EXAM_KINDS = new Set(['chapter', 'final', 'custom', 'missed-review']);
export const VALID_QUESTION_CATEGORIES = new Set([
  'knowledge',
  'misunderstanding',
  'conceptual',
  'problem-solving',
]);

export function boundedStringList(values: unknown, maxItems: number, maxItemLen = 160): string[] {
  if (!Array.isArray(values)) return [];
  return values
    .slice(0, maxItems)
    .map((item) => String(item ?? '').slice(0, maxItemLen))
    .filter((item) => item.length > 0);
}

export function boundedOptionalInt(value: unknown, min: number, max: number): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const rounded = Math.round(value);
  return rounded >= min && rounded <= max ? rounded : undefined;
}

export function boundedOptionalChapter(
  value: unknown,
  min = 1,
  max = 50,
): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const rounded = Math.round(value * 10) / 10;
  return rounded >= min && rounded <= max ? rounded : undefined;
}

export function sanitizeCollegeConfig(
  cfg: Partial<CollegeGradingConfig> | undefined,
  fallbackNow: string = isoNow(),
): CollegeGradingConfig {
  const normalized = normalizeCollegeConfig(cfg, fallbackNow);
  return compactObject({
    finalExamLabel: normalized.finalExamLabel.slice(0, 80),
    finalExamMax: normalized.finalExamMax,
    defaultCreditHours: normalized.defaultCreditHours,
    passingPercent: normalized.passingPercent,
    courseworkItems: normalized.courseworkItems.slice(0, 20).map((item, idx) => ({
      id: safeCloudId(item.id || `cw-${idx + 1}`, 'cw'),
      label: item.label.slice(0, 80) || `Item ${idx + 1}`,
      maxScore: item.maxScore,
    })),
    gpaScale: normalized.gpaScale.slice(0, 20).map((band) => ({
      letter: band.letter.slice(0, 8) || 'F',
      minPercent: band.minPercent,
      points: band.points,
    })),
    updatedAt: validIso(normalized.updatedAt, fallbackNow),
  });
}

export function sanitizeSubjectGradeConfig(
  gradeConfig: Partial<SubjectGradeConfig> | undefined,
  fallbackCollege: CollegeGradingConfig,
  fallbackNow: string = isoNow(),
): SubjectGradeConfig {
  const normalized = normalizeSubjectGradeConfig(gradeConfig, fallbackCollege);
  const bonusItems = (normalized.bonusItems ?? []).slice(0, 20).map((item, idx) =>
    compactObject({
      id: safeCloudId(item.id || `bonus-${idx + 1}`, 'bonus'),
      label: item.label.slice(0, 80) || `Bonus ${idx + 1}`,
      score: item.score,
      targetItemId: item.targetItemId ? safeCloudId(item.targetItemId, 'cw').slice(0, 80) : undefined,
    }),
  );

  return compactObject({
    finalExamLabel: normalized.finalExamLabel.slice(0, 80) || 'Final Exam',
    finalMax: normalized.finalMax,
    finalEarned: normalized.finalEarned,
    courseworkMaxCap: normalized.courseworkMaxCap,
    courseworkItems: normalized.courseworkItems.slice(0, 30).map((item, idx) =>
      compactObject({
        id: safeCloudId(item.id || `cw-${idx + 1}`, 'cw'),
        label: item.label.slice(0, 80) || `Item ${idx + 1}`,
        maxScore: item.maxScore,
        earnedScore: item.earnedScore,
      }),
    ),
    ...(bonusItems.length > 0 ? { bonusItems } : {}),
    updatedAt: validIso(normalized.updatedAt, fallbackNow),
  });
}

export function buildCloudProfilePayload(
  uid: string,
  profile: {
    displayName: string;
    photoURL?: string;
    activeSemesterId?: string;
    collegeConfig?: CollegeGradingConfig;
    lastSyncedAt?: string;
  },
  updatedAt: string = isoNow(),
) {
  const safeUpdatedAt = validIso(updatedAt, isoNow());
  return compactObject({
    uid,
    displayName: (profile.displayName ?? '').trim().slice(0, 120) || 'Student',
    photoURL: profile.photoURL ? profile.photoURL.trim().slice(0, 500) || undefined : undefined,
    activeSemesterId: profile.activeSemesterId ? safeCloudId(profile.activeSemesterId, 'sem') : undefined,
    collegeConfig: profile.collegeConfig
      ? sanitizeCollegeConfig(profile.collegeConfig, safeUpdatedAt)
      : undefined,
    lastSyncedAt: profile.lastSyncedAt ? validIso(profile.lastSyncedAt, safeUpdatedAt) : undefined,
    updatedAt: safeUpdatedAt,
  });
}

export function buildCloudAttemptPayload(
  uid: string,
  attempt: ExamAttemptRecord,
  fallbackNow: string = isoNow(),
) {
  const id = safeCloudId(attempt.id, 'att');
  const safeQuestionIds = boundedStringList(attempt.questionIds, 300);
  const safeFlaggedIds = boundedStringList(attempt.flaggedIds, 300);
  const safeExamKind = VALID_EXAM_KINDS.has(attempt.examKind) ? attempt.examKind : 'custom';
  const safeMode = attempt.mode === 'exam' ? 'exam' : 'practice';
  const safeMindFilter =
    attempt.mindFilter === 'doctor' || attempt.mindFilter === 'non-doctor'
      ? attempt.mindFilter
      : 'all';

  return compactObject({
    id,
    ownerUid: uid,
    examId: String(attempt.examId || 'exam').trim().slice(0, 128) || 'exam',
    subjectId: attempt.subjectId ? safeCloudId(attempt.subjectId, 'subject') : undefined,
    subjectName: attempt.subjectName ? String(attempt.subjectName).slice(0, 160) : undefined,
    examTitle: String(attempt.examTitle || 'Exam').trim().slice(0, 200) || 'Exam',
    examKind: safeExamKind,
    chapter: boundedOptionalChapter(attempt.chapter, 1, 50),
    finalIndex: boundedOptionalInt(attempt.finalIndex, 1, 10),
    mode: safeMode,
    mindFilter: safeMindFilter,
    completedAt: validIso(attempt.completedAt, fallbackNow),
    durationSeconds: Math.max(0, Math.min(86400, Math.round(Number(attempt.durationSeconds) || 0))),
    questionIds: safeQuestionIds,
    answers:
      attempt.answers && typeof attempt.answers === 'object' && !Array.isArray(attempt.answers)
        ? attempt.answers
        : {},
    flaggedIds: safeFlaggedIds,
    summary:
      attempt.summary && typeof attempt.summary === 'object' && !Array.isArray(attempt.summary)
        ? attempt.summary
        : {},
  });
}

export function buildCloudClassScorePayload(
  uid: string,
  record: ClassScoreRecord,
  fallbackNow: string = isoNow(),
) {
  const id = safeCloudId(record.id, 'cls');
  const safeComponentScores: Record<string, number> = {};
  if (record.componentScores && typeof record.componentScores === 'object' && !Array.isArray(record.componentScores)) {
    for (const [rawKey, rawVal] of Object.entries(record.componentScores).slice(0, 30)) {
      const key = String(rawKey ?? '').trim().slice(0, 80);
      if (!key) continue;
      const num = Number(rawVal);
      if (!Number.isFinite(num)) continue;
      safeComponentScores[key] = Math.round(Math.max(0, Math.min(2000, num)) * 100) / 100;
    }
  }

  const rawBonus =
    typeof record.bonus === 'number' && Number.isFinite(record.bonus)
      ? Math.round(Math.max(0, Math.min(500, record.bonus)) * 100) / 100
      : undefined;

  const computedTotal =
    Object.values(safeComponentScores).reduce((sum, val) => sum + val, 0) + (rawBonus ?? 0);
  const rawTotal =
    typeof record.totalScore === 'number' && Number.isFinite(record.totalScore)
      ? record.totalScore
      : computedTotal;
  const safeTotal = Math.round(Math.max(0, Math.min(5000, rawTotal)) * 100) / 100;

  return compactObject({
    id,
    ownerUid: uid,
    studentName: String(record.studentName || 'Student').trim().slice(0, 120) || 'Student',
    studentCode: record.studentCode ? String(record.studentCode).trim().slice(0, 40) || undefined : undefined,
    subjectId: record.subjectId ? safeCloudId(record.subjectId, 'subject') : undefined,
    subjectName: String(record.subjectName || 'Subject').trim().slice(0, 160) || 'Subject',
    componentScores: safeComponentScores,
    bonus: rawBonus,
    totalScore: safeTotal,
    updatedAt: validIso(record.updatedAt, fallbackNow),
  });
}

export function selectNewHistoryForUpload(
  history: ExamAttemptRecord[],
  knownIds: ReadonlySet<string>,
): ExamAttemptRecord[] {
  const seen = new Set<string>();
  const out: ExamAttemptRecord[] = [];
  for (const h of history.slice(0, 100)) {
    const id = safeCloudId(h.id, 'att');
    if (knownIds.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(h);
  }
  return out;
}
