import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ExamAttemptRecord,
  ExamDefinition,
  GlobalPoolExamSummary,
  GlobalPoolItem,
  Grade,
  LeaderboardEntry,
  Question,
  Semester,
  Subject,
  UserProfile,
  WorkspaceState,
} from '../types/exam';
import {
  VALID_EXAM_KINDS,
  VALID_QUESTION_CATEGORIES,
  boundedOptionalInt,
  boundedStringList,
  buildCloudAttemptPayload,
  buildCloudProfilePayload,
  compactObject as compact,
  isoNow,
  safeCloudId as safeId,
  selectNewHistoryForUpload,
  validIso,
} from '../utils/cloudPayload';
import { isBuiltInExamId, isBuiltInQuestionId, makeId } from '../utils/workspaceStore';
import { OperationType, handleFirestoreError, requireDb } from './firebase';

export { buildCloudAttemptPayload, buildCloudProfilePayload, selectNewHistoryForUpload };

function stableSlugHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const slug = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
  return `${slug || 'item'}-${(h >>> 0).toString(36)}`;
}

type BatchOp =
  | { kind: 'set'; path: string; ref: ReturnType<typeof doc>; data: Record<string, unknown> }
  | { kind: 'delete'; path: string; ref: ReturnType<typeof doc> };

async function commitInChunks(ops: BatchOp[]) {
  const CHUNK_SIZE = 350;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(requireDb());
    for (const op of chunk) {
      if (op.kind === 'set') batch.set(op.ref, op.data);
      else batch.delete(op.ref);
    }
    await batch.commit();
  }
}

async function commitGroup(
  ops: BatchOp[],
  operationType: OperationType,
  groupPath: string,
): Promise<void> {
  if (ops.length === 0) return;
  try {
    await commitInChunks(ops);
  } catch (error) {
    const targetPath = ops.length === 1 ? ops[0].path : groupPath;
    handleFirestoreError(error, operationType, targetPath);
  }
}

