import test from 'node:test';
import assert from 'node:assert/strict';
import { applySyncResolution, computeSyncDiff, hasSyncChanges } from './syncDiff';
import { addSubject, createInitialWorkspace, upsertExam } from './workspaceStore';

test('computeSyncDiff separates local-only, cloud-only, conflicts, and ignores updatedAt noise', () => {
  const base = createInitialWorkspace('2026-12-26T00:00:00.000Z');
  const localWs = structuredClone(base);
  const cloudWs = structuredClone(base);

  // Touch updatedAt on an identical grade -> must NOT be a conflict
  cloudWs.grades[0].updatedAt = '2026-12-26T05:00:00.000Z';

  // Local-only subject
  const lSub = addSubject(localWs, { semesterId: 'sem-1-1', name: 'Local Algorithms' });
  Object.assign(localWs, lSub.ws);

  // Cloud-only subject
  const cSub = addSubject(cloudWs, { semesterId: 'sem-1-2', name: 'Cloud Networks' });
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

  const report = computeSyncDiff(localWs, [], cloudWs, []);
  assert.equal(hasSyncChanges(report), true);
  assert.equal(report.localOnly.length, 1);
  assert.equal(report.localOnly[0].label, 'Local Algorithms');
  assert.equal(report.cloudOnly.length, 1);
  assert.equal(report.cloudOnly[0].label, 'Cloud Networks');
  assert.equal(report.conflicts.length, 1);
  assert.equal(report.conflicts[0].id, 'shared-exam');
  assert.ok(report.inSyncCount >= 13);
});

test('applySyncResolution honors per-item local/cloud choices and bulk defaults', () => {
  const localWs = createInitialWorkspace('2026-12-26T00:00:00.000Z');
  const cloudWs = createInitialWorkspace('2026-12-26T00:00:00.000Z');

  const lSub = addSubject(localWs, { semesterId: 'sem-2-1', name: 'OS Local' });
  const cSub = addSubject(cloudWs, { semesterId: 'sem-2-2', name: 'DB Cloud' });

  const localWithExam = upsertExam(lSub.ws, {
    id: 'conflict-1',
    subjectId: lSub.subject.id,
    kind: 'custom',
    title: 'Keep Local Title',
    subtitle: '',
    recommendedMinutes: 15,
    questionIds: [],
  });
  const cloudWithExam = upsertExam(cSub.ws, {
    id: 'conflict-1',
    subjectId: lSub.subject.id,
    kind: 'custom',
    title: 'Keep Cloud Title',
    subtitle: '',
    recommendedMinutes: 30,
    questionIds: [],
  });

  // Choose cloud for the conflicting exam, local for everything else
  const resolved = applySyncResolution(
    localWithExam,
    [],
    cloudWithExam,
    [],
    {
      'exams:conflict-1': 'cloud',
      [`subjects:${cSub.subject.id}`]: 'local', // drop cloud-only subject
    },
    'local',
  );

  assert.equal(
    resolved.workspace.customExams.find((e) => e.id === 'conflict-1')?.title,
    'Keep Cloud Title',
  );
  assert.ok(resolved.workspace.subjects.some((s) => s.name === 'OS Local'));
  assert.equal(
    resolved.workspace.subjects.some((s) => s.name === 'DB Cloud'),
    false,
  );
});
