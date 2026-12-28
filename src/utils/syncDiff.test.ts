import test from 'node:test';
import assert from 'node:assert/strict';
import { applySyncResolution, computeSyncDiff, hasSyncChanges } from './syncDiff';
import { addGrade, addSemester, addSubject, createInitialWorkspace, updateCollegeConfig, updateSubjectGradeConfig, upsertExam } from './workspaceStore';

function createSeededPair() {
  let ws = createInitialWorkspace('2026-12-26T00:00:00.000Z');
  const g = addGrade(ws, 'Grade 4');
  ws = g.ws;
  const s1 = addSemester(ws, g.grade.id, 'Semester 1');
  ws = s1.ws;
  const s2 = addSemester(ws, g.grade.id, 'Semester 2');
  ws = s2.ws;

  return {
    localWs: structuredClone(ws),
    cloudWs: structuredClone(ws),
    gradeId: g.grade.id,
    sem1Id: s1.semester.id,
    sem2Id: s2.semester.id,
  };
}

test('computeSyncDiff separates local-only, cloud-only, conflicts (including collegeConfig), and ignores updatedAt noise', () => {
  const { localWs, cloudWs, sem1Id, sem2Id } = createSeededPair();

  // Touch updatedAt on an identical grade -> must NOT be a conflict
  cloudWs.grades[0].updatedAt = '2026-12-26T05:00:00.000Z';

  // Local-only subject
  const lSub = addSubject(localWs, { semesterId: sem1Id, name: 'Local Algorithms' });
  Object.assign(localWs, lSub.ws);

  // Cloud-only subject
  const cSub = addSubject(cloudWs, { semesterId: sem2Id, name: 'Cloud Networks' });
  Object.assign(cloudWs, cSub.ws);

  // Conflicting exam (same id, different title)
  Object.assign(
    localWs,
    upsertExam(localWs, {
      id: 'shared-exam',
      subjectId: lSub.subject.id,
      kind: 'custom',
      title: 'Local Version',
      subtitle: 'Draft A',
      recommendedMinutes: 20,
      questionIds: [],
    }),
  );
  Object.assign(
    cloudWs,
    upsertExam(cloudWs, {
      id: 'shared-exam',
      subjectId: lSub.subject.id,
      kind: 'custom',
      title: 'Cloud Version',
      subtitle: 'Draft B',
      recommendedMinutes: 45,
      questionIds: [],
    }),
  );

  // Divergent College Settings on cloud
  Object.assign(
    cloudWs,
    updateCollegeConfig(cloudWs, {
      ...cloudWs.collegeConfig,
      finalExamMax: 50,
    }),
  );

  const report = computeSyncDiff(localWs, [], cloudWs, []);
  assert.equal(hasSyncChanges(report), true);
  assert.equal(report.localOnly.length, 1);
  assert.equal(report.localOnly[0].label, 'Local Algorithms');
  assert.equal(report.cloudOnly.length, 1);
  assert.equal(report.cloudOnly[0].label, 'Cloud Networks');
  assert.equal(report.conflicts.length, 2);
  assert.ok(report.conflicts.some((c) => c.key === 'settings:collegeConfig'));
  assert.ok(report.conflicts.some((c) => c.id === 'shared-exam'));
  assert.equal(report.inSyncCount, 3); // 1 grade + 2 semesters
});

test('applySyncResolution honors per-item local/cloud choices for settings, subjects, exams, and gradeConfig', () => {
  const { localWs, cloudWs, sem1Id, sem2Id } = createSeededPair();

  let lWs = addSubject(localWs, { semesterId: sem1Id, name: 'OS Local', creditHours: 3 }).ws;
  const osId = lWs.subjects[0].id;
  lWs = updateSubjectGradeConfig(lWs, osId, (prev) => ({
    gradeConfig: { ...prev, finalEarned: 52 },
  }));

  const cSub = addSubject(cloudWs, { semesterId: sem2Id, name: 'DB Cloud', creditHours: 4 });

  const localWithExam = upsertExam(lWs, {
    id: 'conflict-1',
    subjectId: osId,
    kind: 'custom',
    title: 'Keep Local Title',
    subtitle: '',
    recommendedMinutes: 15,
    questionIds: [],
  });
  const cloudWithExam = upsertExam(
    updateCollegeConfig(cSub.ws, { ...cSub.ws.collegeConfig, finalExamMax: 70 }),
    {
      id: 'conflict-1',
      subjectId: osId,
      kind: 'custom',
      title: 'Keep Cloud Title',
      subtitle: '',
      recommendedMinutes: 30,
      questionIds: [],
    },
  );

  const resolved = applySyncResolution(
    localWithExam,
    [],
    cloudWithExam,
    [],
    {
      'settings:collegeConfig': 'cloud',
      'exams:conflict-1': 'cloud',
      [`subjects:${cSub.subject.id}`]: 'local', // drop cloud-only subject
    },
    'local',
  );

  assert.equal(resolved.workspace.collegeConfig.finalExamMax, 70);
  assert.equal(
    resolved.workspace.customExams.find((e) => e.id === 'conflict-1')?.title,
    'Keep Cloud Title',
  );
  const keptOs = resolved.workspace.subjects.find((s) => s.name === 'OS Local');
  assert.ok(keptOs);
  assert.equal(keptOs.gradeConfig.finalEarned, 52);
  assert.equal(
    resolved.workspace.subjects.some((s) => s.name === 'DB Cloud'),
    false,
  );
});
