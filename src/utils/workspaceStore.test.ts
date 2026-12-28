import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addGrade,
  addSemester,
  addSubject,
  applyBackup,
  countSubjectDeleteImpact,
  createBackupEnvelope,
  createInitialWorkspace,
  deleteExam,
  deleteGrade,
  getAllQuestionsMap,
  getExamQuestions,
  getSubjectExams,
  getSubjectPath,
  importExamBundle,
  moveSubject,
  normalizeAttemptHistory,
  parseAndValidateBackup,
  pruneEmptyLegacySeededHierarchy,
  removeQuestionFromExam,
  resetSubjectGradeToCollege,
  resolveActiveSemester,
  setActiveSemester,
  updateCollegeConfig,
  updateSubjectGradeConfig,
  upsertExam,
  upsertQuestion,
} from './workspaceStore';
import { evaluateExam } from './examEngine';
import { computeSubjectGradeStats } from './gradingEngine';

test('createInitialWorkspace starts completely empty (zero seed data) with default College Settings', () => {
  const ws = createInitialWorkspace('2026-12-28T00:00:00.000Z');
  assert.equal(ws.schemaVersion, 2);
  assert.equal(ws.activeSemesterId, undefined);
  assert.equal(ws.grades.length, 0);
  assert.equal(ws.semesters.length, 0);
  assert.equal(ws.subjects.length, 0);
  assert.equal(ws.customQuestions.length, 0);
  assert.equal(ws.customExams.length, 0);
  assert.equal(ws.collegeConfig.finalExamMax, 60);
  assert.equal(ws.collegeConfig.courseworkItems.reduce((a, b) => a + b.maxScore, 0), 40);
  assert.equal('folders' in ws, false);
  assert.equal('notes' in ws, false);
});

test('adding grades, semesters, and subjects auto-inherits College Settings and maintains activeSemester', () => {
  let ws = createInitialWorkspace();
  const g1 = addGrade(ws, 'Grade 4');
  ws = g1.ws;

  const s1 = addSemester(ws, g1.grade.id, 'Semester 1');
  ws = s1.ws;
  assert.equal(ws.activeSemesterId, s1.semester.id);

  const s2 = addSemester(ws, g1.grade.id, 'Semester 2');
  ws = s2.ws;
  assert.equal(resolveActiveSemester(ws)?.id, s1.semester.id);

  ws = setActiveSemester(ws, s2.semester.id);
  assert.equal(resolveActiveSemester(ws)?.id, s2.semester.id);

  const sub = addSubject(ws, {
    semesterId: s1.semester.id,
    name: 'Digital Image Processing',
    code: 'CS 401',
    creditHours: 3,
  });
  ws = sub.ws;

  assert.equal(sub.subject.creditHours, 3);
  assert.equal(sub.subject.gradeConfig.finalMax, 60);
  assert.equal(sub.subject.gradeConfig.courseworkItems.length, 3);
  assert.equal(
    sub.subject.gradeConfig.courseworkItems.reduce((sum, item) => sum + item.maxScore, 0),
    40,
  );
  assert.equal(getSubjectPath(ws, sub.subject.id).semester?.id, s1.semester.id);
});

