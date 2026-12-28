import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DIP_SUBJECT_ID,
  GRADE_4_ID,
  GRADE_4_SEM_1_ID,
  NW_SUBJECT_ID,
  addGrade,
  addSemester,
  addSubject,
  applyBackup,
  cloneGlobalPoolToWorkspace,
  countSubjectDeleteImpact,
  createBackupEnvelope,
  createInitialWorkspace,
  deleteExam,
  deleteGrade,
  ensureNetworkWirelessSeed,
  getAllQuestionsMap,
  getExamQuestions,
  getSemestersByGrade,
  getSubjectExams,
  getSubjectPath,
  getSubjectQuestions,
  importExamBundle,
  migrateLegacyHistory,
  moveSubject,
  parseAndValidateBackup,
  removeQuestionFromExam,
  resetAllBuiltInSeeds,
  resetDipSeed,
  upsertExam,
  upsertExamWithQuestions,
  upsertQuestion,
} from './workspaceStore';
import {
  NW_ALL_QUESTIONS,
  NW_CHAPTER_EXAMS,
  NW_QUESTIONS_BY_CHAPTER,
} from '../data/networkWireless';
import { evaluateExam } from './examEngine';

test('initial workspace seeds 4 grades x 2 semesters with DIP at 4th Grade Semester 1 (exam-only v2)', () => {
  const ws = createInitialWorkspace('2026-12-26T00:00:00.000Z');
  assert.equal(ws.schemaVersion, 2);
  assert.equal(ws.grades.length, 4);
  assert.equal(ws.semesters.length, 8);
  for (const g of ws.grades) {
    assert.equal(getSemestersByGrade(ws, g.id).length, 2);
  }

  const dipPath = getSubjectPath(ws, DIP_SUBJECT_ID);
  assert.equal(dipPath.grade?.id, GRADE_4_ID);
  assert.equal(dipPath.grade?.name, '4th Grade');
  assert.equal(dipPath.semester?.id, GRADE_4_SEM_1_ID);
  assert.equal(dipPath.semester?.name, 'Semester 1');
  assert.equal(dipPath.subject?.isBuiltInDip, true);

  assert.equal(getSubjectQuestions(ws, DIP_SUBJECT_ID).length, 420);
  assert.equal(getSubjectExams(ws, DIP_SUBJECT_ID).length, 10);
  assert.equal('folders' in ws, false);
  assert.equal('notes' in ws, false);
});

test('moving a subject relocates its semester path and impact counts report exams & questions', () => {
  let ws = createInitialWorkspace();
  const sub = addSubject(ws, { semesterId: 'sem-1-1', name: 'Databases', code: 'IS 102' });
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

  ws = moveSubject(ws, dbId, 'sem-3-2');
  assert.equal(getSubjectPath(ws, dbId).grade?.name, '3rd Grade');
  assert.equal(getSubjectPath(ws, dbId).semester?.name, 'Semester 2');
});

test('built-in DIP exam edits use examOverrides reversibly and resetDipSeed restores everything', () => {
  let ws = createInitialWorkspace();
  const dipExams = getSubjectExams(ws, DIP_SUBJECT_ID);
  const ch2 = dipExams.find((e) => e.id === 'chapter-2')!;
  assert.equal(getExamQuestions(ws, ch2).length, 60);

  // Edit built-in DIP exam title + first question
  const firstQ = getExamQuestions(ws, ch2)[0];
  ws = upsertExamWithQuestions(
    ws,
    { ...ch2, title: 'Chapter 2 (Edited)' },
    [{ ...firstQ, stem: 'Updated Chapter 2 question stem for verification?' }],
  );

  const afterEdit = getSubjectExams(ws, DIP_SUBJECT_ID).find((e) => e.id === 'chapter-2')!;
  assert.equal(afterEdit.title, 'Chapter 2 (Edited)');
  assert.equal(getExamQuestions(ws, afterEdit)[0].stem, 'Updated Chapter 2 question stem for verification?');

  // Delete built-in DIP exam reversibly
  ws = deleteExam(ws, 'chapter-2');
  assert.equal(getSubjectExams(ws, DIP_SUBJECT_ID).length, 9);

  // Reset restores all 10 exams and 420 questions cleanly
  ws = resetDipSeed(ws);
  const restored = getSubjectExams(ws, DIP_SUBJECT_ID);
  assert.equal(restored.length, 10);
  assert.equal(getSubjectQuestions(ws, DIP_SUBJECT_ID).length, 420);
  assert.equal(restored.find((e) => e.id === 'chapter-2')?.title, ch2.title);
});

