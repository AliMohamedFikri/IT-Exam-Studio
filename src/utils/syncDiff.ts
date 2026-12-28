import {
  ExamAttemptRecord,
  ExamDefinition,
  Question,
  SyncCollectionKey,
  SyncDiffItem,
  SyncDiffReport,
  SyncResolutionChoice,
  WorkspaceState,
} from '../types/exam';
import { normalizeCollegeConfig } from './gradingEngine';

function stableFingerprint(obj: unknown): string {
  if (obj === null || typeof obj !== 'object') return JSON.stringify(obj);
  if (Array.isArray(obj)) return `[${obj.map(stableFingerprint).join(',')}]`;
  const entries = Object.entries(obj as Record<string, unknown>)
    .filter(([k, v]) => k !== 'updatedAt' && v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableFingerprint(v)}`).join(',')}}`;
}

function diffCollection<T extends { id: string; updatedAt?: string }>(
  collection: SyncCollectionKey,
  localItems: T[],
  cloudItems: T[],
  describe: (item: T) => { label: string; detail: string; meta: string },
  report: SyncDiffReport,
) {
  const localMap = new Map(localItems.map((i) => [i.id, i]));
  const cloudMap = new Map(cloudItems.map((i) => [i.id, i]));
  const allIds = new Set([...localMap.keys(), ...cloudMap.keys()]);

  for (const id of allIds) {
    const local = localMap.get(id);
    const cloud = cloudMap.get(id);
    const key = `${collection}:${id}`;

    if (local && !cloud) {
      const d = describe(local);
      report.localOnly.push({
        key,
        collection,
        id,
        label: d.label,
        detail: d.detail,
        status: 'local-only',
        localUpdatedAt: local.updatedAt,
        localMeta: d.meta,
      });
    } else if (!local && cloud) {
      const d = describe(cloud);
      report.cloudOnly.push({
        key,
        collection,
        id,
        label: d.label,
        detail: d.detail,
        status: 'cloud-only',
        cloudUpdatedAt: cloud.updatedAt,
        cloudMeta: d.meta,
      });
    } else if (local && cloud) {
      if (stableFingerprint(local) === stableFingerprint(cloud)) {
        report.inSyncCount++;
      } else {
        const ld = describe(local);
        const cd = describe(cloud);
        report.conflicts.push({
          key,
          collection,
          id,
          label: ld.label,
          detail: ld.detail,
          status: 'conflict',
          localUpdatedAt: local.updatedAt,
          cloudUpdatedAt: cloud.updatedAt,
          localMeta: ld.meta,
          cloudMeta: cd.meta,
        });
      }
    }
  }
}

export function getAllLocalExamsForSync(ws: WorkspaceState): ExamDefinition[] {
  return [...ws.customExams];
}

export function getAllLocalQuestionsForSync(ws: WorkspaceState): Question[] {
  return [...ws.customQuestions];
}

export function computeSyncDiff(
  localWs: WorkspaceState,
  localHistory: ExamAttemptRecord[],
  cloudWs: WorkspaceState,
  cloudHistory: ExamAttemptRecord[],
): SyncDiffReport {
  const report: SyncDiffReport = {
    localOnly: [],
    cloudOnly: [],
    conflicts: [],
    inSyncCount: 0,
  };

  const localCollege = normalizeCollegeConfig(localWs.collegeConfig);
  const cloudCollege = normalizeCollegeConfig(cloudWs.collegeConfig);
  if (stableFingerprint(localCollege) === stableFingerprint(cloudCollege)) {
    report.inSyncCount++;
  } else {
    const localCwSum = localCollege.courseworkItems.reduce((a, b) => a + b.maxScore, 0);
    const cloudCwSum = cloudCollege.courseworkItems.reduce((a, b) => a + b.maxScore, 0);
    report.conflicts.push({
      key: 'settings:collegeConfig',
      collection: 'settings',
      id: 'collegeConfig',
      label: 'College Grading Settings',
      detail: 'Final Exam, Coursework breakdown, & 4.0 GPA scale',
      status: 'conflict',
      localUpdatedAt: localCollege.updatedAt,
      cloudUpdatedAt: cloudCollege.updatedAt,
      localMeta: `${localCollege.finalExamMax}F + ${localCwSum}CW (${localCollege.courseworkItems.length} items)`,
      cloudMeta: `${cloudCollege.finalExamMax}F + ${cloudCwSum}CW (${cloudCollege.courseworkItems.length} items)`,
    });
  }

  diffCollection(
    'grades',
    localWs.grades,
    cloudWs.grades,
    (g) => ({ label: g.name, detail: 'Grade', meta: `Order ${g.order + 1}` }),
    report,
  );
  diffCollection(
    'semesters',
    localWs.semesters,
    cloudWs.semesters,
    (s) => ({ label: s.name, detail: 'Semester', meta: `Grade: ${s.gradeId}` }),
    report,
  );
  diffCollection(
    'subjects',
    localWs.subjects,
    cloudWs.subjects,
    (s) => ({
      label: s.name,
      detail: s.code ? `Subject · ${s.code}` : 'Subject',
      meta: `${s.creditHours ?? 3} Cr · ${s.gradeConfig?.courseworkItems?.length ?? 0} CW items`,
    }),
    report,
  );
  diffCollection(
    'exams',
    getAllLocalExamsForSync(localWs),
    getAllLocalExamsForSync(cloudWs),
    (e) => ({
      label: e.title,
      detail: 'Exam',
      meta: `${e.questionIds.length} Q · ${e.recommendedMinutes} min`,
    }),
    report,
  );
  diffCollection(
    'questions',
    getAllLocalQuestionsForSync(localWs),
    getAllLocalQuestionsForSync(cloudWs),
    (q) => ({
      label: q.stem.slice(0, 72),
      detail: `${q.format.toUpperCase()} · ${q.topic}`,
      meta: `${q.mindStyle === 'doctor' ? 'Doctor' : 'Non-Doctor'} · ${q.category}`,
    }),
    report,
  );
  diffCollection(
    'history',
    localHistory.map((h) => ({ ...h, updatedAt: h.completedAt })),
    cloudHistory.map((h) => ({ ...h, updatedAt: h.completedAt })),
    (h) => ({
      label: h.examTitle,
      detail: `Attempt · ${h.subjectName ?? 'IT Exam Studio'}`,
      meta: `${h.summary.scorePercent}% (${h.summary.correctCount}/${h.summary.totalQuestions})`,
    }),
    report,
  );

  return report;
}