test('updateCollegeConfig selectively updates ungraded subjects and resetSubjectGradeToCollege restores defaults', () => {
  let ws = createInitialWorkspace();
  const g = addGrade(ws, 'Grade 4');
  ws = g.ws;
  const s = addSemester(ws, g.grade.id, 'Semester 1');
  ws = s.ws;

  const ungraded = addSubject(ws, { semesterId: s.semester.id, name: 'Algorithms' });
  ws = ungraded.ws;
  const graded = addSubject(ws, { semesterId: s.semester.id, name: 'DIP' });
  ws = graded.ws;

  // Give DIP a score so it counts as graded
  ws = updateSubjectGradeConfig(ws, graded.subject.id, (prev) => ({
    gradeConfig: { ...prev, finalEarned: 55 },
  }));

  // Update college config with applyToUngradedSubjects: true
  ws = updateCollegeConfig(
    ws,
    {
      ...ws.collegeConfig,
      finalExamMax: 50,
      defaultCreditHours: 4,
      courseworkItems: [
        { id: 'cw-midterm', label: 'Midterm Exam', maxScore: 20 },
        { id: 'cw-practical', label: 'Practical Exam', maxScore: 30 },
      ],
    },
    { applyToUngradedSubjects: true },
  );

  const updatedUngraded = ws.subjects.find((x) => x.id === ungraded.subject.id)!;
  const preservedGraded = ws.subjects.find((x) => x.id === graded.subject.id)!;
  assert.equal(updatedUngraded.gradeConfig.finalMax, 50);
  assert.equal(updatedUngraded.creditHours, 4);
  assert.equal(updatedUngraded.gradeConfig.courseworkItems.length, 2);
  // Graded subject retains its previous structure until explicitly reset
  assert.equal(preservedGraded.gradeConfig.finalMax, 60);
  assert.equal(preservedGraded.gradeConfig.finalEarned, 55);

  // Explicit reset restores college blueprint
  ws = resetSubjectGradeToCollege(ws, graded.subject.id);
  const resetDip = ws.subjects.find((x) => x.id === graded.subject.id)!;
  assert.equal(resetDip.gradeConfig.finalMax, 50);
  assert.equal(resetDip.gradeConfig.finalEarned, undefined);
  assert.equal(computeSubjectGradeStats(resetDip, ws.collegeConfig).status, 'ungraded');
});

test('moving a subject relocates its semester path and impact counts report exams & questions', () => {
  let ws = createInitialWorkspace();
  const g1 = addGrade(ws, '1st Grade');
  ws = g1.ws;
  const s1 = addSemester(ws, g1.grade.id, 'Semester 1');
  ws = s1.ws;
  const g3 = addGrade(ws, '3rd Grade');
  ws = g3.ws;
  const s32 = addSemester(ws, g3.grade.id, 'Semester 2');
  ws = s32.ws;

  const sub = addSubject(ws, { semesterId: s1.semester.id, name: 'Databases', code: 'IS 102' });
  ws = sub.ws;
  const dbId = sub.subject.id;

  const imported = importExamBundle(ws, {
    subjectId: dbId,
    title: 'DB Midterm',
    subtitle: 'ER Diagrams & Normalization',
    recommendedMinutes: 30,
    questions: [
      {
        id: 'db-q1',
        subjectId: dbId,
        topic: 'Normalization',
        format: 'mcq',
        category: 'conceptual',
        mindStyle: 'doctor',
        stem: 'Which normal form eliminates transitive dependencies?',
        options: ['1NF', '2NF', '3NF', 'BCNF'],
        correctIndex: 2,
        explanation: '3NF removes transitive dependencies of non-prime attributes on candidate keys.',
      },
    ],
  });
  ws = imported.ws;

  const impact = countSubjectDeleteImpact(ws, dbId);
  assert.equal(impact.examCount, 1);
  assert.equal(impact.questionCount, 1);

  ws = moveSubject(ws, dbId, s32.semester.id);
  assert.equal(getSubjectPath(ws, dbId).grade?.name, '3rd Grade');
  assert.equal(getSubjectPath(ws, dbId).semester?.name, 'Semester 2');
});