// ---------- Profile ----------

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(requireDb(), 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid),
      displayName: String(d.displayName ?? 'Student'),
      photoURL: typeof d.photoURL === 'string' ? d.photoURL : undefined,
      shareScoresOnLeaderboard: Boolean(d.shareScoresOnLeaderboard),
      lastSyncedAt: typeof d.lastSyncedAt === 'string' ? d.lastSyncedAt : undefined,
      updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : isoNow(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(
  uid: string,
  profile: {
    displayName: string;
    photoURL?: string;
    shareScoresOnLeaderboard: boolean;
    deletedBuiltInExamIds?: string[];
    deletedBuiltInQuestionIds?: string[];
    lastSyncedAt?: string;
  },
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const updatedAt = isoNow();
  const payload = buildCloudProfilePayload(uid, profile, updatedAt);
  try {
    await setDoc(doc(requireDb(), 'users', uid), payload);
    return {
      uid,
      displayName: payload.displayName,
      photoURL: payload.photoURL,
      shareScoresOnLeaderboard: payload.shareScoresOnLeaderboard,
      lastSyncedAt: payload.lastSyncedAt,
      updatedAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------- Private Workspace Pull / Push ----------

export interface CloudWorkspaceSnapshot {
  exists: boolean;
  profile: UserProfile | null;
  workspace: WorkspaceState;
  history: ExamAttemptRecord[];
}

async function guardedFirestoreOp<T>(
  operationType: OperationType,
  path: string,
  fn: () => Promise<T>,
): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    handleFirestoreError(error, operationType, path);
  }
}

export async function pullCloudWorkspace(uid: string): Promise<CloudWorkspaceSnapshot> {
  const basePath = `users/${uid}`;
  const database = requireDb();
  const [profileSnap, gradesSnap, semSnap, subSnap, examSnap, qSnap, histSnap] = await Promise.all([
    guardedFirestoreOp(OperationType.GET, basePath, () => getDoc(doc(database, 'users', uid))),
    guardedFirestoreOp(OperationType.LIST, `${basePath}/grades`, () =>
      getDocs(query(collection(database, 'users', uid, 'grades'), limit(50))),
    ),
    guardedFirestoreOp(OperationType.LIST, `${basePath}/semesters`, () =>
      getDocs(query(collection(database, 'users', uid, 'semesters'), limit(100))),
    ),
    guardedFirestoreOp(OperationType.LIST, `${basePath}/subjects`, () =>
      getDocs(query(collection(database, 'users', uid, 'subjects'), limit(200))),
    ),
    guardedFirestoreOp(OperationType.LIST, `${basePath}/exams`, () =>
      getDocs(query(collection(database, 'users', uid, 'exams'), limit(300))),
    ),
    guardedFirestoreOp(OperationType.LIST, `${basePath}/questions`, () =>
      getDocs(query(collection(database, 'users', uid, 'questions'), limit(1500))),
    ),
    guardedFirestoreOp(OperationType.LIST, `${basePath}/history`, () =>
      getDocs(query(collection(database, 'users', uid, 'history'), limit(100))),
    ),
  ]);

  const pData = profileSnap.exists() ? profileSnap.data() : null;
    const profile: UserProfile | null = pData
      ? {
          uid: String(pData.uid),
          displayName: String(pData.displayName ?? 'Student'),
          photoURL: typeof pData.photoURL === 'string' ? pData.photoURL : undefined,
          shareScoresOnLeaderboard: Boolean(pData.shareScoresOnLeaderboard),
          lastSyncedAt: typeof pData.lastSyncedAt === 'string' ? pData.lastSyncedAt : undefined,
          updatedAt: typeof pData.updatedAt === 'string' ? pData.updatedAt : isoNow(),
        }
      : null;

    const grades: Grade[] = gradesSnap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: String(x.id),
          name: String(x.name),
          order: Number(x.order ?? 0),
          updatedAt: typeof x.updatedAt === 'string' ? x.updatedAt : undefined,
        };
      })
      .sort((a, b) => a.order - b.order);

    const semesters: Semester[] = semSnap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: String(x.id),
          gradeId: String(x.gradeId),
          name: String(x.name),
          order: Number(x.order ?? 0),
          updatedAt: typeof x.updatedAt === 'string' ? x.updatedAt : undefined,
        };
      })
      .sort((a, b) => a.order - b.order);

    const subjects: Subject[] = subSnap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: String(x.id),
          semesterId: String(x.semesterId),
          name: String(x.name),
          code: typeof x.code === 'string' ? x.code : '',
          description: typeof x.description === 'string' ? x.description : '',
          order: Number(x.order ?? 0),
          isBuiltInDip: Boolean(x.isBuiltInDip),
          createdAt: typeof x.createdAt === 'string' ? x.createdAt : isoNow(),
          updatedAt: typeof x.updatedAt === 'string' ? x.updatedAt : undefined,
        };
      })
      .sort((a, b) => a.order - b.order);

    const customExams: ExamDefinition[] = [];
    const examOverrides: Record<string, ExamDefinition> = {};
    for (const d of examSnap.docs) {
      const x = d.data();
      const ex: ExamDefinition = compact({
        id: String(x.id),
        subjectId: String(x.subjectId),
        kind: x.kind as ExamDefinition['kind'],
        title: String(x.title),
        subtitle: typeof x.subtitle === 'string' ? x.subtitle : '',
        recommendedMinutes: Number(x.recommendedMinutes ?? 30),
        questionIds: Array.isArray(x.questionIds) ? x.questionIds.map(String) : [],
        chapter: typeof x.chapter === 'number' ? (x.chapter as ExamDefinition['chapter']) : undefined,
        finalIndex: typeof x.finalIndex === 'number' ? (x.finalIndex as ExamDefinition['finalIndex']) : undefined,
        isBuiltIn: Boolean(x.isBuiltIn),
        updatedAt: typeof x.updatedAt === 'string' ? x.updatedAt : undefined,
      });
      if (isBuiltInExamId(ex.id) || ex.isBuiltIn) examOverrides[ex.id] = ex;
      else customExams.push(ex);
    }

    const customQuestions: Question[] = [];
    const questionOverrides: Record<string, Question> = {};
    for (const d of qSnap.docs) {
      const x = d.data();
      const q: Question = compact({
        id: String(x.id),
        subjectId: typeof x.subjectId === 'string' ? x.subjectId : undefined,
        chapter: typeof x.chapter === 'number' ? (x.chapter as Question['chapter']) : undefined,
        topic: String(x.topic ?? 'General'),
        format: (x.format === 'tf' ? 'tf' : 'mcq') as Question['format'],
        category: (x.category ?? 'knowledge') as Question['category'],
        mindStyle: (x.mindStyle === 'non-doctor' ? 'non-doctor' : 'doctor') as Question['mindStyle'],
        stem: String(x.stem ?? ''),
        options: Array.isArray(x.options) ? x.options.map(String) : ['True', 'False'],
        correctIndex: Number(x.correctIndex ?? 0),
        explanation: String(x.explanation ?? ''),
        examTip: typeof x.examTip === 'string' ? x.examTip : undefined,
        updatedAt: typeof x.updatedAt === 'string' ? x.updatedAt : undefined,
      });
      if (isBuiltInQuestionId(q.id) || x.isOverride) questionOverrides[q.id] = q;
      else customQuestions.push(q);
    }

    const history: ExamAttemptRecord[] = histSnap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: String(x.id),
          examId: String(x.examId),
          subjectId: typeof x.subjectId === 'string' ? x.subjectId : undefined,
          subjectName: typeof x.subjectName === 'string' ? x.subjectName : undefined,
          examTitle: String(x.examTitle),
          examKind: (x.examKind ?? 'custom') as ExamAttemptRecord['examKind'],
          chapter: typeof x.chapter === 'number' ? (x.chapter as ExamAttemptRecord['chapter']) : undefined,
          finalIndex: typeof x.finalIndex === 'number' ? (x.finalIndex as ExamAttemptRecord['finalIndex']) : undefined,
          mode: (x.mode === 'exam' ? 'exam' : 'practice') as ExamAttemptRecord['mode'],
          mindFilter: (x.mindFilter ?? 'all') as ExamAttemptRecord['mindFilter'],
          completedAt: String(x.completedAt),
          durationSeconds: Number(x.durationSeconds ?? 0),
          questionIds: Array.isArray(x.questionIds) ? x.questionIds.map(String) : [],
          answers: x.answers && typeof x.answers === 'object' ? (x.answers as Record<string, number>) : {},
          flaggedIds: Array.isArray(x.flaggedIds) ? x.flaggedIds.map(String) : [],
          summary: x.summary as ExamAttemptRecord['summary'],
        };
      })
      .sort((a, b) => (a.completedAt < b.completedAt ? 1 : -1));

    const hasCloudData =
      profileSnap.exists() ||
      grades.length > 0 ||
      subjects.length > 0 ||
      customExams.length > 0 ||
      history.length > 0;

  return {
    exists: hasCloudData,
    profile,
    workspace: {
      schemaVersion: 2,
      grades,
      semesters,
      subjects,
      customQuestions,
      questionOverrides,
      deletedBuiltInQuestionIds: Array.isArray(pData?.deletedBuiltInQuestionIds)
        ? pData.deletedBuiltInQuestionIds.map(String)
        : [],
      customExams,
      examOverrides,
      deletedBuiltInExamIds: Array.isArray(pData?.deletedBuiltInExamIds)
        ? pData.deletedBuiltInExamIds.map(String)
        : [],
    },
    history,
  };
}

