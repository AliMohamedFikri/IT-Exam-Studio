import test from 'node:test';
import assert from 'node:assert/strict';
import { ActiveExamSession, Question } from '../types/exam';
import {
  countQuestionStats,
  evaluateExam,
  filterAndOrderQuestionIds,
  formatDuration,
  isActiveSessionValid,
} from './examEngine';

const SAMPLE_QUESTIONS: Question[] = [
  {
    id: 'q1',
    subjectId: 'sub-1',
    chapter: 1,
    topic: 'TCP',
    format: 'mcq',
    category: 'knowledge',
    mindStyle: 'doctor',
    stem: 'Which TCP flag initiates a connection?',
    options: ['ACK', 'SYN', 'FIN', 'RST'],
    correctIndex: 1,
    explanation: 'SYN initiates the three-way handshake.',
  },
  {
    id: 'q2',
    subjectId: 'sub-1',
    chapter: 1,
    topic: 'UDP',
    format: 'tf',
    category: 'misunderstanding',
    mindStyle: 'non-doctor',
    stem: 'UDP guarantees in-order packet delivery.',
    options: ['True', 'False'],
    correctIndex: 1,
    explanation: 'UDP is connectionless and offers no ordering guarantee.',
  },
  {
    id: 'q3',
    subjectId: 'sub-1',
    chapter: 2,
    topic: 'Routing',
    format: 'mcq',
    category: 'conceptual',
    mindStyle: 'doctor',
    stem: 'Which algorithm is used by OSPF?',
    options: ['Bellman-Ford', 'Dijkstra', 'Flooding', 'BGP'],
    correctIndex: 1,
    explanation: 'OSPF computes shortest paths with Dijkstra SPF.',
  },
  {
    id: 'q4',
    subjectId: 'sub-1',
    chapter: 2,
    topic: 'Subnetting',
    format: 'mcq',
    category: 'problem-solving',
    mindStyle: 'non-doctor',
    stem: 'How many usable host addresses are in a /26 IPv4 subnet?',
    options: ['62', '64', '30', '126'],
    correctIndex: 0,
    explanation: '2^(32-26) - 2 = 62 usable host addresses.',
  },
];

const QUESTION_MAP: Record<string, Question> = Object.fromEntries(
  SAMPLE_QUESTIONS.map((q) => [q.id, q]),
);

test('countQuestionStats summarizes formats, mindStyles, categories, and chapters cleanly', () => {
  const stats = countQuestionStats(SAMPLE_QUESTIONS);
  assert.equal(stats.total, 4);
  assert.equal(stats.mcq, 3);
  assert.equal(stats.tf, 1);
  assert.equal(stats.mcqPercent, 75);
  assert.equal(stats.tfPercent, 25);
  assert.equal(stats.doctor, 2);
  assert.equal(stats.nonDoctor, 2);
  assert.equal(stats.byCategory.knowledge, 1);
  assert.equal(stats.byCategory.misunderstanding, 1);
  assert.equal(stats.byCategory.conceptual, 1);
  assert.equal(stats.byCategory['problem-solving'], 1);
  assert.equal(stats.byChapter[1], 2);
  assert.equal(stats.byChapter[2], 2);
});

test('evaluateExam computes exact scores, breakdowns, and missedIds using explicit questionMap', () => {
  const sampleIds = ['q1', 'q2', 'q3', 'q4'];
  const answers: Record<string, number> = {
    q1: 1, // correct
    q2: 0, // incorrect (correct is 1)
    q3: 1, // correct
    // q4 unanswered
  };

  const result = evaluateExam(sampleIds, answers, QUESTION_MAP);
  assert.equal(result.totalQuestions, 4);
  assert.equal(result.answeredCount, 3);
  assert.equal(result.correctCount, 2);
  assert.equal(result.incorrectCount, 1);
  assert.equal(result.unansweredCount, 1);
  assert.equal(result.scorePercent, 50);
  assert.deepEqual(result.missedIds, ['q2', 'q4']);
  assert.deepEqual(
    result.byChapter.map((c) => c.label),
    ['Chapter 1', 'Chapter 2'],
  );
});

test('filterAndOrderQuestionIds filters by mindStyle and preserves membership when shuffled', () => {
  const allIds = SAMPLE_QUESTIONS.map((q) => q.id);
  const docOnly = filterAndOrderQuestionIds(allIds, 'doctor', false, 123, QUESTION_MAP);
  const nonDocOnly = filterAndOrderQuestionIds(allIds, 'non-doctor', false, 123, QUESTION_MAP);
  const shuffled = filterAndOrderQuestionIds(allIds, 'all', true, 42, QUESTION_MAP);

  assert.deepEqual(docOnly, ['q1', 'q3']);
  assert.deepEqual(nonDocOnly, ['q2', 'q4']);
  assert.equal(shuffled.length, 4);
  assert.equal(new Set(shuffled).size, 4);
});

test('formatDuration formats mm:ss and hh:mm:ss cleanly', () => {
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(65), '01:05');
  assert.equal(formatDuration(5400), '1:30:00');
});

test('isActiveSessionValid rejects sessions with missing questions or deleted subjects', () => {
  const baseSession: ActiveExamSession = {
    examId: 'exam-1',
    subjectId: 'sub-1',
    subjectName: 'Networks',
    examTitle: 'Chapter 2',
    examKind: 'chapter',
    mode: 'practice',
    mindFilter: 'all',
    questionIds: ['q1', 'q2'],
    answers: {},
    flaggedIds: [],
    currentIndex: 0,
    startedAt: '2026-12-28T00:00:00.000Z',
    elapsedSeconds: 0,
    timeLimitSeconds: null,
  };

  assert.equal(isActiveSessionValid(baseSession, QUESTION_MAP, new Set(['sub-1'])), true);
  assert.equal(isActiveSessionValid(baseSession, {}, new Set(['sub-1'])), false);
  assert.equal(isActiveSessionValid(baseSession, QUESTION_MAP, new Set(['other-sub'])), false);
  assert.equal(isActiveSessionValid(null, QUESTION_MAP, new Set(['sub-1'])), false);
});