test('importExamBundle, deleteExam orphan cleanup, and removeQuestionFromExam preserve shared questions', () => {
  let ws = createInitialWorkspace();
  const g = addGrade(ws, '2nd Grade');
  ws = g.ws;
  const s = addSemester(ws, g.grade.id, 'Semester 2');
  ws = s.ws;
  const sub = addSubject(ws, { semesterId: s.semester.id, name: 'Operating Systems', code: 'CS 302' });
  ws = sub.ws;

  ws = upsertQuestion(ws, {
    id: 'os-q1',
    subjectId: sub.subject.id,
    topic: 'Deadlocks',
    format: 'mcq',
    category: 'conceptual',
    mindStyle: 'doctor',
    stem: 'Which Coffman condition is broken by imposing a global ordering on resource locks?',
    options: ['Mutual exclusion', 'Hold and wait', 'No preemption', 'Circular wait'],
    correctIndex: 3,
    explanation: 'A strict lock ordering prevents cycles in the resource allocation graph.',
  });
  ws = upsertQuestion(ws, {
    id: 'os-q2',
    subjectId: sub.subject.id,
    topic: 'Scheduling',
    format: 'tf',
    category: 'misunderstanding',
    mindStyle: 'non-doctor',
    stem: 'Round-robin scheduling minimizes average waiting time compared to SJF.',
    options: ['True', 'False'],
    correctIndex: 1,
    explanation: 'SJF is optimal for minimum average waiting time among non-preemptive policies.',
  });

  ws = upsertExam(ws, {
    id: 'os-midterm',
    subjectId: sub.subject.id,
    kind: 'custom',
    title: 'OS Midterm Check',
    subtitle: 'Deadlocks and Scheduling',
    recommendedMinutes: 15,
    questionIds: ['os-q1', 'os-q2'],
  });
  ws = upsertExam(ws, {
    id: 'os-quiz',
    subjectId: sub.subject.id,
    kind: 'custom',
    title: 'OS Quick Quiz',
    subtitle: 'Shared deadlock question',
    recommendedMinutes: 10,
    questionIds: ['os-q1'],
  });

  assert.equal(getSubjectExams(ws, sub.subject.id).length, 2);
  assert.equal(getExamQuestions(ws, ws.customExams[0]).length, 2);

  const res = evaluateExam(['os-q1', 'os-q2'], { 'os-q1': 3, 'os-q2': 0 }, getAllQuestionsMap(ws));
  assert.equal(res.scorePercent, 50);

  ws = removeQuestionFromExam(ws, 'os-midterm', 'os-q1');
  assert.deepEqual(ws.customExams.find((e) => e.id === 'os-midterm')?.questionIds, ['os-q2']);
  assert.deepEqual(ws.customExams.find((e) => e.id === 'os-quiz')?.questionIds, ['os-q1']);
  assert.ok(ws.customQuestions.some((q) => q.id === 'os-q1'));

  ws = deleteExam(ws, 'os-midterm');
  assert.equal(ws.customQuestions.some((q) => q.id === 'os-q2'), false);
  assert.equal(ws.customQuestions.some((q) => q.id === 'os-q1'), true);
});

test('backup import strips legacy built-in/v1 fields, normalizes grades/GPA configs, and supports merge/replace', () => {
  let ws = createInitialWorkspace();
  const customGrade = addGrade(ws, 'Masters Year 1');
  ws = customGrade.ws;
  const customSem = addSemester(ws, customGrade.grade.id, 'Fall');
  ws = customSem.ws;
  const aiSub = addSubject(ws, { semesterId: customSem.semester.id, name: 'AI Systems', code: 'AI 501' });
  ws = aiSub.ws;

  const envelope = createBackupEnvelope(
    ws,
    normalizeAttemptHistory([
      {
        id: 'att-legacy-1',
        examId: 'exam-1',
        examTitle: 'AI Quiz',
        examKind: 'custom',
        mode: 'practice',
        mindFilter: 'all',
        completedAt: '2026-12-20T10:00:00.000Z',
        durationSeconds: 120,
        questionIds: ['legacy-q1'],
        answers: {},
        flaggedIds: [],
        summary: evaluateExam(['legacy-q1'], {}),
      },
    ]),
  );

  const legacyPayload = {
    ...envelope,
    schemaVersion: 1,
    workspace: {
      ...envelope.workspace,
      folders: [{ id: 'f1', subjectId: aiSub.subject.id, parentFolderId: null, name: 'Lectures', order: 0 }],
      notes: [{ id: 'n1', subjectId: aiSub.subject.id, folderId: 'f1', title: 'Old Note', contentMarkdown: '' }],
      subjects: envelope.workspace.subjects.map((s) => ({ ...s, isBuiltInDip: true })),
      customQuestions: [
        {
          id: 'legacy-q1',
          subjectId: aiSub.subject.id,
          folderId: 'f1',
          topic: 'Search',
          format: 'tf',
          category: 'knowledge',
          mindStyle: 'non-doctor',
          stem: 'A* search is optimal with an admissible heuristic.',
          options: ['True', 'False'],
          correctIndex: 0,
          explanation: 'Admissibility guarantees optimality in tree search.',
        },
      ],
    },
  };

  assert.equal(parseAndValidateBackup('{bad json').ok, false);
  assert.equal(parseAndValidateBackup('{}').ok, false);

  const parsed = parseAndValidateBackup(JSON.stringify(legacyPayload));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.envelope?.schemaVersion, 2);
  assert.equal('folders' in (parsed.envelope!.workspace as unknown as Record<string, unknown>), false);
  assert.equal('notes' in (parsed.envelope!.workspace as unknown as Record<string, unknown>), false);
  assert.equal(
    'isBuiltInDip' in (parsed.envelope!.workspace.subjects[0] as unknown as Record<string, unknown>),
    false,
  );
  assert.equal(
    'folderId' in (parsed.envelope!.workspace.customQuestions[0] as unknown as Record<string, unknown>),
    false,
  );

  const fresh = createInitialWorkspace();
  const merged = applyBackup(fresh, [], parsed.envelope!, 'merge');
  assert.ok(merged.workspace.subjects.some((s) => s.name === 'AI Systems'));
  assert.equal(merged.history.length, 1);

  const replaced = applyBackup(fresh, [], parsed.envelope!, 'replace');
  assert.equal(replaced.workspace.grades.length, 1);

  const afterDelGrade = deleteGrade(replaced.workspace, customGrade.grade.id);
  assert.equal(afterDelGrade.subjects.some((s) => s.name === 'AI Systems'), false);
});

