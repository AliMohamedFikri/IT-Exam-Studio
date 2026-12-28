import {
  CollegeGradingConfig,
  ExamAttemptRecord,
  ExamDefinition,
  Grade,
  Question,
  Semester,
  Subject,
  SubjectGradeConfig,
  WorkspaceBackupEnvelope,
  WorkspaceState,
} from '../types/exam';
import {
  clampScore,
  createDefaultCollegeConfig,
  createSubjectGradeConfigFromCollege,
  hasAnySubjectScore,
  normalizeCollegeConfig,
  normalizeSubjectGradeConfig,
} from './gradingEngine';

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export const LEGACY_SEEDED_GRADE_IDS = new Set(['grade-1', 'grade-2', 'grade-3', 'grade-4']);
export const LEGACY_SEEDED_SEMESTER_IDS = new Set([
  'sem-1-1',
  'sem-1-2',
  'sem-2-1',
  'sem-2-2',
  'sem-3-1',
  'sem-3-2',
  'sem-4-1',
  'sem-4-2',
]);

export function createInitialWorkspace(nowIso: string = new Date().toISOString()): WorkspaceState {
  return {
    schemaVersion: 2,
    activeSemesterId: undefined,
    collegeConfig: createDefaultCollegeConfig(nowIso),
    grades: [],
    semesters: [],
    subjects: [],
    customQuestions: [],
    customExams: [],
  };
}

/**
 * Safely strips leftover empty legacy seeded grades (`grade-1`..`grade-4`)
 * and semesters (`sem-1-1`..`sem-4-2`) that contain zero subjects, while
 * preserving any populated seeded nodes and all custom user-created grades.
 */
export function pruneEmptyLegacySeededHierarchy(ws: WorkspaceState): {
  ws: WorkspaceState;
  removedGradeIds: string[];
  removedSemesterIds: string[];
} {
  const occupiedSemesterIds = new Set(ws.subjects.map((sub) => sub.semesterId));
  const removedSemesterIds: string[] = [];
  const nextSemesters: Semester[] = [];

  for (const sem of ws.semesters) {
    if (LEGACY_SEEDED_SEMESTER_IDS.has(sem.id) && !occupiedSemesterIds.has(sem.id)) {
      removedSemesterIds.push(sem.id);
    } else {
      nextSemesters.push(sem);
    }
  }

  const remainingGradeIds = new Set(nextSemesters.map((sem) => sem.gradeId));
  const removedGradeIds: string[] = [];
  const nextGrades: Grade[] = [];

  for (const grade of ws.grades) {
    if (LEGACY_SEEDED_GRADE_IDS.has(grade.id) && !remainingGradeIds.has(grade.id)) {
      removedGradeIds.push(grade.id);
    } else {
      nextGrades.push(grade);
    }
  }

  if (removedGradeIds.length === 0 && removedSemesterIds.length === 0) {
    return { ws, removedGradeIds, removedSemesterIds };
  }

  const nextActiveSemesterId =
    ws.activeSemesterId && nextSemesters.some((s) => s.id === ws.activeSemesterId)
      ? ws.activeSemesterId
      : nextSemesters[0]?.id;

  return {
    ws: {
      ...ws,
      activeSemesterId: nextActiveSemesterId,
      grades: normalizeOrder(nextGrades),
      semesters: nextSemesters,
    },
    removedGradeIds,
    removedSemesterIds,
  };
}

export function normalizeOrder<T extends { order: number }>(items: T[]): T[] {
  return [...items]
    .sort((a, b) => a.order - b.order)
    .map((item, idx) => ({ ...item, order: idx }));
}

export function getSortedGrades(ws: WorkspaceState): Grade[] {
  return [...ws.grades].sort((a, b) => a.order - b.order);
}

export function getSemestersByGrade(ws: WorkspaceState, gradeId: string): Semester[] {
  return ws.semesters.filter((s) => s.gradeId === gradeId).sort((a, b) => a.order - b.order);
}