export async function pushCloudWorkspace(
  uid: string,
  profile: { displayName: string; photoURL?: string; shareScoresOnLeaderboard: boolean },
  workspace: WorkspaceState,
  history: ExamAttemptRecord[],
  existingCloudSnapshot?: CloudWorkspaceSnapshot | null,
  knownHistoryIds?: ReadonlySet<string>,
): Promise<string> {
  const now = isoNow();
  const basePath = `users/${uid}`;
  const database = requireDb();

  const profileOps: BatchOp[] = [
    {
      kind: 'set',
      path: basePath,
      ref: doc(database, 'users', uid),
      data: buildCloudProfilePayload(
        uid,
        {
          ...profile,
          deletedBuiltInExamIds: workspace.deletedBuiltInExamIds,
          deletedBuiltInQuestionIds: workspace.deletedBuiltInQuestionIds,
          lastSyncedAt: now,
        },
        now,
      ),
    },
  ];

  const gradeOps: BatchOp[] = [];
  const keepGrades = new Set<string>();
  for (const g of workspace.grades) {
    const id = safeId(g.id, 'grade');
    keepGrades.add(id);
    gradeOps.push({
      kind: 'set',
      path: `${basePath}/grades/${id}`,
      ref: doc(database, 'users', uid, 'grades', id),
      data: compact({
        id,
        ownerUid: uid,
        name: (g.name || 'Grade').trim().slice(0, 120) || 'Grade',
        order: Math.max(0, Math.min(500, Math.round(g.order || 0))),
        updatedAt: validIso(g.updatedAt, now),
      }),
    });
  }

  const semOps: BatchOp[] = [];
  const keepSems = new Set<string>();
  for (const s of workspace.semesters) {
    const id = safeId(s.id, 'sem');
    keepSems.add(id);
    semOps.push({
      kind: 'set',
      path: `${basePath}/semesters/${id}`,
      ref: doc(database, 'users', uid, 'semesters', id),
      data: compact({
        id,
        ownerUid: uid,
        gradeId: safeId(s.gradeId, 'grade'),
        name: (s.name || 'Semester').trim().slice(0, 120) || 'Semester',
        order: Math.max(0, Math.min(500, Math.round(s.order || 0))),
        updatedAt: validIso(s.updatedAt, now),
      }),
    });
  }

  const subjectOps: BatchOp[] = [];
  const keepSubs = new Set<string>();
  for (const s of workspace.subjects) {
    const id = safeId(s.id, 'subject');
    keepSubs.add(id);
    subjectOps.push({
      kind: 'set',
      path: `${basePath}/subjects/${id}`,
      ref: doc(database, 'users', uid, 'subjects', id),
      data: compact({
        id,
        ownerUid: uid,
        semesterId: safeId(s.semesterId, 'sem'),
        name: (s.name || 'Subject').trim().slice(0, 160) || 'Subject',
        code: s.code ? String(s.code).slice(0, 40) : '',
        description: s.description ? String(s.description).slice(0, 1000) : '',
        order: Math.max(0, Math.min(500, Math.round(s.order || 0))),
        isBuiltInDip: Boolean(s.isBuiltInDip),
        createdAt: validIso(s.createdAt, now),
        updatedAt: validIso(s.updatedAt, now),
      }),
    });
  }

  const examOps: BatchOp[] = [];
  const keepExams = new Set<string>();
  for (const ex of [...workspace.customExams, ...Object.values(workspace.examOverrides ?? {})]) {
    const id = safeId(ex.id, 'exam');
    keepExams.add(id);
    examOps.push({
      kind: 'set',
      path: `${basePath}/exams/${id}`,
      ref: doc(database, 'users', uid, 'exams', id),
      data: compact({
        id,
        ownerUid: uid,
        subjectId: safeId(ex.subjectId ?? 'subject-dip', 'subject'),
        kind: VALID_EXAM_KINDS.has(ex.kind) ? ex.kind : 'custom',
        title: (ex.title || 'Exam').trim().slice(0, 200) || 'Exam',
        subtitle: String(ex.subtitle ?? '').slice(0, 400),
        recommendedMinutes: Math.max(1, Math.min(600, Math.round(ex.recommendedMinutes || 30))),
        questionIds: boundedStringList(ex.questionIds, 300),
        chapter: boundedOptionalInt(ex.chapter, 1, 50),
        finalIndex: boundedOptionalInt(ex.finalIndex, 1, 10),
        isBuiltIn: Boolean(ex.isBuiltIn),
        updatedAt: validIso(ex.updatedAt, now),
      }),
    });
  }

  const questionOps: BatchOp[] = [];
  const keepQuestions = new Set<string>();
  for (const q of [...workspace.customQuestions, ...Object.values(workspace.questionOverrides ?? {})]) {
    const id = safeId(q.id, 'q');
    keepQuestions.add(id);
    const safeOptions =
      Array.isArray(q.options) && q.options.length >= 2
        ? q.options.slice(0, 4).map((o) => String(o ?? ''))
        : ['True', 'False'];
    questionOps.push({
      kind: 'set',
      path: `${basePath}/questions/${id}`,
      ref: doc(database, 'users', uid, 'questions', id),
      data: compact({
        id,
        ownerUid: uid,
        subjectId: q.subjectId ? safeId(q.subjectId, 'subject') : undefined,
        chapter: boundedOptionalInt(q.chapter, 1, 50),
        topic: (q.topic || 'General').trim().slice(0, 160) || 'General',
        format: q.format === 'tf' ? 'tf' : 'mcq',
        category: VALID_QUESTION_CATEGORIES.has(q.category) ? q.category : 'knowledge',
        mindStyle: q.mindStyle === 'non-doctor' ? 'non-doctor' : 'doctor',
        stem: (q.stem || 'Question').trim().slice(0, 2000) || 'Question',
        options: safeOptions,
        correctIndex: Math.max(0, Math.min(3, Math.round(q.correctIndex || 0))),
        explanation: String(q.explanation || '').slice(0, 2500),
        examTip: q.examTip ? String(q.examTip).slice(0, 500) : undefined,
        isOverride: isBuiltInQuestionId(q.id) ? true : undefined,
        updatedAt: validIso(q.updatedAt, now),
      }),
    });
  }

  const existingHistIds = new Set<string>([
    ...(existingCloudSnapshot?.history.map((h) => safeId(h.id, 'att')) ?? []),
    ...(knownHistoryIds ?? []),
  ]);
  let candidateHistory = selectNewHistoryForUpload(history, existingHistIds);

  // History records are immutable (`allow update: if false`). If we don't have a cloud
  // snapshot yet and there are candidate attempts to upload, check existing cloud IDs once
  // so auto-sync never attempts to overwrite an already-persisted attempt document.
  if (candidateHistory.length > 0 && !existingCloudSnapshot) {
    const cloudHistSnap = await guardedFirestoreOp(OperationType.LIST, `${basePath}/history`, () =>
      getDocs(query(collection(database, 'users', uid, 'history'), limit(150))),
    );
    for (const d of cloudHistSnap.docs) {
      existingHistIds.add(safeId(String(d.data().id ?? d.id), 'att'));
    }
    candidateHistory = selectNewHistoryForUpload(history, existingHistIds);
  }

  const historyOps: BatchOp[] = candidateHistory.map((h) => {
    const payload = buildCloudAttemptPayload(uid, h, now);
    return {
      kind: 'set',
      path: `${basePath}/history/${payload.id}`,
      ref: doc(database, 'users', uid, 'history', payload.id),
      data: payload,
    };
  });

  // Delete removed cloud records when snapshot is provided (clean push mirror)
  const deleteOps: BatchOp[] = [];
  if (existingCloudSnapshot) {
    for (const g of existingCloudSnapshot.workspace.grades) {
      const id = safeId(g.id, 'grade');
      if (!keepGrades.has(id)) {
        deleteOps.push({ kind: 'delete', path: `${basePath}/grades/${id}`, ref: doc(database, 'users', uid, 'grades', id) });
      }
    }
    for (const s of existingCloudSnapshot.workspace.semesters) {
      const id = safeId(s.id, 'sem');
      if (!keepSems.has(id)) {
        deleteOps.push({ kind: 'delete', path: `${basePath}/semesters/${id}`, ref: doc(database, 'users', uid, 'semesters', id) });
      }
    }
    for (const s of existingCloudSnapshot.workspace.subjects) {
      const id = safeId(s.id, 'subject');
      if (!keepSubs.has(id)) {
        deleteOps.push({ kind: 'delete', path: `${basePath}/subjects/${id}`, ref: doc(database, 'users', uid, 'subjects', id) });
      }
    }
    for (const ex of [
      ...existingCloudSnapshot.workspace.customExams,
      ...Object.values(existingCloudSnapshot.workspace.examOverrides ?? {}),
    ]) {
      const id = safeId(ex.id, 'exam');
      if (!keepExams.has(id)) {
        deleteOps.push({ kind: 'delete', path: `${basePath}/exams/${id}`, ref: doc(database, 'users', uid, 'exams', id) });
      }
    }
    for (const q of [
      ...existingCloudSnapshot.workspace.customQuestions,
      ...Object.values(existingCloudSnapshot.workspace.questionOverrides ?? {}),
    ]) {
      const id = safeId(q.id, 'q');
      if (!keepQuestions.has(id)) {
        deleteOps.push({ kind: 'delete', path: `${basePath}/questions/${id}`, ref: doc(database, 'users', uid, 'questions', id) });
      }
    }
  }

  await commitGroup(profileOps, OperationType.WRITE, basePath);
  await commitGroup(gradeOps, OperationType.WRITE, `${basePath}/grades`);
  await commitGroup(semOps, OperationType.WRITE, `${basePath}/semesters`);
  await commitGroup(subjectOps, OperationType.WRITE, `${basePath}/subjects`);
  await commitGroup(examOps, OperationType.WRITE, `${basePath}/exams`);
  await commitGroup(questionOps, OperationType.WRITE, `${basePath}/questions`);
  await commitGroup(historyOps, OperationType.CREATE, `${basePath}/history`);
  await commitGroup(deleteOps, OperationType.DELETE, basePath);

  return now;
}