test('importExamBundle, deleteExam orphan cleanup, and removeQuestionFromExam preserve shared questions', () => {
  let ws = createInitialWorkspace();
  const sub = addSubject(ws, { semesterId: 'sem-2-2', name: 'Operating Systems', code: 'CS 302' });
  ws = sub.ws;

  // Create two questions shared across two custom exams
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

  // Evaluate exam through examEngine
  const res = evaluateExam(['os-q1', 'os-q2'], { 'os-q1': 3, 'os-q2': 0 }, getAllQuestionsMap(ws));
  assert.equal(res.scorePercent, 50);

  // Removing shared os-q1 from os-midterm must NOT remove os-q1 from os-quiz
  ws = removeQuestionFromExam(ws, 'os-midterm', 'os-q1');
  assert.deepEqual(ws.customExams.find((e) => e.id === 'os-midterm')?.questionIds, ['os-q2']);
  assert.deepEqual(ws.customExams.find((e) => e.id === 'os-quiz')?.questionIds, ['os-q1']);
  assert.ok(ws.customQuestions.some((q) => q.id === 'os-q1'));

  // Deleting os-midterm garbage-collects unreferenced os-q2 while keeping os-q1
  ws = deleteExam(ws, 'os-midterm');
  assert.equal(ws.customQuestions.some((q) => q.id === 'os-q2'), false);
  assert.equal(ws.customQuestions.some((q) => q.id === 'os-q1'), true);
});

test('cloneGlobalPoolToWorkspace creates independent editable copies with fresh IDs', () => {
  const ws = createInitialWorkspace();
  const result = cloneGlobalPoolToWorkspace(
    ws,
    {
      id: 'pool-net-1',
      authorUid: 'user-a',
      authorName: 'Alex',
      kind: 'subject',
      title: 'Computer Networks',
      subjectName: 'Computer Networks',
      gradeTag: '3rd Grade',
      description: 'Shared practice set',
      examCount: 1,
      questionCount: 1,
      mcqCount: 1,
      tfCount: 0,
      examsSummary: [
        {
          title: 'Midterm 1',
          subtitle: 'OSI & TCP/IP',
          recommendedMinutes: 20,
          questionIds: ['orig-q1'],
        },
      ],
      createdAt: '2026-12-26T00:00:00.000Z',
      updatedAt: '2026-12-26T00:00:00.000Z',
    },
    [
      {
        id: 'orig-q1',
        subjectId: 'orig-sub',
        topic: 'Transport Layer',
        format: 'mcq',
        category: 'knowledge',
        mindStyle: 'doctor',
        stem: 'Which protocol provides reliable, ordered byte-stream delivery?',
        options: ['UDP', 'TCP', 'IP', 'ICMP'],
        correctIndex: 1,
        explanation: 'TCP uses sequence numbers, ACKs, and retransmission.',
      },
    ],
    {
      semesterId: 'sem-3-1',
      newSubjectName: 'Networks (Copied)',
    },
  );

  assert.equal(result.createdExamsCount, 1);
  const copiedSub = result.ws.subjects.find((s) => s.id === result.subjectId);
  assert.equal(copiedSub?.name, 'Networks (Copied)');
  assert.equal(copiedSub?.semesterId, 'sem-3-1');

  const copiedExam = getSubjectExams(result.ws, result.subjectId)[0];
  assert.equal(copiedExam.title, 'Midterm 1');
  assert.notEqual(copiedExam.questionIds[0], 'orig-q1');
  assert.equal(getExamQuestions(result.ws, copiedExam)[0].stem.includes('reliable, ordered'), true);
});