export function getSortedSemesters(ws: WorkspaceState): Semester[] {
  const grades = getSortedGrades(ws);
  return grades.flatMap((g) => getSemestersByGrade(ws, g.id));
}

export function resolveActiveSemester(ws: WorkspaceState): Semester | undefined {
  if (ws.activeSemesterId) {
    const match = ws.semesters.find((s) => s.id === ws.activeSemesterId);
    if (match) return match;
  }
  const ordered = getSortedSemesters(ws);
  return ordered[0] ?? ws.semesters[0];
}

export function getSubjectsBySemester(ws: WorkspaceState, semesterId: string): Subject[] {
  return ws.subjects.filter((s) => s.semesterId === semesterId).sort((a, b) => a.order - b.order);
}

export function getSubjectPath(
  ws: WorkspaceState,
  subjectId: string,
): { grade?: Grade; semester?: Semester; subject?: Subject } {
  const subject = ws.subjects.find((s) => s.id === subjectId);
  if (!subject) return {};
  const semester = ws.semesters.find((s) => s.id === subject.semesterId);
  const grade = semester ? ws.grades.find((g) => g.id === semester.gradeId) : undefined;
  return { grade, semester, subject };
}

export function getAllQuestionsMap(ws: WorkspaceState): Record<string, Question> {
  const map: Record<string, Question> = {};
  for (const q of ws.customQuestions) {
    map[q.id] = q;
  }
  return map;
}

export function getSubjectQuestions(ws: WorkspaceState, subjectId: string): Question[] {
  return ws.customQuestions.filter((q) => q.subjectId === subjectId);
}

export function getSubjectExams(ws: WorkspaceState, subjectId: string): ExamDefinition[] {
  const qMap = getAllQuestionsMap(ws);
  return ws.customExams
    .filter((e) => e.subjectId === subjectId)
    .map((e) => ({
      ...e,
      questionIds: e.questionIds.filter((id) => Boolean(qMap[id])),
    }));
}

export function getAllExams(ws: WorkspaceState): ExamDefinition[] {
  return ws.subjects.flatMap((s) => getSubjectExams(ws, s.id));
}

export function getExamQuestions(ws: WorkspaceState, exam: ExamDefinition): Question[] {
  const qMap = getAllQuestionsMap(ws);
  const out: Question[] = [];
  for (const id of exam.questionIds) {
    if (qMap[id]) out.push(qMap[id]);
  }
  return out;
}

// ---------- Impact Counters ----------

export function countSubjectDeleteImpact(ws: WorkspaceState, subjectId: string) {
  const questionCount = getSubjectQuestions(ws, subjectId).length;
  const examCount = getSubjectExams(ws, subjectId).length;
  return { questionCount, examCount };
}

export function countSemesterDeleteImpact(ws: WorkspaceState, semesterId: string) {
  const subjectIds = ws.subjects.filter((s) => s.semesterId === semesterId).map((s) => s.id);
  const examCount = subjectIds.reduce((acc, sid) => acc + getSubjectExams(ws, sid).length, 0);
  return { subjectCount: subjectIds.length, examCount };
}

export function countGradeDeleteImpact(ws: WorkspaceState, gradeId: string) {
  const semIds = ws.semesters.filter((s) => s.gradeId === gradeId).map((s) => s.id);
  const semSet = new Set(semIds);
  const subjectIds = ws.subjects.filter((s) => semSet.has(s.semesterId)).map((s) => s.id);
  const examCount = subjectIds.reduce((acc, sid) => acc + getSubjectExams(ws, sid).length, 0);
  return { semesterCount: semIds.length, subjectCount: subjectIds.length, examCount };
}

// ---------- Active Semester & College Settings ----------

export function setActiveSemester(ws: WorkspaceState, semesterId: string | undefined): WorkspaceState {
  if (!semesterId) return { ...ws, activeSemesterId: undefined };
  const exists = ws.semesters.some((s) => s.id === semesterId);
  if (!exists) return ws;
  return { ...ws, activeSemesterId: semesterId };
}

