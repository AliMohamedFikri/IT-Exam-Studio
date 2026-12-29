import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  ClassScoreRecord,
  CollegeGradingConfig,
  ExamAttemptRecord,
  ExamDefinition,
  Grade,
  Question,
  Semester,
  Subject,
  SubjectGradeConfig,
  UserProfile,
  WorkspaceState,
} from '../types/exam';
import {
  VALID_EXAM_KINDS,
  VALID_QUESTION_CATEGORIES,
  boundedOptionalChapter,
  boundedOptionalInt,
  boundedStringList,
  buildCloudAttemptPayload,
  buildCloudClassScorePayload,
  buildCloudProfilePayload,
  compactObject as compact,
  isoNow,
  safeCloudId as safeId,
  sanitizeCollegeConfig,
  sanitizeSubjectGradeConfig,
  selectNewHistoryForUpload,
  validIso,
} from '../utils/cloudPayload';
import { clampScore, normalizeCollegeConfig, normalizeSubjectGradeConfig } from '../utils/gradingEngine';
import { OperationType, handleFirestoreError, requireDb } from './firebase';

export {
  buildCloudAttemptPayload,
  buildCloudClassScorePayload,
  buildCloudProfilePayload,
  selectNewHistoryForUpload,
};

type BatchOp =
  | {
      kind: 'set';
      path: string;
      ref: ReturnType<typeof doc>;
      data: Record<string, unknown>;
      merge?: boolean;
    }
  | { kind: 'delete'; path: string; ref: ReturnType<typeof doc> };