function resolveItems<T extends { id: string }>(
  collection: SyncCollectionKey,
  localItems: T[],
  cloudItems: T[],
  choices: Record<string, SyncResolutionChoice>,
  defaultChoice: SyncResolutionChoice,
): T[] {
  const localMap = new Map(localItems.map((i) => [i.id, i]));
  const cloudMap = new Map(cloudItems.map((i) => [i.id, i]));
  const allIds = new Set([...localMap.keys(), ...cloudMap.keys()]);
  const out: T[] = [];

  for (const id of allIds) {
    const local = localMap.get(id);
    const cloud = cloudMap.get(id);
    const key = `${collection}:${id}`;
    const choice = choices[key] ?? defaultChoice;

    if (local && cloud) {
      out.push(choice === 'cloud' ? cloud : local);
    } else if (local && !cloud) {
      if (choices[key] !== 'cloud') out.push(local);
    } else if (!local && cloud) {
      if (choices[key] !== 'local') out.push(cloud);
    }
  }
  return out;
}

export function applySyncResolution(
  localWs: WorkspaceState,
  localHistory: ExamAttemptRecord[],
  cloudWs: WorkspaceState,
  cloudHistory: ExamAttemptRecord[],
  choices: Record<string, SyncResolutionChoice>,
  defaultConflictChoice: SyncResolutionChoice = 'local',
): { workspace: WorkspaceState; history: ExamAttemptRecord[] } {
  const settingsChoice = choices['settings:collegeConfig'] ?? defaultConflictChoice;
  const collegeConfig =
    settingsChoice === 'cloud'
      ? normalizeCollegeConfig(cloudWs.collegeConfig)
      : normalizeCollegeConfig(localWs.collegeConfig);

  const grades = resolveItems('grades', localWs.grades, cloudWs.grades, choices, defaultConflictChoice)
    .sort((a, b) => a.order - b.order);
  const semesters = resolveItems('semesters', localWs.semesters, cloudWs.semesters, choices, defaultConflictChoice)
    .sort((a, b) => a.order - b.order);
  const subjects = resolveItems('subjects', localWs.subjects, cloudWs.subjects, choices, defaultConflictChoice)
    .sort((a, b) => a.order - b.order);
  const customExams = resolveItems(
    'exams',
    getAllLocalExamsForSync(localWs),
    getAllLocalExamsForSync(cloudWs),
    choices,
    defaultConflictChoice,
  );
  const customQuestions = resolveItems(
    'questions',
    getAllLocalQuestionsForSync(localWs),
    getAllLocalQuestionsForSync(cloudWs),
    choices,
    defaultConflictChoice,
  );

  const mergedHistory = resolveItems(
    'history',
    localHistory,
    cloudHistory,
    choices,
    defaultConflictChoice,
  )
    .sort((a, b) => (a.completedAt < b.completedAt ? 1 : -1))
    .slice(0, 100);

  const preferredActive =
    settingsChoice === 'cloud' ? cloudWs.activeSemesterId : localWs.activeSemesterId;
  const activeSemesterId =
    preferredActive && semesters.some((s) => s.id === preferredActive)
      ? preferredActive
      : semesters[0]?.id;

  return {
    workspace: {
      schemaVersion: 2,
      activeSemesterId,
      collegeConfig,
      grades,
      semesters,
      subjects,
      customQuestions,
      customExams,
    },
    history: mergedHistory,
  };
}

export function hasSyncChanges(report: SyncDiffReport): boolean {
  return (
    report.localOnly.length > 0 ||
    report.cloudOnly.length > 0 ||
    report.conflicts.length > 0
  );
}