export function updateCollegeConfig(
  ws: WorkspaceState,
  nextConfig: CollegeGradingConfig,
  options?: { applyToUngradedSubjects?: boolean },
): WorkspaceState {
  const now = new Date().toISOString();
  const normalized = normalizeCollegeConfig({ ...nextConfig, updatedAt: now }, now);

  let nextSubjects = ws.subjects;
  if (options?.applyToUngradedSubjects) {
    nextSubjects = ws.subjects.map((sub) => {
      if (hasAnySubjectScore(sub.gradeConfig)) return sub;
      return {
        ...sub,
        creditHours: normalized.defaultCreditHours,
        gradeConfig: createSubjectGradeConfigFromCollege(normalized, now),
        updatedAt: now,
      };
    });
  }

  return {
    ...ws,
    collegeConfig: normalized,
    subjects: nextSubjects,
  };
}

export function updateSubjectGradeConfig(
  ws: WorkspaceState,
  subjectId: string,
  updater: (prev: SubjectGradeConfig, subject: Subject) => { gradeConfig: SubjectGradeConfig; creditHours?: number },
): WorkspaceState {
  const now = new Date().toISOString();
  return {
    ...ws,
    subjects: ws.subjects.map((sub) => {
      if (sub.id !== subjectId) return sub;
      const currentCfg = normalizeSubjectGradeConfig(sub.gradeConfig, ws.collegeConfig);
      const updated = updater(currentCfg, sub);
      const nextCreditHours =
        updated.creditHours !== undefined
          ? clampScore(updated.creditHours, 0.5, 12)
          : sub.creditHours;
      return {
        ...sub,
        creditHours: nextCreditHours,
        gradeConfig: {
          ...normalizeSubjectGradeConfig(updated.gradeConfig, ws.collegeConfig),
          updatedAt: now,
        },
        updatedAt: now,
      };
    }),
  };
}

export function resetSubjectGradeToCollege(ws: WorkspaceState, subjectId: string): WorkspaceState {
  const now = new Date().toISOString();
  return updateSubjectGradeConfig(ws, subjectId, () => ({
    creditHours: ws.collegeConfig.defaultCreditHours,
    gradeConfig: createSubjectGradeConfigFromCollege(ws.collegeConfig, now),
  }));
}

// ---------- Grade CRUD ----------

export function addGrade(ws: WorkspaceState, name: string): { ws: WorkspaceState; grade: Grade } {
  const now = new Date().toISOString();
  const grade: Grade = {
    id: makeId('grade'),
    name: name.trim() || `Grade ${ws.grades.length + 1}`,
    order: ws.grades.length,
    updatedAt: now,
  };
  return { ws: { ...ws, grades: [...ws.grades, grade] }, grade };
}

export function renameGrade(ws: WorkspaceState, gradeId: string, name: string): WorkspaceState {
  const trimmed = name.trim();
  if (!trimmed) return ws;
  const now = new Date().toISOString();
  return {
    ...ws,
    grades: ws.grades.map((g) => (g.id === gradeId ? { ...g, name: trimmed, updatedAt: now } : g)),
  };
}

export function reorderItem<T extends { id: string; order: number; updatedAt?: string }>(
  items: T[],
  id: string,
  direction: 'up' | 'down',
): T[] {
  const sorted = normalizeOrder(items);
  const idx = sorted.findIndex((x) => x.id === id);
  if (idx === -1) return items;
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= sorted.length) return items;
  const next = [...sorted];
  [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
  const now = new Date().toISOString();
  return next.map((x, i) => ({ ...x, order: i, updatedAt: now }));
}

export function moveGradeOrder(ws: WorkspaceState, gradeId: string, direction: 'up' | 'down'): WorkspaceState {
  return { ...ws, grades: reorderItem(ws.grades, gradeId, direction) };
}

