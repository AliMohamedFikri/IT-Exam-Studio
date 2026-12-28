import { ALL_QUESTIONS, QUESTIONS_BY_ID } from '../data/chapters';
import {
  NW_ALL_QUESTIONS,
  NW_CHAPTER_EXAMS,
  NW_QUESTIONS_BY_ID,
  NW_SUBJECT_ID,
} from '../data/networkWireless';
import { CHAPTER_EXAMS, FINAL_EXAMS } from './examEngine';
import {
  ExamAttemptRecord,
  ExamDefinition,
  GlobalPoolItem,
  Grade,
  Question,
  Semester,
  Subject,
  WorkspaceBackupEnvelope,
  WorkspaceState,
} from '../types/exam';

export const DIP_SUBJECT_ID = 'subject-dip';
export { NW_SUBJECT_ID };
export const GRADE_4_ID = 'grade-4';
export const GRADE_4_SEM_1_ID = 'sem-4-1';

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function createInitialWorkspace(nowIso: string = new Date().toISOString()): WorkspaceState {
  const grades: Grade[] = [
    { id: 'grade-1', name: '1st Grade', order: 0, updatedAt: nowIso },
    { id: 'grade-2', name: '2nd Grade', order: 1, updatedAt: nowIso },
    { id: 'grade-3', name: '3rd Grade', order: 2, updatedAt: nowIso },
    { id: GRADE_4_ID, name: '4th Grade', order: 3, updatedAt: nowIso },
  ];

  const semesters: Semester[] = grades.flatMap((g, idx) => [
    { id: `sem-${idx + 1}-1`, gradeId: g.id, name: 'Semester 1', order: 0, updatedAt: nowIso },
    { id: `sem-${idx + 1}-2`, gradeId: g.id, name: 'Semester 2', order: 1, updatedAt: nowIso },
  ]);

  const dipSubject: Subject = {
    id: DIP_SUBJECT_ID,
    semesterId: GRADE_4_SEM_1_ID,
    name: 'Digital Image Processing',
    code: 'DIP 401',
    description:
      '7 chapter exams (Chapters 2, 3, 4, 5, 6, 8, 10) and 3 disjoint 90-question final module exams (420 unique questions).',
    order: 0,
    isBuiltInDip: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const nwSubject: Subject = {
    id: NW_SUBJECT_ID,
    semesterId: GRADE_4_SEM_1_ID,
    name: 'Network & Wireless',
    code: 'IT306',
    description:
      '4 chapter exams (Chapters 2, 3, 4, 5) covering mobile networks, GSM, LTE/5G, and IEEE 802.11 WLAN (225 curated MCQs).',
    order: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    schemaVersion: 2,
    grades,
    semesters,
    subjects: [dipSubject, nwSubject],
    customQuestions: [],
    questionOverrides: {},
    deletedBuiltInQuestionIds: [],
    customExams: [],
    examOverrides: {},
    deletedBuiltInExamIds: [],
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

const NW_BUILT_IN_EXAM_IDS = new Set(NW_CHAPTER_EXAMS.map((e) => e.id));

export function isBuiltInSubjectId(id: string): boolean {
  return id === DIP_SUBJECT_ID || id === NW_SUBJECT_ID;
}

export function isBuiltInQuestionId(id: string): boolean {
  return Boolean(QUESTIONS_BY_ID[id] || NW_QUESTIONS_BY_ID[id]);
}

export function isBuiltInExamId(id: string): boolean {
  return [...CHAPTER_EXAMS, ...FINAL_EXAMS, ...NW_CHAPTER_EXAMS].some((e) => e.id === id);
}

function defaultSubjectIdForBuiltInQuestion(id: string): string {
  return NW_QUESTIONS_BY_ID[id] ? NW_SUBJECT_ID : DIP_SUBJECT_ID;
}

function defaultSubjectIdForBuiltInExam(id: string): string {
  return NW_BUILT_IN_EXAM_IDS.has(id) ? NW_SUBJECT_ID : DIP_SUBJECT_ID;
}

export function getAllQuestionsMap(ws: WorkspaceState): Record<string, Question> {
  const deleted = new Set(ws.deletedBuiltInQuestionIds);
  const map: Record<string, Question> = {};
  const dipExists = ws.subjects.some((s) => s.id === DIP_SUBJECT_ID || s.isBuiltInDip);
  const nwExists = ws.subjects.some((s) => s.id === NW_SUBJECT_ID);

  if (dipExists) {
    for (const q of ALL_QUESTIONS) {
      if (deleted.has(q.id)) continue;
      const override = ws.questionOverrides[q.id];
      map[q.id] = override
        ? { ...override, subjectId: override.subjectId ?? DIP_SUBJECT_ID }
        : { ...q, subjectId: DIP_SUBJECT_ID };
    }
  }

  if (nwExists) {
    for (const q of NW_ALL_QUESTIONS) {
      if (deleted.has(q.id)) continue;
      const override = ws.questionOverrides[q.id];
      map[q.id] = override
        ? { ...override, subjectId: override.subjectId ?? NW_SUBJECT_ID }
        : { ...q, subjectId: NW_SUBJECT_ID };
    }
  }

  for (const q of ws.customQuestions) {
    map[q.id] = q;
  }
  return map;
}

export function getSubjectQuestions(ws: WorkspaceState, subjectId: string): Question[] {
  const deleted = new Set(ws.deletedBuiltInQuestionIds);
  const subject = ws.subjects.find((s) => s.id === subjectId);
  const result: Question[] = [];

  if (subject?.isBuiltInDip || subjectId === DIP_SUBJECT_ID) {
    for (const q of ALL_QUESTIONS) {
      if (deleted.has(q.id)) continue;
      const override = ws.questionOverrides[q.id];
      result.push(
        override
          ? { ...override, subjectId: override.subjectId ?? subjectId }
          : { ...q, subjectId },
      );
    }
  } else if (subjectId === NW_SUBJECT_ID) {
    for (const q of NW_ALL_QUESTIONS) {
      if (deleted.has(q.id)) continue;
      const override = ws.questionOverrides[q.id];
      result.push(
        override
          ? { ...override, subjectId: override.subjectId ?? subjectId }
          : { ...q, subjectId },
      );
    }
  }

  for (const q of ws.customQuestions) {
    if (q.subjectId === subjectId) result.push(q);
  }
  return result;
}

export function getSubjectExams(ws: WorkspaceState, subjectId: string): ExamDefinition[] {
  const subject = ws.subjects.find((s) => s.id === subjectId);
  const deletedExams = new Set(ws.deletedBuiltInExamIds);
  const qMap = getAllQuestionsMap(ws);
  const builtIn: ExamDefinition[] = [];

  if (subject?.isBuiltInDip || subjectId === DIP_SUBJECT_ID) {
    for (const exam of [...CHAPTER_EXAMS, ...FINAL_EXAMS]) {
      if (deletedExams.has(exam.id)) continue;
      const override = ws.examOverrides?.[exam.id];
      const merged = override ? { ...exam, ...override } : exam;
      builtIn.push({
        ...merged,
        subjectId,
        isBuiltIn: true,
        questionIds: merged.questionIds.filter((id) => Boolean(qMap[id])),
      });
    }
  } else if (subjectId === NW_SUBJECT_ID) {
    for (const exam of NW_CHAPTER_EXAMS) {
      if (deletedExams.has(exam.id)) continue;
      const override = ws.examOverrides?.[exam.id];
      const merged = override ? { ...exam, ...override } : exam;
      builtIn.push({
        ...merged,
        subjectId,
        isBuiltIn: true,
        questionIds: merged.questionIds.filter((id) => Boolean(qMap[id])),
      });
    }
  }

  const custom = ws.customExams
    .filter((e) => e.subjectId === subjectId)
    .map((e) => ({
      ...e,
      questionIds: e.questionIds.filter((id) => Boolean(qMap[id])),
    }));

  return [...builtIn, ...custom];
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
  return {
    ...ws,
    grades: normalizeOrder(ws.grades.filter((g) => g.id !== gradeId)),
    semesters: ws.semesters.filter((s) => !removedSemIds.has(s.id)),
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
  return { ws: { ...ws, semesters: [...ws.semesters, semester] }, semester };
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
  return {
    ...ws,
    semesters: ws.semesters.filter((s) => s.id !== semesterId),
    subjects: ws.subjects.filter((s) => !removedSubIds.has(s.id)),
    customQuestions: ws.customQuestions.filter((q) => !q.subjectId || !removedSubIds.has(q.subjectId)),
    customExams: ws.customExams.filter((e) => !e.subjectId || !removedSubIds.has(e.subjectId)),
  };
}

// ---------- Subject CRUD ----------

export function addSubject(
  ws: WorkspaceState,
  input: { semesterId: string; name: string; code?: string; description?: string },
): { ws: WorkspaceState; subject: Subject } {
  const siblings = ws.subjects.filter((s) => s.semesterId === input.semesterId);
  const now = new Date().toISOString();
  const subject: Subject = {
    id: makeId('subject'),
    semesterId: input.semesterId,
    name: input.name.trim() || 'Untitled Subject',
    code: (input.code ?? '').trim(),
    description: (input.description ?? '').trim(),
    order: siblings.length,
    createdAt: now,
    updatedAt: now,
  };

  return {
    ws: {
      ...ws,
      subjects: [...ws.subjects, subject],
    },
    subject,
  };
}

export function updateSubject(
  ws: WorkspaceState,
  subjectId: string,
  patch: Partial<Pick<Subject, 'name' | 'code' | 'description'>>,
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

// ---------- Question & Exam CRUD (Per-Exam First) ----------

export function upsertQuestion(ws: WorkspaceState, question: Question): WorkspaceState {
  const stamped: Question = { ...question, updatedAt: new Date().toISOString() };
  if (isBuiltInQuestionId(stamped.id)) {
    return {
      ...ws,
      deletedBuiltInQuestionIds: ws.deletedBuiltInQuestionIds.filter((id) => id !== stamped.id),
      questionOverrides: {
        ...ws.questionOverrides,
        [stamped.id]: {
          ...stamped,
          subjectId: stamped.subjectId ?? defaultSubjectIdForBuiltInQuestion(stamped.id),
        },
      },
    };
  }
  const exists = ws.customQuestions.some((q) => q.id === stamped.id);
  return {
    ...ws,
    customQuestions: exists
      ? ws.customQuestions.map((q) => (q.id === stamped.id ? stamped : q))
      : [...ws.customQuestions, stamped],
  };
}

export function bulkAddQuestions(ws: WorkspaceState, questions: Question[]): { ws: WorkspaceState; addedIds: string[] } {
  if (questions.length === 0) return { ws, addedIds: [] };
  const now = new Date().toISOString();
  const existingIds = new Set(ws.customQuestions.map((q) => q.id));
  const addedIds: string[] = [];
  const toAdd = questions.map((q) => {
    const id = !q.id || isBuiltInQuestionId(q.id) || existingIds.has(q.id) ? makeId('q') : q.id;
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
  if (isBuiltInExamId(stamped.id)) {
    return {
      ...ws,
      deletedBuiltInExamIds: ws.deletedBuiltInExamIds.filter((id) => id !== stamped.id),
      examOverrides: {
        ...(ws.examOverrides ?? {}),
        [stamped.id]: {
          ...stamped,
          isBuiltIn: true,
          subjectId: stamped.subjectId ?? defaultSubjectIdForBuiltInExam(stamped.id),
        },
      },
    };
  }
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

/**
 * Atomic helper for importing a Named Exam Bundle (creates validated questions + custom exam together).
 */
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

/**
 * Removes an exam. Custom questions that are no longer referenced by any remaining
 * exam are cleaned up automatically so deleted exams leave no orphan clutter.
 */
export function deleteExam(ws: WorkspaceState, examId: string): WorkspaceState {
  let nextWs: WorkspaceState;
  if (isBuiltInExamId(examId)) {
    const nextOverrides = { ...(ws.examOverrides ?? {}) };
    delete nextOverrides[examId];
    nextWs = {
      ...ws,
      examOverrides: nextOverrides,
      deletedBuiltInExamIds: ws.deletedBuiltInExamIds.includes(examId)
        ? ws.deletedBuiltInExamIds
        : [...ws.deletedBuiltInExamIds, examId],
    };
  } else {
    nextWs = {
      ...ws,
      customExams: ws.customExams.filter((e) => e.id !== examId),
    };
  }

  // Garbage-collect orphaned custom questions no longer linked to any exam
  const referenced = new Set<string>();
  for (const e of nextWs.customExams) {
    for (const qid of e.questionIds) referenced.add(qid);
  }
  for (const e of Object.values(nextWs.examOverrides ?? {})) {
    for (const qid of e.questionIds) referenced.add(qid);
  }

  return {
    ...nextWs,
    customQuestions: nextWs.customQuestions.filter((q) => referenced.has(q.id)),
  };
}

/**
 * Detaches a question from a single exam without accidentally wiping it from
 * other exams (such as shared DIP Final Module Exams).
 */
export function removeQuestionFromExam(
  ws: WorkspaceState,
  examId: string,
  questionId: string,
): WorkspaceState {
  const allExams = getAllExams(ws);
  const exam = allExams.find((e) => e.id === examId);
  if (!exam) return ws;

  const updatedExam: ExamDefinition = {
    ...exam,
    questionIds: exam.questionIds.filter((id) => id !== questionId),
    updatedAt: new Date().toISOString(),
  };

  let nextWs = upsertExam(ws, updatedExam);

  // Only remove custom question if no remaining exam references it
  if (!isBuiltInQuestionId(questionId)) {
    const stillUsed = getAllExams(nextWs).some((e) => e.questionIds.includes(questionId));
    if (!stillUsed) {
      nextWs = {
        ...nextWs,
        customQuestions: nextWs.customQuestions.filter((q) => q.id !== questionId),
      };
    }
  }
  return nextWs;
}

/**
 * Clones a Global Pool item (subject or exam) into the user's account as an
 * independent editable copy inside the chosen Grade/Semester (and optional Subject).
 */
export function cloneGlobalPoolToWorkspace(
  ws: WorkspaceState,
  item: GlobalPoolItem,
  questions: Question[],
  target: {
    semesterId: string;
    existingSubjectId?: string;
    newSubjectName?: string;
  },
): { ws: WorkspaceState; subjectId: string; createdExamsCount: number } {
  const now = new Date().toISOString();
  let nextWs = ws;
  let subjectId = target.existingSubjectId;

  if (!subjectId || !nextWs.subjects.some((s) => s.id === subjectId)) {
    const subName = (target.newSubjectName || item.subjectName || item.title).trim();
    const res = addSubject(nextWs, {
      semesterId: target.semesterId,
      name: subName,
      code: '',
      description: item.description || `Copied from Global Pool (by ${item.authorName})`,
    });
    nextWs = res.ws;
    subjectId = res.subject.id;
  }

  // Clone every question with a fresh ID so edits never collide
  const idMap = new Map<string, string>();
  const clonedQuestions: Question[] = questions.map((q) => {
    const freshId = makeId('q');
    idMap.set(q.id, freshId);
    return {
      ...q,
      id: freshId,
      subjectId,
      updatedAt: now,
    };
  });

  nextWs = {
    ...nextWs,
    customQuestions: [...nextWs.customQuestions, ...clonedQuestions],
  };

  let createdExamsCount = 0;
  if (item.examsSummary && item.examsSummary.length > 0) {
    for (const ex of item.examsSummary) {
      const mappedIds = ex.questionIds
        .map((oldId) => idMap.get(oldId))
        .filter((v): v is string => Boolean(v));
      const finalIds = mappedIds.length > 0 ? mappedIds : clonedQuestions.map((q) => q.id);
      const exam: ExamDefinition = {
        id: makeId('exam'),
        subjectId,
        kind: 'custom',
        title: ex.title,
        subtitle: ex.subtitle || `Copied from Global Pool (${item.authorName})`,
        recommendedMinutes: Math.max(5, Math.min(300, ex.recommendedMinutes || 30)),
        questionIds: finalIds,
        updatedAt: now,
      };
      nextWs = upsertExam(nextWs, exam);
      createdExamsCount++;
    }
  } else if (clonedQuestions.length > 0) {
    const exam: ExamDefinition = {
      id: makeId('exam'),
      subjectId,
      kind: 'custom',
      title: item.title,
      subtitle: item.description || `Copied from Global Pool (${item.authorName})`,
      recommendedMinutes: Math.max(15, Math.round(clonedQuestions.length * 1.5)),
      questionIds: clonedQuestions.map((q) => q.id),
      updatedAt: now,
    };
    nextWs = upsertExam(nextWs, exam);
    createdExamsCount = 1;
  }

  return { ws: nextWs, subjectId, createdExamsCount };
}

/**
 * Non-destructively adds Network & Wireless (IT306) into 4th Grade -> Semester 1
 * for existing saved workspaces that predate this built-in subject.
 */
export function ensureNetworkWirelessSeed(
  ws: WorkspaceState,
  nowIso: string = new Date().toISOString(),
): { ws: WorkspaceState; added: boolean } {
  const alreadyPresent = ws.subjects.some(
    (s) =>
      s.id === NW_SUBJECT_ID ||
      (s.name.trim().toLowerCase() === 'network & wireless' && s.code.trim().toUpperCase() === 'IT306'),
  );
  if (alreadyPresent) return { ws, added: false };

  const seed = createInitialWorkspace(nowIso);
  let grades = [...ws.grades];
  let semesters = [...ws.semesters];

  if (!grades.some((g) => g.id === GRADE_4_ID)) {
    grades = [...grades, seed.grades.find((g) => g.id === GRADE_4_ID)!];
  }
  if (!semesters.some((s) => s.id === GRADE_4_SEM_1_ID)) {
    semesters = [...semesters, seed.semesters.find((s) => s.id === GRADE_4_SEM_1_ID)!];
  }

  const semSubjects = ws.subjects.filter((s) => s.semesterId === GRADE_4_SEM_1_ID);
  const nextOrder =
    semSubjects.length > 0 ? Math.max(...semSubjects.map((s) => s.order)) + 1 : 0;
  const nwSeed = seed.subjects.find((s) => s.id === NW_SUBJECT_ID)!;

  return {
    ws: {
      ...ws,
      grades: normalizeOrder(grades),
      semesters,
      subjects: [...ws.subjects, { ...nwSeed, order: nextOrder }],
    },
    added: true,
  };
}

export function resetDipSeed(ws: WorkspaceState): WorkspaceState {
  const seed = createInitialWorkspace();
  let grades = [...ws.grades];
  let semesters = [...ws.semesters];
  let subjects = [...ws.subjects];

  if (!grades.some((g) => g.id === GRADE_4_ID)) {
    grades = [...grades, seed.grades.find((g) => g.id === GRADE_4_ID)!];
  }
  if (!semesters.some((s) => s.id === GRADE_4_SEM_1_ID)) {
    semesters = [...semesters, seed.semesters.find((s) => s.id === GRADE_4_SEM_1_ID)!];
  }
  if (!subjects.some((s) => s.id === DIP_SUBJECT_ID)) {
    subjects = [...subjects, seed.subjects.find((s) => s.id === DIP_SUBJECT_ID)!];
  } else {
    subjects = subjects.map((s) => (s.id === DIP_SUBJECT_ID ? { ...s, isBuiltInDip: true } : s));
  }

  return {
    ...ws,
    grades: normalizeOrder(grades),
    semesters,
    subjects,
    questionOverrides: {},
    deletedBuiltInQuestionIds: [],
    examOverrides: {},
    deletedBuiltInExamIds: [],
  };
}

export function resetAllBuiltInSeeds(ws: WorkspaceState): WorkspaceState {
  const withDip = resetDipSeed(ws);
  return ensureNetworkWirelessSeed(withDip).ws;
}

// ---------- History Migration & Backup / Restore ----------

export function migrateLegacyHistory(history: ExamAttemptRecord[]): ExamAttemptRecord[] {
  return history.map((att) => ({
    ...att,
    subjectId: att.subjectId ?? DIP_SUBJECT_ID,
    subjectName: att.subjectName ?? 'Digital Image Processing',
  }));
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

  // Silently tolerate & strip legacy folders/notes fields from v1 backups
  const safeWorkspace: WorkspaceState = {
    schemaVersion: 2,
    grades: ws.grades as Grade[],
    semesters: ws.semesters as Semester[],
    subjects: ws.subjects as Subject[],
    customQuestions: (ws.customQuestions as Question[]).map(({ folderId: _f, ...q }: Question & { folderId?: string }) => q),
    questionOverrides:
      ws.questionOverrides && typeof ws.questionOverrides === 'object'
        ? (ws.questionOverrides as Record<string, Question>)
        : {},
    deletedBuiltInQuestionIds: Array.isArray(ws.deletedBuiltInQuestionIds)
      ? (ws.deletedBuiltInQuestionIds as string[])
      : [],
    customExams: ws.customExams as ExamDefinition[],
    examOverrides:
      ws.examOverrides && typeof ws.examOverrides === 'object'
        ? (ws.examOverrides as Record<string, ExamDefinition>)
        : {},
    deletedBuiltInExamIds: Array.isArray(ws.deletedBuiltInExamIds)
      ? (ws.deletedBuiltInExamIds as string[])
      : [],
  };

  const safeHistory = Array.isArray(obj.history)
    ? migrateLegacyHistory(obj.history as ExamAttemptRecord[])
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
  const mergedWorkspace: WorkspaceState = {
    schemaVersion: 2,
    grades: mergeById(currentWorkspace.grades, inc.grades),
    semesters: mergeById(currentWorkspace.semesters, inc.semesters),
    subjects: mergeById(currentWorkspace.subjects, inc.subjects),
    customQuestions: mergeById(currentWorkspace.customQuestions, inc.customQuestions),
    questionOverrides: { ...currentWorkspace.questionOverrides, ...inc.questionOverrides },
    deletedBuiltInQuestionIds: Array.from(
      new Set([...currentWorkspace.deletedBuiltInQuestionIds, ...inc.deletedBuiltInQuestionIds]),
    ),
    customExams: mergeById(currentWorkspace.customExams, inc.customExams),
    examOverrides: { ...currentWorkspace.examOverrides, ...inc.examOverrides },
    deletedBuiltInExamIds: Array.from(
      new Set([...currentWorkspace.deletedBuiltInExamIds, ...inc.deletedBuiltInExamIds]),
    ),
  };

  const mergedHistory = mergeById(currentHistory, envelope.history)
    .sort((a, b) => (a.completedAt < b.completedAt ? 1 : -1))
    .slice(0, 100);

  return { workspace: mergedWorkspace, history: mergedHistory };
}