async function commitInChunks(ops: BatchOp[]) {
  const CHUNK_SIZE = 350;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(requireDb());
    for (const op of chunk) {
      if (op.kind === 'set') {
        if (op.merge) batch.set(op.ref, op.data, { merge: true });
        else batch.set(op.ref, op.data);
      } else {
        batch.delete(op.ref);
      }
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
      activeSemesterId: typeof d.activeSemesterId === 'string' ? d.activeSemesterId : undefined,
      collegeConfig:
        d.collegeConfig && typeof d.collegeConfig === 'object'
          ? normalizeCollegeConfig(d.collegeConfig as Partial<CollegeGradingConfig>)
          : undefined,
      role: d.role === 'admin' || d.role === 'user' ? d.role : undefined,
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
    activeSemesterId?: string;
    collegeConfig?: CollegeGradingConfig;
    lastSyncedAt?: string;
  },
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const updatedAt = isoNow();
  const payload = buildCloudProfilePayload(uid, profile, updatedAt);
  try {
    await setDoc(doc(requireDb(), 'users', uid), payload, { merge: true });
    return {
      uid,
      displayName: payload.displayName,
      photoURL: payload.photoURL,
      activeSemesterId: payload.activeSemesterId,
      collegeConfig: payload.collegeConfig,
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
  const [profileSnap, gradesSnap, semSnap, subSnap, examSnap, qSnap, histSnap, classSnap] =
    await Promise.all([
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
      guardedFirestoreOp(OperationType.LIST, `${basePath}/classScores`, () =>
        getDocs(query(collection(database, 'users', uid, 'classScores'), limit(1000))),
      ),
    ]);

  const pData = profileSnap.exists() ? profileSnap.data() : null;
  const collegeConfig = normalizeCollegeConfig(
    pData?.collegeConfig && typeof pData.collegeConfig === 'object'
      ? (pData.collegeConfig as Partial<CollegeGradingConfig>)
      : undefined,
  );
  const profileActiveSem =
    typeof pData?.activeSemesterId === 'string' ? pData.activeSemesterId : undefined;

  const profile: UserProfile | null = pData
    ? {
        uid: String(pData.uid),
        displayName: String(pData.displayName ?? 'Student'),
        photoURL: typeof pData.photoURL === 'string' ? pData.photoURL : undefined,
        activeSemesterId: profileActiveSem,
        collegeConfig,
        role: pData.role === 'admin' || pData.role === 'user' ? pData.role : undefined,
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
        creditHours: clampScore(
          Number(x.creditHours ?? collegeConfig.defaultCreditHours),
          0.5,
          12,
        ),
        gradeConfig: normalizeSubjectGradeConfig(
          x.gradeConfig && typeof x.gradeConfig === 'object'
            ? (x.gradeConfig as Partial<SubjectGradeConfig>)
            : undefined,
          collegeConfig,
        ),
        createdAt: typeof x.createdAt === 'string' ? x.createdAt : isoNow(),
        updatedAt: typeof x.updatedAt === 'string' ? x.updatedAt : undefined,
      };
    })
    .sort((a, b) => a.order - b.order);

  const customExams: ExamDefinition[] = examSnap.docs.map((d) => {
    const x = d.data();
    return compact({
      id: String(x.id),
      subjectId: String(x.subjectId),
      kind: (x.kind ?? 'custom') as ExamDefinition['kind'],
      title: String(x.title),
      subtitle: typeof x.subtitle === 'string' ? x.subtitle : '',
      recommendedMinutes: Number(x.recommendedMinutes ?? 30),
      questionIds: Array.isArray(x.questionIds) ? x.questionIds.map(String) : [],
      chapter: typeof x.chapter === 'number' ? (x.chapter as ExamDefinition['chapter']) : undefined,
      finalIndex: typeof x.finalIndex === 'number' ? (x.finalIndex as ExamDefinition['finalIndex']) : undefined,
      updatedAt: typeof x.updatedAt === 'string' ? x.updatedAt : undefined,
    });
  });

  const customQuestions: Question[] = qSnap.docs.map((d) => {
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

  const classScores: ClassScoreRecord[] = classSnap.docs.map((d) => {
    const x = d.data();
    const componentScores: Record<string, number> = {};
    if (x.componentScores && typeof x.componentScores === 'object' && !Array.isArray(x.componentScores)) {
      for (const [key, val] of Object.entries(x.componentScores as Record<string, unknown>).slice(0, 30)) {
        const num = Number(val);
        if (key && Number.isFinite(num)) componentScores[key] = num;
      }
    }
    return compact({
      id: String(x.id ?? d.id),
      studentName: String(x.studentName ?? 'Student'),
      studentCode: typeof x.studentCode === 'string' && x.studentCode.trim() ? x.studentCode : undefined,
      subjectId: typeof x.subjectId === 'string' ? x.subjectId : undefined,
      subjectName: String(x.subjectName ?? 'Subject'),
      componentScores,
      bonus: typeof x.bonus === 'number' && Number.isFinite(x.bonus) ? x.bonus : undefined,
      totalScore: Number(x.totalScore ?? 0),
      updatedAt: typeof x.updatedAt === 'string' ? x.updatedAt : isoNow(),
    });
  });

  const activeSemesterId =
    profileActiveSem && semesters.some((s) => s.id === profileActiveSem)
      ? profileActiveSem
      : semesters[0]?.id;

  const hasCloudData =
    profileSnap.exists() ||
    grades.length > 0 ||
    subjects.length > 0 ||
    customExams.length > 0 ||
    history.length > 0 ||
    classScores.length > 0;

  return {
    exists: hasCloudData,
    profile,
    workspace: {
      schemaVersion: 2,
      activeSemesterId,
      collegeConfig,
      grades,
      semesters,
      subjects,
      customQuestions,
      customExams,
      ...(classScores.length > 0 ? { classScores } : {}),
    },
    history,
  };
}

export async function pushCloudWorkspace(
  uid: string,
  profile: { displayName: string; photoURL?: string },
  workspace: WorkspaceState,
  history: ExamAttemptRecord[],
  existingCloudSnapshot?: CloudWorkspaceSnapshot | null,
  knownHistoryIds?: ReadonlySet<string>,
): Promise<string> {
  const now = isoNow();
  const basePath = `users/${uid}`;
  const database = requireDb();

  const safeCollege = sanitizeCollegeConfig(workspace.collegeConfig, now);

  const profileOps: BatchOp[] = [
    {
      kind: 'set',
      path: basePath,
      ref: doc(database, 'users', uid),
      merge: true,
      data: buildCloudProfilePayload(
        uid,
        {
          ...profile,
          activeSemesterId: workspace.activeSemesterId,
          collegeConfig: safeCollege,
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
        creditHours: clampScore(Number(s.creditHours ?? safeCollege.defaultCreditHours), 0.5, 12),
        gradeConfig: sanitizeSubjectGradeConfig(s.gradeConfig, safeCollege, now),
        createdAt: validIso(s.createdAt, now),
        updatedAt: validIso(s.updatedAt, now),
      }),
    });
  }

  const examOps: BatchOp[] = [];
  const keepExams = new Set<string>();
  for (const ex of workspace.customExams) {
    const id = safeId(ex.id, 'exam');
    keepExams.add(id);
    examOps.push({
      kind: 'set',
      path: `${basePath}/exams/${id}`,
      ref: doc(database, 'users', uid, 'exams', id),
      data: compact({
        id,
        ownerUid: uid,
        subjectId: safeId(ex.subjectId ?? 'subject', 'subject'),
        kind: VALID_EXAM_KINDS.has(ex.kind) ? ex.kind : 'custom',
        title: (ex.title || 'Exam').trim().slice(0, 200) || 'Exam',
        subtitle: String(ex.subtitle ?? '').slice(0, 400),
        recommendedMinutes: Math.max(1, Math.min(600, Math.round(ex.recommendedMinutes || 30))),
        questionIds: boundedStringList(ex.questionIds, 300),
        chapter: boundedOptionalChapter(ex.chapter, 1, 50),
        finalIndex: boundedOptionalInt(ex.finalIndex, 1, 10),
        updatedAt: validIso(ex.updatedAt, now),
      }),
    });
  }

  const questionOps: BatchOp[] = [];
  const keepQuestions = new Set<string>();
  for (const q of workspace.customQuestions) {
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
        chapter: boundedOptionalChapter(q.chapter, 1, 50),
        topic: (q.topic || 'General').trim().slice(0, 160) || 'General',
        format: q.format === 'tf' ? 'tf' : 'mcq',
        category: VALID_QUESTION_CATEGORIES.has(q.category) ? q.category : 'knowledge',
        mindStyle: q.mindStyle === 'non-doctor' ? 'non-doctor' : 'doctor',
        stem: (q.stem || 'Question').trim().slice(0, 2000) || 'Question',
        options: safeOptions,
        correctIndex: Math.max(0, Math.min(3, Math.round(q.correctIndex || 0))),
        explanation: String(q.explanation || '').slice(0, 2500),
        examTip: q.examTip ? String(q.examTip).slice(0, 500) : undefined,
        updatedAt: validIso(q.updatedAt, now),
      }),
    });
  }

  const existingHistIds = new Set<string>([
    ...(existingCloudSnapshot?.history.map((h) => safeId(h.id, 'att')) ?? []),
    ...(knownHistoryIds ?? []),
  ]);
  let candidateHistory = selectNewHistoryForUpload(history, existingHistIds);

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

  const classScoreOps: BatchOp[] = [];
  const keepClassScores = new Set<string>();
  const existingClassById = new Map<string, string>();
  if (existingCloudSnapshot?.workspace.classScores) {
    for (const prev of existingCloudSnapshot.workspace.classScores) {
      const prevPayload = buildCloudClassScorePayload(uid, prev, prev.updatedAt);
      existingClassById.set(prevPayload.id, JSON.stringify(prevPayload));
    }
  }
  for (const record of workspace.classScores ?? []) {
    const payload = buildCloudClassScorePayload(uid, record, now);
    keepClassScores.add(payload.id);
    if (existingClassById.get(payload.id) === JSON.stringify(payload)) {
      continue;
    }
    classScoreOps.push({
      kind: 'set',
      path: `${basePath}/classScores/${payload.id}`,
      ref: doc(database, 'users', uid, 'classScores', payload.id),
      data: payload,
    });
  }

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
    for (const ex of existingCloudSnapshot.workspace.customExams) {
      const id = safeId(ex.id, 'exam');
      if (!keepExams.has(id)) {
        deleteOps.push({ kind: 'delete', path: `${basePath}/exams/${id}`, ref: doc(database, 'users', uid, 'exams', id) });
      }
    }
    for (const q of existingCloudSnapshot.workspace.customQuestions) {
      const id = safeId(q.id, 'q');
      if (!keepQuestions.has(id)) {
        deleteOps.push({ kind: 'delete', path: `${basePath}/questions/${id}`, ref: doc(database, 'users', uid, 'questions', id) });
      }
    }
    for (const c of existingCloudSnapshot.workspace.classScores ?? []) {
      const id = safeId(c.id, 'cls');
      if (!keepClassScores.has(id)) {
        deleteOps.push({ kind: 'delete', path: `${basePath}/classScores/${id}`, ref: doc(database, 'users', uid, 'classScores', id) });
      }
    }
  }

  await commitGroup(profileOps, OperationType.WRITE, basePath);
  await commitGroup(gradeOps, OperationType.WRITE, `${basePath}/grades`);
  await commitGroup(semOps, OperationType.WRITE, `${basePath}/semesters`);
  await commitGroup(subjectOps, OperationType.WRITE, `${basePath}/subjects`);
  await commitGroup(examOps, OperationType.WRITE, `${basePath}/exams`);
  await commitGroup(questionOps, OperationType.WRITE, `${basePath}/questions`);
  await commitGroup(classScoreOps, OperationType.WRITE, `${basePath}/classScores`);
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