export function deleteGrade(ws: WorkspaceState, gradeId: string): WorkspaceState {
  const removedSemIds = new Set(ws.semesters.filter((s) => s.gradeId === gradeId).map((s) => s.id));
  const removedSubIds = new Set(ws.subjects.filter((s) => removedSemIds.has(s.semesterId)).map((s) => s.id));
  const nextSemesters = ws.semesters.filter((s) => !removedSemIds.has(s.id));
  const nextActiveSemesterId =
    ws.activeSemesterId && !removedSemIds.has(ws.activeSemesterId)
      ? ws.activeSemesterId
      : nextSemesters[0]?.id;

  return {
    ...ws,
    activeSemesterId: nextActiveSemesterId,
    grades: normalizeOrder(ws.grades.filter((g) => g.id !== gradeId)),
    semesters: nextSemesters,
    subjects: ws.subjects.filter((s) => !removedSubIds.has(s.id)),
    customQuestions: ws.customQuestions.filter((q) => !q.subjectId || !removedSubIds.has(q.subjectId)),
    customExams: ws.customExams.filter((e) => !e.subjectId || !removedSubIds.has(e.subjectId)),
  };
}

// ---------- Semester CRUD ----------

export function addSemester(
  ws: WorkspaceState,
  gradeId: string,
  name: string,
): { ws: WorkspaceState; semester: Semester } {
  const siblings = ws.semesters.filter((s) => s.gradeId === gradeId);
  const now = new Date().toISOString();
  const semester: Semester = {
    id: makeId('sem'),
    gradeId,
    name: name.trim() || `Semester ${siblings.length + 1}`,
    order: siblings.length,
    updatedAt: now,
  };
  const nextSemesters = [...ws.semesters, semester];
  const nextActiveSemesterId = ws.activeSemesterId ?? semester.id;
  return {
    ws: {
      ...ws,
      activeSemesterId: nextActiveSemesterId,
      semesters: nextSemesters,
    },
    semester,
  };
}

export function renameSemester(ws: WorkspaceState, semesterId: string, name: string): WorkspaceState {
  const trimmed = name.trim();
  if (!trimmed) return ws;
  const now = new Date().toISOString();
  return {
    ...ws,
    semesters: ws.semesters.map((s) =>
      s.id === semesterId ? { ...s, name: trimmed, updatedAt: now } : s,
    ),
  };
}

export function moveSemester(ws: WorkspaceState, semesterId: string, targetGradeId: string): WorkspaceState {
  const sem = ws.semesters.find((s) => s.id === semesterId);
  if (!sem || sem.gradeId === targetGradeId) return ws;
  const targetCount = ws.semesters.filter((s) => s.gradeId === targetGradeId).length;
  const now = new Date().toISOString();
  return {
    ...ws,
    semesters: ws.semesters.map((s) =>
      s.id === semesterId ? { ...s, gradeId: targetGradeId, order: targetCount, updatedAt: now } : s,
    ),
  };
}

export function deleteSemester(ws: WorkspaceState, semesterId: string): WorkspaceState {
  const removedSubIds = new Set(ws.subjects.filter((s) => s.semesterId === semesterId).map((s) => s.id));
  const nextSemesters = ws.semesters.filter((s) => s.id !== semesterId);
  const nextActiveSemesterId =
    ws.activeSemesterId === semesterId ? nextSemesters[0]?.id : ws.activeSemesterId;
  return {
    ...ws,
    activeSemesterId: nextActiveSemesterId,
    semesters: nextSemesters,
    subjects: ws.subjects.filter((s) => !removedSubIds.has(s.id)),
    customQuestions: ws.customQuestions.filter((q) => !q.subjectId || !removedSubIds.has(q.subjectId)),
    customExams: ws.customExams.filter((e) => !e.subjectId || !removedSubIds.has(e.subjectId)),
  };
}

// ---------- Subject CRUD ----------

