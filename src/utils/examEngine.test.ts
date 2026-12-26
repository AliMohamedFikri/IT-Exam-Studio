import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_QUESTIONS,
  CHAPTER_ORDER,
  QUESTIONS_BY_CHAPTER,
  QUESTIONS_BY_ID,
} from '../data/chapters';
import {
  CHAPTER_EXAMS,
  FINAL_EXAMS,
  countQuestionStats,
  evaluateExam,
  filterAndOrderQuestionIds,
  formatDuration,
} from './examEngine';

test('total question bank contains 420 unique valid questions', () => {
  assert.equal(ALL_QUESTIONS.length, 420);

  const ids = new Set<string>();
  const stems = new Set<string>();

  for (const q of ALL_QUESTIONS) {
    assert.ok(!ids.has(q.id), `Duplicate ID: ${q.id}`);
    ids.add(q.id);

    const normalizedStem = q.stem.trim().toLowerCase();
    assert.ok(!stems.has(normalizedStem), `Duplicate stem in ${q.id}`);
    stems.add(normalizedStem);

    assert.ok(q.stem.length >= 15, `Stem too short in ${q.id}`);
    assert.ok(q.explanation.length >= 15, `Explanation too short in ${q.id}`);
    assert.ok(q.topic.length >= 2, `Topic missing in ${q.id}`);
    assert.ok(
      q.mindStyle === 'doctor' || q.mindStyle === 'non-doctor',
      `Invalid mindStyle in ${q.id}: ${String(q.mindStyle)}`,
    );

    if (q.format === 'mcq') {
      assert.equal(q.options.length, 4, `MCQ must have 4 options in ${q.id}`);
      assert.ok(
        q.correctIndex >= 0 && q.correctIndex <= 3,
        `Invalid MCQ correctIndex in ${q.id}`,
      );
      const uniqueOpts = new Set(q.options.map((o) => o.trim()));
      assert.equal(uniqueOpts.size, 4, `Duplicate MCQ option text in ${q.id}`);
    } else {
      assert.equal(q.format, 'tf');
      assert.deepEqual(q.options, ['True', 'False'], `T/F options mismatch in ${q.id}`);
      assert.ok(q.correctIndex === 0 || q.correctIndex === 1, `Invalid T/F correctIndex in ${q.id}`);
    }
  }
});

test('every chapter exam has exact 60 Q, 85% MCQ / 15% T/F, 50/50 mind split, and 15 per cognitive type', () => {
  assert.deepEqual(CHAPTER_ORDER, [2, 3, 4, 5, 6, 8, 10]);
  assert.equal(CHAPTER_EXAMS.length, 7);

  for (const ch of CHAPTER_ORDER) {
    const qs = QUESTIONS_BY_CHAPTER[ch];
    const stats = countQuestionStats(qs);

    assert.equal(stats.total, 60, `Ch ${ch} total != 60`);
    assert.equal(stats.mcq, 51, `Ch ${ch} MCQ != 51 (85%)`);
    assert.equal(stats.tf, 9, `Ch ${ch} T/F != 9 (15%)`);
    assert.equal(stats.mcqPercent, 85, `Ch ${ch} MCQ% != 85`);
    assert.equal(stats.tfPercent, 15, `Ch ${ch} T/F% != 15`);
    assert.equal(stats.doctor, 30, `Ch ${ch} doctor != 30 (50%)`);
    assert.equal(stats.nonDoctor, 30, `Ch ${ch} non-doctor != 30 (50%)`);

    assert.equal(stats.byCategory.knowledge, 15, `Ch ${ch} knowledge != 15`);
    assert.equal(stats.byCategory.misunderstanding, 15, `Ch ${ch} misunderstanding != 15`);
    assert.equal(stats.byCategory.conceptual, 15, `Ch ${ch} conceptual != 15`);
    assert.equal(stats.byCategory['problem-solving'], 15, `Ch ${ch} problem-solving != 15`);
  }
});

test('all 3 final module exams are disjoint, 90 questions each, balanced across chapters, ~85% MCQ / 15% T/F, and 50/50 mind split', () => {
  assert.equal(FINAL_EXAMS.length, 3);
  const seenAcrossFinals = new Set<string>();

  for (const finalExam of FINAL_EXAMS) {
    assert.equal(finalExam.questionIds.length, 90, `${finalExam.id} length != 90`);

    const qs = finalExam.questionIds.map((id) => {
      assert.ok(!seenAcrossFinals.has(id), `Question ${id} repeated across finals!`);
      seenAcrossFinals.add(id);
      const found = QUESTIONS_BY_ID[id];
      assert.ok(found, `Missing question ${id}`);
      return found;
    });

    const stats = countQuestionStats(qs);
    assert.equal(stats.total, 90);
    assert.equal(stats.mcq, 77, `${finalExam.id} MCQ != 77`);
    assert.equal(stats.tf, 13, `${finalExam.id} T/F != 13`);
    assert.equal(stats.doctor, 45, `${finalExam.id} doctor != 45 (50%)`);
    assert.equal(stats.nonDoctor, 45, `${finalExam.id} non-doctor != 45 (50%)`);

    // Verify all 7 chapters are well represented in every single final exam
    for (const ch of CHAPTER_ORDER) {
      const count = stats.byChapter[ch] ?? 0;
      assert.ok(count >= 12 && count <= 14, `${finalExam.id} Ch ${ch} count ${count} out of [12..14]`);
    }
  }

  assert.equal(seenAcrossFinals.size, 270);
});

test('evaluateExam computes exact scores, breakdowns, and missedIds', () => {
  const sampleIds = ['ch2-01', 'ch2-26', 'ch3-01', 'ch3-27'];
  const answers: Record<string, number> = {
    'ch2-01': QUESTIONS_BY_ID['ch2-01'].correctIndex, // correct
    'ch2-26': QUESTIONS_BY_ID['ch2-26'].correctIndex === 0 ? 1 : 0, // incorrect
    'ch3-01': QUESTIONS_BY_ID['ch3-01'].correctIndex, // correct
    // ch3-27 unanswered
  };

  const result = evaluateExam(sampleIds, answers);
  assert.equal(result.totalQuestions, 4);
  assert.equal(result.answeredCount, 3);
  assert.equal(result.correctCount, 2);
  assert.equal(result.incorrectCount, 1);
  assert.equal(result.unansweredCount, 1);
  assert.equal(result.scorePercent, 50);
  assert.deepEqual(result.missedIds, ['ch2-26', 'ch3-27']);
});

test('filterAndOrderQuestionIds filters by mindStyle and preserves membership when shuffled', () => {
  const ch2Ids = CHAPTER_EXAMS[0].questionIds;
  const docOnly = filterAndOrderQuestionIds(ch2Ids, 'doctor', false, 123);
  const nonDocOnly = filterAndOrderQuestionIds(ch2Ids, 'non-doctor', false, 123);
  const shuffled = filterAndOrderQuestionIds(ch2Ids, 'all', true, 42);

  assert.equal(docOnly.length, 30);
  assert.equal(nonDocOnly.length, 30);
  assert.equal(shuffled.length, 60);
  assert.notDeepEqual(shuffled, ch2Ids);
  assert.equal(new Set(shuffled).size, 60);
});

test('formatDuration formats mm:ss and hh:mm:ss cleanly', () => {
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(65), '01:05');
  assert.equal(formatDuration(5400), '1:30:00');
});