export async function deleteCloudHierarchyIds(
  uid: string,
  ids: { gradeIds: string[]; semesterIds: string[] },
): Promise<void> {
  const basePath = `users/${uid}`;
  const database = requireDb();

  const semOps: BatchOp[] = ids.semesterIds.map((rawId) => {
    const id = safeId(rawId, 'sem');
    return {
      kind: 'delete',
      path: `${basePath}/semesters/${id}`,
      ref: doc(database, 'users', uid, 'semesters', id),
    };
  });

  const gradeOps: BatchOp[] = ids.gradeIds.map((rawId) => {
    const id = safeId(rawId, 'grade');
    return {
      kind: 'delete',
      path: `${basePath}/grades/${id}`,
      ref: doc(database, 'users', uid, 'grades', id),
    };
  });

  await commitGroup(semOps, OperationType.DELETE, `${basePath}/semesters`);
  await commitGroup(gradeOps, OperationType.DELETE, `${basePath}/grades`);
}

export async function clearCloudHistory(uid: string): Promise<void> {
  const basePath = `users/${uid}`;
  const database = requireDb();
  const histSnap = await guardedFirestoreOp(OperationType.LIST, `${basePath}/history`, () =>
    getDocs(query(collection(database, 'users', uid, 'history'), limit(500))),
  );
  const deleteOps: BatchOp[] = histSnap.docs.map((d) => ({
    kind: 'delete',
    path: `${basePath}/history/${d.id}`,
    ref: doc(database, 'users', uid, 'history', d.id),
  }));
  await commitGroup(deleteOps, OperationType.DELETE, `${basePath}/history`);
}