export function addSubject(
  ws: WorkspaceState,
  input: {
    semesterId: string;
    name: string;
    code?: string;
    description?: string;
    creditHours?: number;
  },
): { ws: WorkspaceState; subject: Subject } {
  const siblings = ws.subjects.filter((s) => s.semesterId === input.semesterId);
  const now = new Date().toISOString();
  const collegeCfg = normalizeCollegeConfig(ws.collegeConfig, now);
  const creditHours = clampScore(
    input.creditHours ?? collegeCfg.defaultCreditHours,
    0.5,
    12,
  );
  const subject: Subject = {
    id: makeId('subject'),
    semesterId: input.semesterId,
    name: input.name.trim() || 'Untitled Subject',
    code: (input.code ?? '').trim(),
    description: (input.description ?? '').trim(),
    order: siblings.length,
    creditHours,
    gradeConfig: createSubjectGradeConfigFromCollege(collegeCfg, now),
    createdAt: now,
    updatedAt: now,
  };

  return {
    ws: {
      ...ws,
      activeSemesterId: ws.activeSemesterId ?? input.semesterId,
      subjects: [...ws.subjects, subject],
    },
    subject,
  };
}

export function updateSubject(
  ws: WorkspaceState,
  subjectId: string,
  patch: Partial<Pick<Subject, 'name' | 'code' | 'description' | 'creditHours'>>,
): WorkspaceState {
  const now = new Date().toISOString();
  return {
    ...ws,
    subjects: ws.subjects.map((s) =>
      s.id === subjectId
        ? {
            ...s,
            name: patch.name !== undefined ? patch.name.trim() || s.name : s.name,
            code: patch.code !== undefined ? patch.code.trim() : s.code,
            description: patch.description !== undefined ? patch.description.trim() : s.description,
            creditHours:
              patch.creditHours !== undefined
                ? clampScore(patch.creditHours, 0.5, 12)
                : s.creditHours,
            updatedAt: now,
          }
        : s,
    ),
  };
}

export function moveSubject(
  ws: WorkspaceState,
  subjectId: string,
  targetSemesterId: string,
): WorkspaceState {
  const sub = ws.subjects.find((s) => s.id === subjectId);
  if (!sub || sub.semesterId === targetSemesterId) return ws;
  const targetCount = ws.subjects.filter((s) => s.semesterId === targetSemesterId).length;
  const now = new Date().toISOString();
  return {
    ...ws,
    subjects: ws.subjects.map((s) =>
      s.id === subjectId ? { ...s, semesterId: targetSemesterId, order: targetCount, updatedAt: now } : s,
    ),
  };
}

export function moveSubjectOrder(
  ws: WorkspaceState,
  subjectId: string,
  direction: 'up' | 'down',
): WorkspaceState {
  const sub = ws.subjects.find((s) => s.id === subjectId);
  if (!sub) return ws;
  const siblings = reorderItem(
    ws.subjects.filter((s) => s.semesterId === sub.semesterId),
    subjectId,
    direction,
  );
  const byId = new Map(siblings.map((s) => [s.id, s]));
  return {
    ...ws,
    subjects: ws.subjects.map((s) => byId.get(s.id) ?? s),
  };
}

export function deleteSubject(ws: WorkspaceState, subjectId: string): WorkspaceState {
  return {
    ...ws,
    subjects: ws.subjects.filter((s) => s.id !== subjectId),
    customQuestions: ws.customQuestions.filter((q) => q.subjectId !== subjectId),
    customExams: ws.customExams.filter((e) => e.subjectId !== subjectId),
  };
}

// ---------- Question & Exam CRUD ----------

export function upsertQuestion(ws: WorkspaceState, question: Question): WorkspaceState {
  const stamped: Question = { ...question, updatedAt: new Date().toISOString() };
  const exists = ws.customQuestions.some((q) => q.id === stamped.id);
  return {
    ...ws,
    customQuestions: exists
      ? ws.customQuestions.map((q) => (q.id === stamped.id ? stamped : q))
      : [...ws.customQuestions, stamped],
  };
}

export function bulkAddQuestions(
  ws: WorkspaceState,
  questions: Question[],
): { ws: WorkspaceState; addedIds: string[] } {
  if (questions.length === 0) return { ws, addedIds: [] };
  const now = new Date().toISOString();
  const existingIds = new Set(ws.customQuestions.map((q) => q.id));
  const addedIds: string[] = [];
  const toAdd = questions.map((q) => {
    const id = !q.id || existingIds.has(q.id) ? makeId('q') : q.id;
    existingIds.add(id);
    addedIds.push(id);
    return { ...q, id, updatedAt: q.updatedAt ?? now };
  });
  return {
    ws: { ...ws, customQuestions: [...ws.customQuestions, ...toAdd] },
    addedIds,
  };
}

