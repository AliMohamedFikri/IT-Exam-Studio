import test from 'node:test';
import assert from 'node:assert/strict';
import { ExamAttemptRecord } from '../types/exam';
import {
  buildCloudAttemptPayload,
  buildCloudProfilePayload,
  selectNewHistoryForUpload,
} from './cloudPayload';

function makeAttempt(overrides: Partial<ExamAttemptRecord> = {}): ExamAttemptRecord {
  return {
    id: 'att-100',
    examId: 'nw-chapter-2',
    subjectId: 'subject-nw',
    subjectName: 'Network & Wireless',
    examTitle: 'Chapter 2: Introduction to Mobile Networks',
    examKind: 'chapter',
    chapter: 2,
    mode: 'practice',
    mindFilter: 'all',
    completedAt: '2026-12-28T10:00:00.000Z',
    durationSeconds: 420,
    questionIds: ['nw-ch2-q1', 'nw-ch2-q2'],
    answers: { 'nw-ch2-q1': 1 },
    flaggedIds: ['nw-ch2-q2'],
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
      missedIds: ['nw-ch2-q2'],
    },
    ...overrides,
  };
}

test('selectNewHistoryForUpload skips known cloud IDs and deduplicates repeat attempt IDs', () => {
  const known = new Set(['att-existing-1', 'att-existing-2']);
  const history = [
    makeAttempt({ id: 'att-existing-1' }),
    makeAttempt({ id: 'att-new-1' }),
    makeAttempt({ id: 'att-new-1' }), // duplicate entry in local history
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
  assert.equal(selected.length, 99); // sliced first 100, minus 1 already known
  assert.equal(selected[0].id, 'att-batch-0');
});

test('buildCloudProfilePayload enforces firestore.rules schema bounds and strips undefined/empty photoURL', () => {
  const tooManyExams = Array.from({ length: 65 }, (_, i) => `exam-${i}`);
  const tooManyQuestions = Array.from({ length: 540 }, (_, i) => `q-${i}`);

  const payload = buildCloudProfilePayload(
    'user_123',
    {
      displayName: '   ',
      photoURL: '   ',
      shareScoresOnLeaderboard: true,
      deletedBuiltInExamIds: ['', ...tooManyExams],
      deletedBuiltInQuestionIds: tooManyQuestions,
      lastSyncedAt: 'invalid',
    },
    'bad-iso',
  );

  assert.equal(payload.uid, 'user_123');
  assert.equal(payload.displayName, 'Student');
  assert.equal('photoURL' in payload, false);
  assert.equal(payload.shareScoresOnLeaderboard, true);
  assert.equal(payload.deletedBuiltInExamIds.length, 49);
  assert.equal(payload.deletedBuiltInQuestionIds.length, 500);
  assert.ok(payload.updatedAt.length >= 10 && payload.updatedAt.length <= 40);
  assert.equal(payload.lastSyncedAt, payload.updatedAt);
});

test('buildCloudAttemptPayload sanitizes enums, integer bounds, list sizes, and timestamps', () => {
  const longList = Array.from({ length: 350 }, (_, i) => `q-${i}`);
  const raw = makeAttempt({
    id: 'att/weird:id',
    examId: '',
    examTitle: '   ',
    examKind: 'invalid-kind' as ExamAttemptRecord['examKind'],
    chapter: 99 as ExamAttemptRecord['chapter'], // out of 1..50 rule bound
    finalIndex: 0 as ExamAttemptRecord['finalIndex'], // out of 1..10 rule bound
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
