import test from 'node:test';
import assert from 'node:assert/strict';
import { ExamAttemptRecord } from '../types/exam';
import {
  boundedOptionalChapter,
  buildCloudAttemptPayload,
  buildCloudProfilePayload,
  sanitizeCollegeConfig,
  sanitizeSubjectGradeConfig,
  selectNewHistoryForUpload,
} from './cloudPayload';
import { createDefaultCollegeConfig } from './gradingEngine';

function makeAttempt(overrides: Partial<ExamAttemptRecord> = {}): ExamAttemptRecord {
  return {
    id: 'att-100',
    examId: 'exam-custom-2',
    subjectId: 'subject-1',
    subjectName: 'Computer Networks',
    examTitle: 'Chapter 2 Quiz',
    examKind: 'custom',
    chapter: 2,
    mode: 'practice',
    mindFilter: 'all',
    completedAt: '2026-12-28T10:00:00.000Z',
    durationSeconds: 420,
    questionIds: ['q1', 'q2'],
    answers: { q1: 1 },
    flaggedIds: ['q2'],
    summary: {
      totalQuestions: 2,
      answeredCount: 1,
      correctCount: 1,
      incorrectCount: 0,
      unansweredCount: 1,
      scorePercent: 50,
      byFormat: [],
      byMindStyle: [],
      byCategory: [],
      byChapter: [],
      missedIds: ['q2'],
    },
    ...overrides,
  };
}

test('selectNewHistoryForUpload skips known cloud IDs and deduplicates repeat attempt IDs', () => {
  const known = new Set(['att-existing-1', 'att-existing-2']);
  const history = [
    makeAttempt({ id: 'att-existing-1' }),
    makeAttempt({ id: 'att-new-1' }),
    makeAttempt({ id: 'att-new-1' }),
    makeAttempt({ id: 'att-existing-2' }),
    makeAttempt({ id: 'att-new-2' }),
  ];

  const selected = selectNewHistoryForUpload(history, known);
  assert.deepEqual(
    selected.map((h) => h.id),
    ['att-new-1', 'att-new-2'],
  );
});

test('selectNewHistoryForUpload caps candidates to 100 attempts and sanitizes IDs before matching', () => {
  const known = new Set(['att-with-spaces']);
  const history = [
    makeAttempt({ id: 'att/with/spaces' }),
    ...Array.from({ length: 120 }, (_, i) => makeAttempt({ id: `att-batch-${i}` })),
  ];

  const selected = selectNewHistoryForUpload(history, known);
  assert.equal(selected.length, 99);
  assert.equal(selected[0].id, 'att-batch-0');
});

test('buildCloudProfilePayload persists activeSemesterId & collegeConfig without leaderboard fields', () => {
  const defaultCollege = createDefaultCollegeConfig('2026-12-28T00:00:00.000Z');
  const payload = buildCloudProfilePayload(
    'user_123',
    {
      displayName: '   ',
      photoURL: '   ',
      activeSemesterId: 'sem/4/1',
      collegeConfig: defaultCollege,
      lastSyncedAt: 'invalid',
    },
    'bad-iso',
  );

  assert.equal(payload.uid, 'user_123');
  assert.equal(payload.displayName, 'Student');
  assert.equal('photoURL' in payload, false);
  assert.equal('shareScoresOnLeaderboard' in payload, false);
  assert.equal('deletedBuiltInExamIds' in payload, false);
  assert.equal(payload.activeSemesterId, 'sem-4-1');
  assert.equal(payload.collegeConfig?.finalExamMax, 60);
  assert.equal(payload.collegeConfig?.courseworkItems.length, 3);
  assert.ok(payload.updatedAt.length >= 10 && payload.updatedAt.length <= 40);
  assert.equal(payload.lastSyncedAt, payload.updatedAt);
});