export function upsertExam(ws: WorkspaceState, exam: ExamDefinition): WorkspaceState {
  const stamped: ExamDefinition = { ...exam, updatedAt: new Date().toISOString() };
  const exists = ws.customExams.some((e) => e.id === stamped.id);
  return {
    ...ws,
    customExams: exists
      ? ws.customExams.map((e) => (e.id === stamped.id ? stamped : e))
      : [...ws.customExams, stamped],
  };
}

export function upsertExamWithQuestions(
  ws: WorkspaceState,
  exam: ExamDefinition,
  questionsToUpsert: Question[],
): WorkspaceState {
  let nextWs = ws;
  const now = new Date().toISOString();
  for (const q of questionsToUpsert) {
    nextWs = upsertQuestion(nextWs, { ...q, subjectId: q.subjectId ?? exam.subjectId, updatedAt: now });
  }
  return upsertExam(nextWs, exam);
}

export function importExamBundle(
  ws: WorkspaceState,
  input: {
    subjectId: string;
    title: string;
    subtitle?: string;
    recommendedMinutes: number;
    questions: Question[];
  },
): { ws: WorkspaceState; exam: ExamDefinition } {
  const now = new Date().toISOString();
  const { ws: withQuestions, addedIds } = bulkAddQuestions(
    ws,
    input.questions.map((q) => ({ ...q, subjectId: input.subjectId, updatedAt: now })),
  );
  const exam: ExamDefinition = {
    id: makeId('exam'),
    subjectId: input.subjectId,
    kind: 'custom',
    title: input.title.trim() || 'Imported Exam',
    subtitle: input.subtitle?.trim() || `${addedIds.length} questions · Imported exam`,
    recommendedMinutes: Math.max(5, Math.min(300, Math.round(input.recommendedMinutes) || 30)),
    questionIds: addedIds,
    updatedAt: now,
  };
  return { ws: upsertExam(withQuestions, exam), exam };
}

export function deleteExam(ws: WorkspaceState, examId: string): WorkspaceState {
  const nextExams = ws.customExams.filter((e) => e.id !== examId);
  const referenced = new Set<string>();
  for (const e of nextExams) {
    for (const qid of e.questionIds) referenced.add(qid);
  }
  return {
    ...ws,
    customExams: nextExams,
    customQuestions: ws.customQuestions.filter((q) => referenced.has(q.id)),
  };
}

export function removeQuestionFromExam(
  ws: WorkspaceState,
  examId: string,
  questionId: string,
): WorkspaceState {
  const exam = ws.customExams.find((e) => e.id === examId);
  if (!exam) return ws;

  const updatedExam: ExamDefinition = {
    ...exam,
    questionIds: exam.questionIds.filter((id) => id !== questionId),
    updatedAt: new Date().toISOString(),
  };

  let nextWs = upsertExam(ws, updatedExam);
  const stillUsed = nextWs.customExams.some((e) => e.questionIds.includes(questionId));
  if (!stillUsed) {
    nextWs = {
      ...nextWs,
      customQuestions: nextWs.customQuestions.filter((q) => q.id !== questionId),
    };
  }
  return nextWs;
}

// ---------- History Normalization & Backup / Restore ----------

export function normalizeAttemptHistory(history: ExamAttemptRecord[]): ExamAttemptRecord[] {
  return history.map((att) => ({
    ...att,
    subjectName: att.subjectName ?? 'Subject',
  }));
}