test('pruneEmptyLegacySeededHierarchy removes only empty seeded Grade 1–4 / Sem 1–2 shells and keeps populated or custom grades', () => {
  const base = createInitialWorkspace('2026-12-28T00:00:00.000Z');
  const seededWs = {
    ...base,
    activeSemesterId: 'sem-1-1',
    grades: [
      { id: 'grade-1', name: '1st Grade', order: 0 },
      { id: 'grade-2', name: '2nd Grade', order: 1 },
      { id: 'grade-3', name: '3rd Grade', order: 2 },
      { id: 'grade-4', name: '4th Grade', order: 3 },
      { id: 'grade-custom-1', name: 'Masters', order: 4 },
    ],
    semesters: [
      { id: 'sem-1-1', gradeId: 'grade-1', name: 'Semester 1', order: 0 },
      { id: 'sem-1-2', gradeId: 'grade-1', name: 'Semester 2', order: 1 },
      { id: 'sem-2-1', gradeId: 'grade-2', name: 'Semester 1', order: 0 },
      { id: 'sem-2-2', gradeId: 'grade-2', name: 'Semester 2', order: 1 },
      { id: 'sem-3-1', gradeId: 'grade-3', name: 'Semester 1', order: 0 },
      { id: 'sem-3-2', gradeId: 'grade-3', name: 'Semester 2', order: 1 },
      { id: 'sem-4-1', gradeId: 'grade-4', name: 'Semester 1', order: 0 },
      { id: 'sem-4-2', gradeId: 'grade-4', name: 'Semester 2', order: 1 },
    ],
  };

  // All 4 seeded grades empty -> removed, custom empty grade stays untouched
  const allEmpty = pruneEmptyLegacySeededHierarchy(seededWs);
  assert.deepEqual(allEmpty.removedGradeIds, ['grade-1', 'grade-2', 'grade-3', 'grade-4']);
  assert.equal(allEmpty.removedSemesterIds.length, 8);
  assert.deepEqual(
    allEmpty.ws.grades.map((g) => g.id),
    ['grade-custom-1'],
  );
  assert.equal(allEmpty.ws.activeSemesterId, undefined);

  // Add a real subject to sem-4-1 -> grade-4 & sem-4-1 must survive, others pruned
  const withSubject = addSubject(seededWs, {
    semesterId: 'sem-4-1',
    name: 'Computer Vision',
    code: 'CS 402',
  }).ws;
  const partial = pruneEmptyLegacySeededHierarchy(withSubject);
  assert.deepEqual(partial.removedGradeIds, ['grade-1', 'grade-2', 'grade-3']);
  assert.deepEqual(partial.removedSemesterIds, [
    'sem-1-1',
    'sem-1-2',
    'sem-2-1',
    'sem-2-2',
    'sem-3-1',
    'sem-3-2',
    'sem-4-2',
  ]);
  assert.deepEqual(
    partial.ws.grades.map((g) => g.id),
    ['grade-4', 'grade-custom-1'],
  );
  assert.deepEqual(
    partial.ws.semesters.map((s) => s.id),
    ['sem-4-1'],
  );
  assert.equal(partial.ws.activeSemesterId, 'sem-4-1');
  assert.equal(partial.ws.subjects.length, 1);
});