test('sanitizeCollegeConfig & sanitizeSubjectGradeConfig strip undefined scores and preserve bonusItems & cap cleanly for Firestore', () => {
  const college = sanitizeCollegeConfig(createDefaultCollegeConfig(), '2026-12-28T00:00:00.000Z');
  const gradeCfg = sanitizeSubjectGradeConfig(
    {
      finalExamLabel: 'Final Exam',
      finalMax: 60,
      finalEarned: 56,
      courseworkMaxCap: 40,
      courseworkItems: [
        { id: 'cw-midterm', label: 'Midterm Exam', maxScore: 15, earnedScore: 14 },
        { id: 'cw-oral', label: 'Oral Exam', maxScore: 10, earnedScore: undefined },
      ],
      bonusItems: [
        { id: 'bonus/1', label: '2 Assignments bonus', score: 2 },
        { id: 'bonus/2', label: 'Midterm bonus', score: 3, targetItemId: 'cw-midterm' },
        { id: 'bonus/3', label: 'Stale target bonus', score: 1, targetItemId: 'cw/deleted' },
      ],
    },
    college,
    '2026-12-28T00:00:00.000Z',
  );

  assert.equal(gradeCfg.finalEarned, 56);
  assert.equal(gradeCfg.courseworkMaxCap, 40);
  assert.equal(gradeCfg.courseworkItems[0].earnedScore, 14);
  assert.equal('earnedScore' in gradeCfg.courseworkItems[1], false);
  assert.deepEqual(gradeCfg.bonusItems, [
    { id: 'bonus-1', label: '2 Assignments bonus', score: 2 },
    { id: 'bonus-2', label: 'Midterm bonus', score: 3, targetItemId: 'cw-midterm' },
    { id: 'bonus-3', label: 'Stale target bonus', score: 1 },
  ]);
  assert.equal('targetItemId' in (gradeCfg.bonusItems?.[0] ?? {}), false);
  assert.equal('targetItemId' in (gradeCfg.bonusItems?.[2] ?? {}), false);
});

test('buildCloudAttemptPayload sanitizes enums, integer bounds, list sizes, and timestamps', () => {
  const longList = Array.from({ length: 350 }, (_, i) => `q-${i}`);
  const raw = makeAttempt({
    id: 'att/weird:id',
    examId: '',
    examTitle: '   ',
    examKind: 'invalid-kind' as ExamAttemptRecord['examKind'],
    chapter: 99 as ExamAttemptRecord['chapter'],
    finalIndex: 0 as ExamAttemptRecord['finalIndex'],
    mode: 'cheat' as ExamAttemptRecord['mode'],
    mindFilter: 'other' as ExamAttemptRecord['mindFilter'],
    completedAt: 'short',
    durationSeconds: 999999,
    questionIds: longList,
    flaggedIds: longList,
  });

  const payload = buildCloudAttemptPayload('uid-1', raw, '2026-12-28T12:00:00.000Z');

  assert.equal(payload.id, 'att-weird-id');
  assert.equal(payload.ownerUid, 'uid-1');
  assert.equal(payload.examId, 'exam');
  assert.equal(payload.examTitle, 'Exam');
  assert.equal(payload.examKind, 'custom');
  assert.equal('chapter' in payload, false);
  assert.equal('finalIndex' in payload, false);
  assert.equal(payload.mode, 'practice');
  assert.equal(payload.mindFilter, 'all');
  assert.equal(payload.completedAt, '2026-12-28T12:00:00.000Z');
  assert.equal(payload.durationSeconds, 86400);
  assert.equal(payload.questionIds.length, 300);
  assert.equal(payload.flaggedIds.length, 300);
});

test('boundedOptionalChapter and buildCloudAttemptPayload preserve decimal chapters like 2.1 and 3.1', () => {
  assert.equal(boundedOptionalChapter(1), 1);
  assert.equal(boundedOptionalChapter(2.1), 2.1);
  assert.equal(boundedOptionalChapter(3.1), 3.1);
  assert.equal(boundedOptionalChapter(0.9), undefined);
  assert.equal(boundedOptionalChapter(50.1), undefined);
  assert.equal(boundedOptionalChapter(NaN), undefined);

  const attempt21 = makeAttempt({ chapter: 2.1, examId: 'exam-nw-ch2-1' });
  const payload21 = buildCloudAttemptPayload('uid-1', attempt21, '2026-12-28T12:00:00.000Z');
  assert.equal(payload21.chapter, 2.1);

  const attempt31 = makeAttempt({ chapter: 3.1, examId: 'exam-nw-ch3-1', finalIndex: 2.6 as unknown as ExamAttemptRecord['finalIndex'] });
  const payload31 = buildCloudAttemptPayload('uid-1', attempt31, '2026-12-28T12:00:00.000Z');
  assert.equal(payload31.chapter, 3.1);
  assert.equal(payload31.finalIndex, 3);
});