export function normalizeWorkspaceState(
  raw: Partial<WorkspaceState> | Record<string, unknown>,
): WorkspaceState {
  const collegeConfig = normalizeCollegeConfig(
    raw.collegeConfig as Partial<CollegeGradingConfig> | undefined,
  );
  const grades = Array.isArray(raw.grades) ? (raw.grades as Grade[]) : [];
  const semesters = Array.isArray(raw.semesters) ? (raw.semesters as Semester[]) : [];
  const rawSubjects = Array.isArray(raw.subjects) ? (raw.subjects as Partial<Subject>[]) : [];

  const subjects: Subject[] = rawSubjects.map((sub, idx) => {
    const cleanSub = { ...(sub as Record<string, unknown>) };
    delete cleanSub.isBuiltInDip;
    const creditHours = clampScore(
      Number(sub.creditHours ?? collegeConfig.defaultCreditHours),
      0.5,
      12,
    );
    return {
      id: String(sub.id ?? makeId('subject')),
      semesterId: String(sub.semesterId ?? ''),
      name: String(sub.name ?? 'Untitled Subject'),
      code: String(sub.code ?? ''),
      description: String(sub.description ?? ''),
      order: typeof sub.order === 'number' ? sub.order : idx,
      creditHours,
      gradeConfig: normalizeSubjectGradeConfig(sub.gradeConfig, collegeConfig),
      createdAt: typeof sub.createdAt === 'string' ? sub.createdAt : new Date().toISOString(),
      updatedAt: typeof sub.updatedAt === 'string' ? sub.updatedAt : undefined,
    };
  });

  const cleanQuestions = Array.isArray(raw.customQuestions)
    ? (raw.customQuestions as (Question & { folderId?: string })[]).map(({ folderId: _f, ...q }) => q)
    : [];

  const cleanExams = Array.isArray(raw.customExams)
    ? (raw.customExams as (ExamDefinition & { isBuiltIn?: boolean })[]).map(
        ({ isBuiltIn: _b, ...ex }) => ex,
      )
    : [];

  const cleanClassScores = Array.isArray(raw.classScores)
    ? raw.classScores
        .filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === 'object')
        .slice(0, 1000)
        .map((entry) => {
          const componentScores: Record<string, number> = {};
          if (entry.componentScores && typeof entry.componentScores === 'object' && !Array.isArray(entry.componentScores)) {
            for (const [key, val] of Object.entries(entry.componentScores as Record<string, unknown>).slice(0, 30)) {
              const cleanKey = String(key).trim().slice(0, 80);
              const num = Number(val);
              if (cleanKey && Number.isFinite(num)) {
                componentScores[cleanKey] = Math.round(Math.max(0, Math.min(2000, num)) * 100) / 100;
              }
            }
          }
          const bonusNum = typeof entry.bonus === 'number' && Number.isFinite(entry.bonus)
            ? Math.round(Math.max(0, Math.min(500, entry.bonus)) * 100) / 100
            : undefined;
          const totalNum = typeof entry.totalScore === 'number' && Number.isFinite(entry.totalScore)
            ? Math.round(Math.max(0, Math.min(5000, entry.totalScore)) * 100) / 100
            : Object.values(componentScores).reduce((s, n) => s + n, 0) + (bonusNum ?? 0);
          return {
            id: String(entry.id ?? makeId('cls')),
            studentName: String(entry.studentName ?? 'Student').trim().slice(0, 120) || 'Student',
            ...(typeof entry.studentCode === 'string' && entry.studentCode.trim()
              ? { studentCode: entry.studentCode.trim().slice(0, 40) }
              : {}),
            ...(typeof entry.subjectId === 'string' && entry.subjectId.trim()
              ? { subjectId: entry.subjectId.trim() }
              : {}),
            subjectName: String(entry.subjectName ?? 'Subject').trim().slice(0, 160) || 'Subject',
            componentScores,
            ...(bonusNum !== undefined ? { bonus: bonusNum } : {}),
            totalScore: totalNum,
            updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : new Date().toISOString(),
          };
        })
    : [];

  const rawActiveSem = typeof raw.activeSemesterId === 'string' ? raw.activeSemesterId : undefined;
  const activeSemesterId =
    rawActiveSem && semesters.some((s) => s.id === rawActiveSem)
      ? rawActiveSem
      : semesters[0]?.id;

  return {
    schemaVersion: 2,
    activeSemesterId,
    collegeConfig,
    grades,
    semesters,
    subjects,
    customQuestions: cleanQuestions,
    customExams: cleanExams,
    ...(cleanClassScores.length > 0 ? { classScores: cleanClassScores } : {}),
  };
}