export async function recordAttemptInCloud(uid: string, attempt: ExamAttemptRecord): Promise<void> {
  const payload = buildCloudAttemptPayload(uid, attempt, isoNow());
  const path = `users/${uid}/history/${payload.id}`;
  try {
    await setDoc(doc(requireDb(), 'users', uid, 'history', payload.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ---------- Public Opt-Out Leaderboard (Zero PII) ----------

export async function fetchLeaderboardEntries(): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(collection(requireDb(), 'leaderboard'), where('attemptsCount', '>=', 1), limit(150));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: String(x.id),
          ownerUid: String(x.ownerUid),
          displayName: String(x.displayName ?? 'Student'),
          photoURL: typeof x.photoURL === 'string' ? x.photoURL : undefined,
          subjectName: String(x.subjectName ?? ''),
          examTitle: String(x.examTitle ?? ''),
          bestScorePercent: Number(x.bestScorePercent ?? 0),
          latestScorePercent: Number(x.latestScorePercent ?? 0),
          correctCount: typeof x.correctCount === 'number' ? x.correctCount : undefined,
          totalCount: typeof x.totalCount === 'number' ? x.totalCount : undefined,
          attemptsCount: Number(x.attemptsCount ?? 1),
          updatedAt: String(x.updatedAt ?? isoNow()),
        };
      })
      .sort((a, b) => b.bestScorePercent - a.bestScorePercent || b.attemptsCount - a.attemptsCount);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function publishUserLeaderboardSummaries(
  uid: string,
  displayName: string,
  photoURL: string | undefined,
  history: ExamAttemptRecord[],
): Promise<void> {
  if (history.length === 0) return;
  const path = 'leaderboard';
  try {
    const grouped = new Map<
      string,
      {
        subjectName: string;
        examTitle: string;
        bestScorePercent: number;
        latestScorePercent: number;
        latestAt: string;
        correctCount: number;
        totalCount: number;
        attemptsCount: number;
      }
    >();

    for (const att of history) {
      const subjectName = (att.subjectName || 'Digital Image Processing').trim().slice(0, 160) || 'Subject';
      const examTitle = (att.examTitle || 'Exam').trim().slice(0, 200) || 'Exam';
      const key = `${subjectName.toLowerCase()}::${examTitle.toLowerCase()}`;
      const existing = grouped.get(key);
      if (!existing) {
        grouped.set(key, {
          subjectName,
          examTitle,
          bestScorePercent: att.summary.scorePercent,
          latestScorePercent: att.summary.scorePercent,
          latestAt: att.completedAt,
          correctCount: att.summary.correctCount,
          totalCount: att.summary.totalQuestions,
          attemptsCount: 1,
        });
      } else {
        existing.attemptsCount++;
        if (att.summary.scorePercent > existing.bestScorePercent) {
          existing.bestScorePercent = att.summary.scorePercent;
        }
        if (att.completedAt > existing.latestAt) {
          existing.latestAt = att.completedAt;
          existing.latestScorePercent = att.summary.scorePercent;
          existing.correctCount = att.summary.correctCount;
          existing.totalCount = att.summary.totalQuestions;
        }
      }
    }

    const now = isoNow();
    const ops: BatchOp[] = Array.from(grouped.entries()).map(([key, g]) => {
      const id = safeId(`lb-${uid.slice(0, 24)}-${stableSlugHash(key)}`, 'lb');
      return {
        kind: 'set' as const,
        path: `leaderboard/${id}`,
        ref: doc(requireDb(), 'leaderboard', id),
        data: compact({
          id,
          ownerUid: uid,
          displayName: (displayName || 'Student').trim().slice(0, 120) || 'Student',
          photoURL: photoURL ? photoURL.trim().slice(0, 500) || undefined : undefined,
          subjectName: g.subjectName,
          examTitle: g.examTitle,
          bestScorePercent: Math.max(0, Math.min(100, Number(g.bestScorePercent) || 0)),
          latestScorePercent: Math.max(0, Math.min(100, Number(g.latestScorePercent) || 0)),
          correctCount: Math.max(0, Math.min(1000, Math.round(Number(g.correctCount) || 0))),
          totalCount: Math.max(0, Math.min(1000, Math.round(Number(g.totalCount) || 0))),
          attemptsCount: Math.max(1, Math.min(10000, Math.round(g.attemptsCount || 1))),
          updatedAt: now,
        }),
      };
    });

    await commitInChunks(ops);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeUserLeaderboardEntries(uid: string): Promise<void> {
  const path = 'leaderboard';
  try {
    const q = query(collection(requireDb(), 'leaderboard'), where('ownerUid', '==', uid), limit(200));
    const snap = await getDocs(q);
    if (snap.empty) return;
    const ops: BatchOp[] = snap.docs.map((d) => ({
      kind: 'delete' as const,
      path: `leaderboard/${d.id}`,
      ref: d.ref,
    }));
    await commitInChunks(ops);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Community Global Pool (Zero PII / Zero Scores) ----------

export async function fetchGlobalPoolItems(): Promise<GlobalPoolItem[]> {
  const path = 'globalPool';
  try {
    const q = query(collection(requireDb(), 'globalPool'), where('questionCount', '>=', 1), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: String(x.id),
          authorUid: String(x.authorUid),
          authorName: String(x.authorName ?? 'Student'),
          kind: (x.kind === 'subject' ? 'subject' : 'exam') as GlobalPoolItem['kind'],
          title: String(x.title ?? 'Shared Item'),
          description: typeof x.description === 'string' ? x.description : '',
          subjectName: String(x.subjectName ?? ''),
          gradeTag: typeof x.gradeTag === 'string' ? x.gradeTag : '',
          examCount: Number(x.examCount ?? 1),
          questionCount: Number(x.questionCount ?? 0),
          mcqCount: Number(x.mcqCount ?? 0),
          tfCount: Number(x.tfCount ?? 0),
          examsSummary: Array.isArray(x.examsSummary) ? (x.examsSummary as GlobalPoolExamSummary[]) : [],
          createdAt: typeof x.createdAt === 'string' ? x.createdAt : isoNow(),
          updatedAt: String(x.updatedAt ?? isoNow()),
        };
      })
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchGlobalPoolQuestions(poolId: string): Promise<Question[]> {
  const path = `globalPool/${poolId}/questions`;
  try {
    const snap = await getDocs(query(collection(requireDb(), 'globalPool', poolId, 'questions'), limit(300)));
    return snap.docs.map((d) => {
      const x = d.data();
      return compact({
        id: String(x.id),
        subjectId: typeof x.subjectId === 'string' ? x.subjectId : undefined,
        chapter: typeof x.chapter === 'number' ? (x.chapter as Question['chapter']) : undefined,
        topic: String(x.topic ?? 'General'),
        format: (x.format === 'tf' ? 'tf' : 'mcq') as Question['format'],
        category: (x.category ?? 'knowledge') as Question['category'],
        mindStyle: (x.mindStyle === 'non-doctor' ? 'non-doctor' : 'doctor') as Question['mindStyle'],
        stem: String(x.stem ?? ''),
        options: Array.isArray(x.options) ? x.options.map(String) : ['True', 'False'],
        correctIndex: Number(x.correctIndex ?? 0),
        explanation: String(x.explanation ?? ''),
        examTip: typeof x.examTip === 'string' ? x.examTip : undefined,
        updatedAt: typeof x.updatedAt === 'string' ? x.updatedAt : undefined,
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function publishToGlobalPool(
  uid: string,
  authorName: string,
  input: {
    kind: 'exam' | 'subject';
    title: string;
    description: string;
    subjectName: string;
    gradeTag: string;
    exams: Array<{ exam: ExamDefinition; questions: Question[] }>;
  },
): Promise<GlobalPoolItem> {
  const poolId = makeId('pool');
  const now = isoNow();
  const path = `globalPool/${poolId}`;

  // Deduplicate questions across included exams (max 300 questions in subcollection for quota safety)
  const uniqueQ = new Map<string, Question>();
  const examsSummary: GlobalPoolExamSummary[] = [];

  for (const entry of input.exams.slice(0, 30)) {
    const qIds: string[] = [];
    for (const q of entry.questions) {
      if (uniqueQ.size >= 300 && !uniqueQ.has(q.id)) break;
      const safeQId = safeId(q.id, 'q');
      if (!uniqueQ.has(safeQId)) uniqueQ.set(safeQId, { ...q, id: safeQId });
      qIds.push(safeQId);
    }
    if (qIds.length > 0) {
      examsSummary.push({
        title: entry.exam.title.trim().slice(0, 200),
        subtitle: (entry.exam.subtitle ?? '').slice(0, 300),
        recommendedMinutes: Math.max(5, Math.min(300, Math.round(entry.exam.recommendedMinutes || 30))),
        questionIds: qIds,
      });
    }
  }

  const questionList = Array.from(uniqueQ.values());
  const mcqCount = questionList.filter((q) => q.format === 'mcq').length;
  const tfCount = questionList.filter((q) => q.format === 'tf').length;

  const metaDoc: GlobalPoolItem = {
    id: poolId,
    authorUid: uid,
    authorName: (authorName || 'Student').trim().slice(0, 120) || 'Student',
    kind: input.kind,
    title: input.title.trim().slice(0, 200) || 'Shared Exam',
    description: input.description.trim().slice(0, 600),
    subjectName: input.subjectName.trim().slice(0, 160) || 'Subject',
    gradeTag: input.gradeTag.trim().slice(0, 60),
    examCount: examsSummary.length,
    questionCount: questionList.length,
    mcqCount,
    tfCount,
    examsSummary,
    createdAt: now,
    updatedAt: now,
  };

  try {
    // 1. Write parent metadata doc first so Master Gate exists() passes for subcollection writes
    await setDoc(doc(requireDb(), 'globalPool', poolId), compact({ ...metaDoc }));

    // 2. Write questions subcollection in safe batches
    const ops: BatchOp[] = questionList.map((q) => ({
      kind: 'set' as const,
      path: `globalPool/${poolId}/questions/${q.id}`,
      ref: doc(requireDb(), 'globalPool', poolId, 'questions', q.id),
      data: compact({
        id: q.id,
        ownerUid: uid,
        chapter: boundedOptionalInt(q.chapter, 1, 50),
        topic: (q.topic || 'General').slice(0, 160),
        format: q.format,
        category: q.category,
        mindStyle: q.mindStyle,
        stem: (q.stem || 'Question').slice(0, 2000),
        options: q.options.slice(0, 4),
        correctIndex: Math.max(0, Math.min(3, q.correctIndex)),
        explanation: (q.explanation || '').slice(0, 2500),
        examTip: q.examTip ? q.examTip.slice(0, 500) : undefined,
        updatedAt: now,
      }),
    }));
    await commitInChunks(ops);

    return metaDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteGlobalPoolItem(poolId: string): Promise<void> {
  const path = `globalPool/${poolId}`;
  try {
    const qSnap = await getDocs(query(collection(requireDb(), 'globalPool', poolId, 'questions'), limit(350)));
    const ops: BatchOp[] = qSnap.docs.map((d) => ({
      kind: 'delete' as const,
      path: `globalPool/${poolId}/questions/${d.id}`,
      ref: d.ref,
    }));
    if (ops.length > 0) await commitInChunks(ops);
    await deleteDoc(doc(requireDb(), 'globalPool', poolId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