test('backup import silently strips legacy v1 folders/notes/folderId and validates merge/replace', () => {
  let ws = createInitialWorkspace();
  const customGrade = addGrade(ws, 'Masters Year 1');
  ws = customGrade.ws;
  const customSem = addSemester(ws, customGrade.grade.id, 'Fall');
  ws = customSem.ws;
  const aiSub = addSubject(ws, { semesterId: customSem.semester.id, name: 'AI Systems', code: 'AI 501' });
  ws = aiSub.ws;

  const envelope = createBackupEnvelope(
    ws,
    migrateLegacyHistory([
      {
        id: 'att-legacy-1',
        examId: 'chapter-2',
        examTitle: 'Chapter 2',
        examKind: 'chapter',
        mode: 'practice',
        mindFilter: 'all',
        completedAt: '2026-12-20T10:00:00.000Z',
        durationSeconds: 120,
        questionIds: ['ch2-02'],
        answers: {},
        flaggedIds: [],
        summary: evaluateExam(['ch2-02'], {}),
      },
    ]),
  );

  // Inject legacy v1 fields to verify backward-compatible migration
  const legacyPayload = {
    ...envelope,
    schemaVersion: 1,
    workspace: {
      ...envelope.workspace,
      folders: [{ id: 'f1', subjectId: DIP_SUBJECT_ID, parentFolderId: null, name: 'Lectures', order: 0 }],
      notes: [{ id: 'n1', subjectId: DIP_SUBJECT_ID, folderId: 'f1', title: 'Old Note', contentMarkdown: '' }],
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
    'folderId' in (parsed.envelope!.workspace.customQuestions[0] as unknown as Record<string, unknown>),
    false,
  );

  const fresh = createInitialWorkspace();
  const merged = applyBackup(fresh, [], parsed.envelope!, 'merge');
  assert.ok(merged.workspace.subjects.some((s) => s.name === 'AI Systems'));
  assert.equal(merged.history.length, 1);

  const replaced = applyBackup(fresh, [], parsed.envelope!, 'replace');
  assert.equal(replaced.workspace.grades.length, 5);

  const afterDelGrade = deleteGrade(replaced.workspace, customGrade.grade.id);
  assert.equal(afterDelGrade.subjects.some((s) => s.name === 'AI Systems'), false);
});

test('Network & Wireless (IT306) seeds at Grade 4 Semester 1 with 225 validated MCQs across Ch 2-5 and 0 finals', () => {
  const ws = createInitialWorkspace('2026-12-28T00:00:00.000Z');
  const nwPath = getSubjectPath(ws, NW_SUBJECT_ID);
  assert.equal(nwPath.grade?.id, GRADE_4_ID);
  assert.equal(nwPath.grade?.name, '4th Grade');
  assert.equal(nwPath.semester?.id, GRADE_4_SEM_1_ID);
  assert.equal(nwPath.semester?.name, 'Semester 1');
  assert.equal(nwPath.subject?.name, 'Network & Wireless');
  assert.equal(nwPath.subject?.code, 'IT306');

  const nwQuestions = getSubjectQuestions(ws, NW_SUBJECT_ID);
  assert.equal(nwQuestions.length, 225);
  assert.equal(NW_ALL_QUESTIONS.length, 225);
  assert.equal(NW_QUESTIONS_BY_CHAPTER[2]?.length, 75);
  assert.equal(NW_QUESTIONS_BY_CHAPTER[3]?.length, 50);
  assert.equal(NW_QUESTIONS_BY_CHAPTER[4]?.length, 50);
  assert.equal(NW_QUESTIONS_BY_CHAPTER[5]?.length, 50);
  assert.equal(Object.keys(getAllQuestionsMap(ws)).length, 645);

  const nwExams = getSubjectExams(ws, NW_SUBJECT_ID);
  assert.equal(nwExams.length, 4);
  assert.equal(nwExams.filter((e) => e.kind === 'final').length, 0);
  assert.deepEqual(
    nwExams.map((e) => e.id),
    ['nw-chapter-2', 'nw-chapter-3', 'nw-chapter-4', 'nw-chapter-5'],
  );
  assert.equal(NW_CHAPTER_EXAMS.length, 4);

  const validIds = new Set<string>();
  const validCategories = new Set(['knowledge', 'conceptual', 'misunderstanding', 'problem-solving']);
  for (const q of nwQuestions) {
    assert.match(q.id, /^[a-zA-Z0-9_-]{1,128}$/);
    assert.equal(validIds.has(q.id), false, `Duplicate ID: ${q.id}`);
    validIds.add(q.id);
    assert.equal(q.subjectId, NW_SUBJECT_ID);
    assert.equal(q.format, 'mcq');
    assert.equal(q.options.length, 4);
    for (const opt of q.options) {
      assert.ok(opt.trim().length > 0, `Empty option in ${q.id}`);
    }
    assert.ok(q.correctIndex >= 0 && q.correctIndex <= 3, `Invalid correctIndex in ${q.id}`);
    assert.ok(q.stem.trim().length >= 1 && q.stem.length <= 2000, `Invalid stem length in ${q.id}`);
    assert.ok(q.topic.trim().length >= 1 && q.topic.length <= 160, `Invalid topic length in ${q.id}`);
    assert.ok(q.explanation.trim().length >= 1 && q.explanation.length <= 2500, `Invalid explanation in ${q.id}`);
    if (q.examTip) {
      assert.ok(q.examTip.length <= 500, `examTip too long in ${q.id}`);
    }
    assert.ok(validCategories.has(q.category), `Invalid category in ${q.id}`);
  }
});

test('ensureNetworkWirelessSeed adds IT306 non-destructively to legacy workspaces and is idempotent', () => {
  let legacyWs = createInitialWorkspace();
  legacyWs = {
    ...legacyWs,
    subjects: legacyWs.subjects.filter((s) => s.id !== NW_SUBJECT_ID),
  };
  const customSub = addSubject(legacyWs, {
    semesterId: GRADE_4_SEM_1_ID,
    name: 'Cloud Security',
    code: 'CS 409',
  });
  legacyWs = customSub.ws;
  legacyWs = importExamBundle(legacyWs, {
    subjectId: customSub.subject.id,
    title: 'Security Quiz',
    subtitle: 'IAM & Zero Trust',
    recommendedMinutes: 20,
    questions: [
      {
        id: 'sec-q1',
        subjectId: customSub.subject.id,
        topic: 'IAM',
        format: 'mcq',
        category: 'knowledge',
        mindStyle: 'doctor',
        stem: 'Which principle limits access rights to only what is necessary?',
        options: ['Defense in depth', 'Least privilege', 'Fail open', 'Implicit trust'],
        correctIndex: 1,
        explanation: 'Least privilege restricts permissions to the minimum needed.',
      },
    ],
  }).ws;

  const firstSeed = ensureNetworkWirelessSeed(legacyWs, '2026-12-28T01:00:00.000Z');
  assert.equal(firstSeed.added, true);
  assert.ok(firstSeed.ws.subjects.some((s) => s.id === NW_SUBJECT_ID && s.code === 'IT306'));
  assert.ok(firstSeed.ws.subjects.some((s) => s.id === customSub.subject.id && s.name === 'Cloud Security'));
  assert.equal(firstSeed.ws.customExams.length, 1);
  assert.equal(firstSeed.ws.customQuestions.length, 1);

  const secondSeed = ensureNetworkWirelessSeed(firstSeed.ws);
  assert.equal(secondSeed.added, false);
  assert.equal(secondSeed.ws.subjects.filter((s) => s.id === NW_SUBJECT_ID).length, 1);
});

test('Network & Wireless overrides route to NW_SUBJECT_ID, delete/resetAllBuiltInSeeds restore, and evaluateExam maps NW chapter labels', () => {
  let ws = createInitialWorkspace();
  const ch2 = getSubjectExams(ws, NW_SUBJECT_ID).find((e) => e.id === 'nw-chapter-2')!;
  const firstQ = getExamQuestions(ws, ch2)[0];

  ws = upsertExamWithQuestions(
    ws,
    { ...ch2, title: 'Ch 2 Mobile Networks (Custom)' },
    [{ ...firstQ, stem: 'Edited NW Ch 2 stem?' }],
  );

  const editedExam = getSubjectExams(ws, NW_SUBJECT_ID).find((e) => e.id === 'nw-chapter-2')!;
  assert.equal(editedExam.subjectId, NW_SUBJECT_ID);
  assert.equal(editedExam.title, 'Ch 2 Mobile Networks (Custom)');
  assert.equal(getExamQuestions(ws, editedExam)[0].subjectId, NW_SUBJECT_ID);
  assert.equal(getExamQuestions(ws, editedExam)[0].stem, 'Edited NW Ch 2 stem?');

  ws = deleteExam(ws, 'nw-chapter-2');
  assert.equal(getSubjectExams(ws, NW_SUBJECT_ID).length, 3);

  ws = resetAllBuiltInSeeds(ws);
  assert.equal(getSubjectExams(ws, NW_SUBJECT_ID).length, 4);
  assert.equal(getSubjectQuestions(ws, NW_SUBJECT_ID).length, 225);
  assert.equal(getSubjectExams(ws, DIP_SUBJECT_ID).length, 10);

  const qMap = getAllQuestionsMap(ws);
  const evaluation = evaluateExam(['nw-ch2-q01', 'nw-ch4-q01'], { 'nw-ch2-q01': 1, 'nw-ch4-q01': 0 }, qMap);
  assert.deepEqual(
    evaluation.byChapter.map((c) => c.label),
    ['Ch 2: Mobile Networks', 'Ch 4: LTE & 5G'],
  );
  assert.equal(evaluation.correctCount, 1);
  assert.equal(evaluation.scorePercent, 50);
});