export function createBackupEnvelope(
  workspace: WorkspaceState,
  history: ExamAttemptRecord[],
): WorkspaceBackupEnvelope {
  return {
    app: 'IT Exam Studio',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    workspace,
    history,
  };
}

export interface BackupValidationResult {
  ok: boolean;
  error?: string;
  envelope?: WorkspaceBackupEnvelope;
  stats?: {
    grades: number;
    semesters: number;
    subjects: number;
    customQuestions: number;
    customExams: number;
    history: number;
  };
}

export function parseAndValidateBackup(rawJson: string): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'File is not valid JSON.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Backup JSON must be an object.' };
  }

  const obj = parsed as {
    exportedAt?: unknown;
    workspace?: Record<string, unknown>;
    history?: unknown;
  };
  const ws = obj.workspace;
  if (!ws || typeof ws !== 'object') {
    return { ok: false, error: 'Missing "workspace" section in backup file.' };
  }

  const requiredArrays = ['grades', 'semesters', 'subjects', 'customQuestions', 'customExams'];
  for (const key of requiredArrays) {
    if (!Array.isArray(ws[key])) {
      return { ok: false, error: `Backup workspace is missing valid "${key}" array.` };
    }
  }

  const safeWorkspace = normalizeWorkspaceState(ws);
  const safeHistory = Array.isArray(obj.history)
    ? normalizeAttemptHistory(obj.history as ExamAttemptRecord[])
    : [];

  return {
    ok: true,
    envelope: {
      app: 'IT Exam Studio',
      schemaVersion: 2,
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      workspace: safeWorkspace,
      history: safeHistory,
    },
    stats: {
      grades: safeWorkspace.grades.length,
      semesters: safeWorkspace.semesters.length,
      subjects: safeWorkspace.subjects.length,
      customQuestions: safeWorkspace.customQuestions.length,
      customExams: safeWorkspace.customExams.length,
      history: safeHistory.length,
    },
  };
}

function mergeById<T extends { id: string }>(existing: T[], incoming: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of existing) map.set(item.id, item);
  for (const item of incoming) map.set(item.id, item);
  return Array.from(map.values());
}

export function applyBackup(
  currentWorkspace: WorkspaceState,
  currentHistory: ExamAttemptRecord[],
  envelope: WorkspaceBackupEnvelope,
  mode: 'merge' | 'replace',
): { workspace: WorkspaceState; history: ExamAttemptRecord[] } {
  if (mode === 'replace') {
    return {
      workspace: envelope.workspace,
      history: envelope.history.slice(0, 100),
    };
  }

  const inc = envelope.workspace;
  const mergedSemesters = mergeById(currentWorkspace.semesters, inc.semesters);
  const mergedClassScores = mergeById(currentWorkspace.classScores ?? [], inc.classScores ?? []);
  const mergedWorkspace: WorkspaceState = {
    schemaVersion: 2,
    activeSemesterId:
      currentWorkspace.activeSemesterId ?? inc.activeSemesterId ?? mergedSemesters[0]?.id,
    collegeConfig: currentWorkspace.collegeConfig,
    grades: mergeById(currentWorkspace.grades, inc.grades),
    semesters: mergedSemesters,
    subjects: mergeById(currentWorkspace.subjects, inc.subjects),
    customQuestions: mergeById(currentWorkspace.customQuestions, inc.customQuestions),
    customExams: mergeById(currentWorkspace.customExams, inc.customExams),
    ...(mergedClassScores.length > 0 ? { classScores: mergedClassScores } : {}),
  };

  const mergedHistory = mergeById(currentHistory, envelope.history)
    .sort((a, b) => (a.completedAt < b.completedAt ? 1 : -1))
    .slice(0, 100);

  return { workspace: mergedWorkspace, history: mergedHistory };
}