export async function resetCloudWorkspace(
  uid: string,
  profile: { displayName: string; photoURL?: string },
  freshWorkspace: WorkspaceState,
): Promise<string> {
  const now = isoNow();
  const basePath = `users/${uid}`;
  const database = requireDb();

  const [gradesSnap, semSnap, subSnap, examSnap, qSnap, histSnap, classSnap] = await Promise.all([
    guardedFirestoreOp(OperationType.LIST, `${basePath}/grades`, () =>
      getDocs(query(collection(database, 'users', uid, 'grades'), limit(500))),
    ),
    guardedFirestoreOp(OperationType.LIST, `${basePath}/semesters`, () =>
      getDocs(query(collection(database, 'users', uid, 'semesters'), limit(500))),
    ),
    guardedFirestoreOp(OperationType.LIST, `${basePath}/subjects`, () =>
      getDocs(query(collection(database, 'users', uid, 'subjects'), limit(500))),
    ),
    guardedFirestoreOp(OperationType.LIST, `${basePath}/exams`, () =>
      getDocs(query(collection(database, 'users', uid, 'exams'), limit(500))),
    ),
    guardedFirestoreOp(OperationType.LIST, `${basePath}/questions`, () =>
      getDocs(query(collection(database, 'users', uid, 'questions'), limit(2000))),
    ),
    guardedFirestoreOp(OperationType.LIST, `${basePath}/history`, () =>
      getDocs(query(collection(database, 'users', uid, 'history'), limit(500))),
    ),
    guardedFirestoreOp(OperationType.LIST, `${basePath}/classScores`, () =>
      getDocs(query(collection(database, 'users', uid, 'classScores'), limit(1500))),
    ),
  ]);

  const toDeletes = (colName: string, docs: typeof gradesSnap.docs): BatchOp[] =>
    docs.map((d) => ({
      kind: 'delete',
      path: `${basePath}/${colName}/${d.id}`,
      ref: doc(database, 'users', uid, colName, d.id),
    }));

  await commitGroup(toDeletes('history', histSnap.docs), OperationType.DELETE, `${basePath}/history`);
  await commitGroup(toDeletes('classScores', classSnap.docs), OperationType.DELETE, `${basePath}/classScores`);
  await commitGroup(toDeletes('questions', qSnap.docs), OperationType.DELETE, `${basePath}/questions`);
  await commitGroup(toDeletes('exams', examSnap.docs), OperationType.DELETE, `${basePath}/exams`);
  await commitGroup(toDeletes('subjects', subSnap.docs), OperationType.DELETE, `${basePath}/subjects`);
  await commitGroup(toDeletes('semesters', semSnap.docs), OperationType.DELETE, `${basePath}/semesters`);
  await commitGroup(toDeletes('grades', gradesSnap.docs), OperationType.DELETE, `${basePath}/grades`);

  const safeCollege = sanitizeCollegeConfig(freshWorkspace.collegeConfig, now);
  const profilePayload = buildCloudProfilePayload(
    uid,
    {
      ...profile,
      activeSemesterId: undefined,
      collegeConfig: safeCollege,
      lastSyncedAt: now,
    },
    now,
  );
  await guardedFirestoreOp(OperationType.WRITE, basePath, () =>
    setDoc(
      doc(database, 'users', uid),
      { ...profilePayload, activeSemesterId: deleteField() },
      { merge: true },
    ),
  );

  return now;
}

