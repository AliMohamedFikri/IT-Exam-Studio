import test from 'node:test';
import assert from 'node:assert/strict';
import { Subject } from '../types/exam';
import {
  DEFAULT_COURSEWORK_ITEMS,
  computeAggregateGradeStats,
  computeSubjectGradeStats,
  createDefaultCollegeConfig,
  createSubjectGradeConfigFromCollege,
  resolveGpaForPercent,
} from './gradingEngine';

function makeSubject(overrides: Partial<Subject> = {}): Subject {
  const college = createDefaultCollegeConfig('2026-12-28T00:00:00.000Z');
  return {
    id: 'sub-dip',
    semesterId: 'sem-1',
    name: 'Digital Image Processing',
    code: 'CS 401',
    description: '',
    order: 0,
    creditHours: college.defaultCreditHours,
    gradeConfig: createSubjectGradeConfigFromCollege(college, '2026-12-28T00:00:00.000Z'),
    createdAt: '2026-12-28T00:00:00.000Z',
    ...overrides,
  };
}

test('default College Settings enforce Final 60 + Coursework 40 (Midterm 15, Oral 10, Practical 15) = 100 pts', () => {
  const college = createDefaultCollegeConfig('2026-12-28T00:00:00.000Z');
  assert.equal(college.finalExamLabel, 'Final Exam');
  assert.equal(college.finalExamMax, 60);
  assert.equal(college.defaultCreditHours, 3);
  assert.equal(college.passingPercent, 60);
  assert.deepEqual(
    DEFAULT_COURSEWORK_ITEMS.map((i) => [i.label, i.maxScore]),
    [
      ['Midterm Exam', 15],
      ['Oral Exam', 10],
      ['Practical Exam', 15],
    ],
  );
  const cwSum = college.courseworkItems.reduce((sum, item) => sum + item.maxScore, 0);
  assert.equal(cwSum, 40);
  assert.equal(college.finalExamMax + cwSum, 100);
});

test('computes exact score, percentage, A+ letter, 4.0 GPA, and passed status for 56/60 + 14/15 + 10/10 + 15/15', () => {
  const college = createDefaultCollegeConfig();
  const base = createSubjectGradeConfigFromCollege(college);
  const subject = makeSubject({
    gradeConfig: {
      ...base,
      finalEarned: 56,
      courseworkItems: base.courseworkItems.map((item) => {
        if (item.label === 'Midterm Exam') return { ...item, earnedScore: 14 };
        if (item.label === 'Oral Exam') return { ...item, earnedScore: 10 };
        if (item.label === 'Practical Exam') return { ...item, earnedScore: 15 };
        return item;
      }),
    },
  });

  const stats = computeSubjectGradeStats(subject, college);
  assert.equal(stats.finalEarned, 56);
  assert.equal(stats.finalMax, 60);
  assert.equal(stats.courseworkEarned, 39);
  assert.equal(stats.courseworkMax, 40);
  assert.equal(stats.totalEarned, 95);
  assert.equal(stats.totalMax, 100);
  assert.equal(stats.overallPercent, 95);
  assert.equal(stats.effectivePercent, 95);
  assert.equal(stats.isComplete, true);
  assert.equal(stats.letterGrade, 'A+');
  assert.equal(stats.gpaPoints, 4.0);
  assert.equal(stats.status, 'passed');
});

test('dynamic per-subject flow edits (add Quiz 5 + set Oral 5) recalculate cleanly without mutating collegeConfig', () => {
  const college = createDefaultCollegeConfig();
  const sibling = makeSubject({ id: 'sub-net', name: 'Networks' });

  const dip = makeSubject({
    gradeConfig: {
      finalExamLabel: 'Final Exam',
      finalMax: 60,
      finalEarned: 56,
      courseworkItems: [
        { id: 'cw-midterm', label: 'Midterm Exam', maxScore: 15, earnedScore: 14 },
        { id: 'cw-oral', label: 'Oral Exam', maxScore: 5, earnedScore: 5 },
        { id: 'cw-practical', label: 'Practical Exam', maxScore: 15, earnedScore: 15 },
        { id: 'cw-quiz', label: 'Quiz', maxScore: 5, earnedScore: 5 },
      ],
    },
  });

  const dipStats = computeSubjectGradeStats(dip, college);
  assert.equal(dipStats.courseworkMax, 40);
  assert.equal(dipStats.totalMax, 100);
  assert.equal(dipStats.totalEarned, 95);
  assert.equal(dipStats.overallPercent, 95);
  assert.equal(dipStats.letterGrade, 'A+');
  assert.equal(dipStats.gpaPoints, 4.0);

  // College defaults and sibling subject remain untouched
  assert.equal(college.courseworkItems.length, 3);
  assert.equal(college.courseworkItems.find((i) => i.id === 'cw-oral')?.maxScore, 10);
  assert.equal(sibling.gradeConfig.courseworkItems.length, 3);
});

test('partial and empty scores classify as ungraded, in-progress, or at-risk using gradedPercent', () => {
  const college = createDefaultCollegeConfig();

  const ungraded = makeSubject();
  const ungradedStats = computeSubjectGradeStats(ungraded, college);
  assert.equal(ungradedStats.hasAnyScore, false);
  assert.equal(ungradedStats.isComplete, false);
  assert.equal(ungradedStats.gpaPoints, null);
  assert.equal(ungradedStats.letterGrade, '—');
  assert.equal(ungradedStats.status, 'ungraded');

  // Only midterm 14/15 entered -> 93.3% -> A (4.0), in-progress
  const partialOk = makeSubject({
    gradeConfig: {
      ...ungraded.gradeConfig,
      courseworkItems: ungraded.gradeConfig.courseworkItems.map((i, idx) =>
        idx === 0 ? { ...i, earnedScore: 14 } : i,
      ),
    },
  });
  const partialOkStats = computeSubjectGradeStats(partialOk, college);
  assert.equal(partialOkStats.hasAnyScore, true);
  assert.equal(partialOkStats.isComplete, false);
  assert.equal(partialOkStats.gradedMax, 15);
  assert.equal(partialOkStats.gradedPercent, 93.3);
  assert.equal(partialOkStats.effectivePercent, 93.3);
  assert.equal(partialOkStats.letterGrade, 'A');
  assert.equal(partialOkStats.gpaPoints, 4.0);
  assert.equal(partialOkStats.status, 'in-progress');

  // Only midterm 6/15 entered -> 40.0% < 60% passing -> at-risk
  const partialRisk = makeSubject({
    gradeConfig: {
      ...ungraded.gradeConfig,
      courseworkItems: ungraded.gradeConfig.courseworkItems.map((i, idx) =>
        idx === 0 ? { ...i, earnedScore: 6 } : i,
      ),
    },
  });
  const riskStats = computeSubjectGradeStats(partialRisk, college);
  assert.equal(riskStats.effectivePercent, 40);
  assert.equal(riskStats.letterGrade, 'F');
  assert.equal(riskStats.gpaPoints, 0);
  assert.equal(riskStats.status, 'at-risk');
});

test('computeAggregateGradeStats calculates credit-weighted 4.0 GPA across heterogeneous credit hours', () => {
  const college = createDefaultCollegeConfig();

  // Subject A: 4 credit hours, 95/100 -> 4.0 GPA
  const subA = makeSubject({
    id: 'sub-a',
    creditHours: 4,
    gradeConfig: {
      finalExamLabel: 'Final Exam',
      finalMax: 60,
      finalEarned: 56,
      courseworkItems: [
        { id: 'cw-midterm', label: 'Midterm Exam', maxScore: 15, earnedScore: 14 },
        { id: 'cw-oral', label: 'Oral Exam', maxScore: 10, earnedScore: 10 },
        { id: 'cw-practical', label: 'Practical Exam', maxScore: 15, earnedScore: 15 },
      ],
    },
  });

  // Subject B: 2 credit hours, 75/100 -> B (3.0 GPA)
  const subB = makeSubject({
    id: 'sub-b',
    creditHours: 2,
    gradeConfig: {
      finalExamLabel: 'Final Exam',
      finalMax: 60,
      finalEarned: 45,
      courseworkItems: [
        { id: 'cw-midterm', label: 'Midterm Exam', maxScore: 15, earnedScore: 10 },
        { id: 'cw-oral', label: 'Oral Exam', maxScore: 10, earnedScore: 8 },
        { id: 'cw-practical', label: 'Practical Exam', maxScore: 15, earnedScore: 12 },
      ],
    },
  });

  // Subject C: 3 credit hours, ungraded (ignored in graded GPA denominator)
  const subC = makeSubject({ id: 'sub-c', creditHours: 3 });

  const agg = computeAggregateGradeStats([subA, subB, subC], college);
  // Weighted GPA: (4*4.0 + 2*3.0) / (4 + 2) = 22 / 6 = 3.67
  assert.equal(agg.subjectCount, 3);
  assert.equal(agg.gradedCount, 2);
  assert.equal(agg.passedCount, 2);
  assert.equal(agg.ungradedCount, 1);
  assert.equal(agg.totalCredits, 9);
  assert.equal(agg.gradedCredits, 6);
  assert.equal(agg.gpa, 3.67);

  const customBand = resolveGpaForPercent(87, college.gpaScale);
  assert.equal(customBand.letter, 'A-');
  assert.equal(customBand.points, 3.7);
});

test('bonus items add to earned coursework without inflating denominator (56/60 + 34/40 + 2 bonus = 92/100)', () => {
  const college = createDefaultCollegeConfig();
  const dip = makeSubject({
    gradeConfig: {
      finalExamLabel: 'Final Exam',
      finalMax: 60,
      finalEarned: 56,
      courseworkItems: [
        { id: 'cw-midterm', label: 'Midterm Exam', maxScore: 15, earnedScore: 11 },
        { id: 'cw-oral', label: 'Oral Exam', maxScore: 10, earnedScore: 8 },
        { id: 'cw-quiz', label: 'Practical Quiz', maxScore: 5, earnedScore: 5 },
        { id: 'cw-code', label: 'Code Tasks', maxScore: 3, earnedScore: 3 },
        { id: 'cw-proj', label: 'Practical project', maxScore: 7, earnedScore: 7 },
      ],
      bonusItems: [{ id: 'bonus-1', label: '2 Assignments bonus', score: 2 }],
    },
  });

  const stats = computeSubjectGradeStats(dip, college);
  assert.equal(stats.regularCourseworkMax, 40);
  assert.equal(stats.regularCourseworkEarned, 34);
  assert.equal(stats.bonusEarned, 2);
  assert.equal(stats.courseworkBonusApplied, 2);
  assert.equal(stats.courseworkMax, 40);
  assert.equal(stats.courseworkEarned, 36);
  assert.equal(stats.isCourseworkCapped, false);
  assert.equal(stats.totalMax, 100);
  assert.equal(stats.totalEarned, 92);
  assert.equal(stats.effectivePercent, 92);
  assert.equal(stats.letterGrade, 'A');
  assert.equal(stats.gpaPoints, 4.0);
  assert.equal(stats.isComplete, true);
  assert.equal(stats.status, 'passed');
});

test('bonus items strictly cap coursework at courseworkMax (and support optional courseworkMaxCap override)', () => {
  const college = createDefaultCollegeConfig();

  // 39/40 + 2 bonus -> capped at 40/40
  const capped = makeSubject({
    gradeConfig: {
      finalExamLabel: 'Final Exam',
      finalMax: 60,
      finalEarned: 56,
      courseworkItems: [
        { id: 'cw-midterm', label: 'Midterm Exam', maxScore: 15, earnedScore: 14 },
        { id: 'cw-oral', label: 'Oral Exam', maxScore: 10, earnedScore: 10 },
        { id: 'cw-practical', label: 'Practical Exam', maxScore: 15, earnedScore: 15 },
      ],
      bonusItems: [{ id: 'bonus-1', label: '2 Assignments bonus', score: 2 }],
    },
  });

  const cappedStats = computeSubjectGradeStats(capped, college);
  assert.equal(cappedStats.regularCourseworkEarned, 39);
  assert.equal(cappedStats.courseworkRawEarned, 41);
  assert.equal(cappedStats.courseworkEarned, 40);
  assert.equal(cappedStats.courseworkBonusApplied, 1);
  assert.equal(cappedStats.isCourseworkCapped, true);
  assert.equal(cappedStats.totalMax, 100);
  assert.equal(cappedStats.totalEarned, 96);
  assert.equal(cappedStats.effectivePercent, 96);

  // Regular items sum to 45, optional cap override set to 40
  const overridden = makeSubject({
    gradeConfig: {
      finalExamLabel: 'Final Exam',
      finalMax: 60,
      courseworkMaxCap: 40,
      finalEarned: 50,
      courseworkItems: [
        { id: 'cw-midterm', label: 'Midterm Exam', maxScore: 20, earnedScore: 19 },
        { id: 'cw-oral', label: 'Oral Exam', maxScore: 10, earnedScore: 10 },
        { id: 'cw-practical', label: 'Practical Exam', maxScore: 15, earnedScore: 14 },
      ],
      bonusItems: [{ id: 'bonus-1', label: 'Extra task', score: 3 }],
    },
  });
  const overrideStats = computeSubjectGradeStats(overridden, college);
  assert.equal(overrideStats.regularCourseworkMax, 45);
  assert.equal(overrideStats.courseworkMax, 40);
  assert.equal(overrideStats.courseworkEarned, 40);
  assert.equal(overrideStats.isCourseworkCapped, true);
  assert.equal(overrideStats.totalMax, 100);
  assert.equal(overrideStats.totalEarned, 90);
});

test('partial coursework with bonus clamps gradedPercent at 100% and optional bonus never blocks completion', () => {
  const college = createDefaultCollegeConfig();
  const partialWithBonus = makeSubject({
    gradeConfig: {
      finalExamLabel: 'Final Exam',
      finalMax: 60,
      courseworkItems: [
        { id: 'cw-midterm', label: 'Midterm Exam', maxScore: 15, earnedScore: 15 },
        { id: 'cw-oral', label: 'Oral Exam', maxScore: 10 },
        { id: 'cw-practical', label: 'Practical Exam', maxScore: 15 },
      ],
      bonusItems: [{ id: 'bonus-1', label: 'Participation bonus', score: 2 }],
    },
  });

  const stats = computeSubjectGradeStats(partialWithBonus, college);
  assert.equal(stats.isComplete, false);
  assert.equal(stats.isPartialScore, true);
  assert.equal(stats.gradedMax, 15);
  assert.equal(stats.displayMax, 15);
  assert.equal(stats.ungradedRemaining, 85);
  assert.equal(stats.gradedPercent, 100);
  assert.equal(stats.effectivePercent, 100);
  assert.equal(stats.status, 'in-progress');
});

test('partial coursework-only subject (CW 37/40, Final empty) exposes displayMax 40 and 60 ungraded remaining', () => {
  const college = createDefaultCollegeConfig();
  const net = makeSubject({
    id: 'sub-net',
    name: 'Network & Wireless',
    gradeConfig: {
      finalExamLabel: 'Final Exam',
      finalMax: 60,
      courseworkItems: [
        { id: 'cw-midterm', label: 'Midterm Exam', maxScore: 15, earnedScore: 14 },
        { id: 'cw-oral', label: 'Oral Exam', maxScore: 10, earnedScore: 9 },
        { id: 'cw-practical', label: 'Practical Exam', maxScore: 15, earnedScore: 14 },
      ],
    },
  });

  const stats = computeSubjectGradeStats(net, college);
  assert.equal(stats.totalEarned, 37);
  assert.equal(stats.totalMax, 100);
  assert.equal(stats.gradedMax, 40);
  assert.equal(stats.isPartialScore, true);
  assert.equal(stats.displayMax, 40);
  assert.equal(stats.ungradedRemaining, 60);
  assert.equal(stats.effectivePercent, 92.5);
  assert.equal(stats.letterGrade, 'A');
  assert.equal(stats.gpaPoints, 4.0);
  assert.equal(stats.status, 'in-progress');
});

test('targeted bonus stops strictly at target item max with no overflow to other coursework', () => {
  const college = createDefaultCollegeConfig();
  const subject = makeSubject({
    gradeConfig: {
      finalExamLabel: 'Final Exam',
      finalMax: 60,
      courseworkItems: [
        { id: 'cw-midterm', label: 'Midterm Exam', maxScore: 15, earnedScore: 13 },
        { id: 'cw-oral', label: 'Oral Exam', maxScore: 10, earnedScore: 8 },
        { id: 'cw-practical', label: 'Practical Exam', maxScore: 15, earnedScore: 10 },
      ],
      bonusItems: [
        { id: 'bonus-mid', label: 'Midterm bonus', score: 4, targetItemId: 'cw-midterm' },
      ],
    },
  });

  const stats = computeSubjectGradeStats(subject, college);
  // Midterm: 13 + 4 = 17 -> capped at 15 (+2 applied, 2 dropped — NO overflow to Oral or Practical)
  assert.equal(stats.itemBonusStats['cw-midterm'].bonusRaw, 4);
  assert.equal(stats.itemBonusStats['cw-midterm'].bonusApplied, 2);
  assert.equal(stats.itemBonusStats['cw-midterm'].rawTotal, 17);
  assert.equal(stats.itemBonusStats['cw-midterm'].effectiveEarned, 15);
  assert.equal(stats.itemBonusStats['cw-midterm'].isCapped, true);
  assert.equal(stats.targetedBonusRaw, 4);
  assert.equal(stats.targetedBonusApplied, 2);
  assert.equal(stats.courseworkBonusApplied, 2);
  // CW total = 15 + 8 + 10 = 33 / 40 (NOT 35 / 40)
  assert.equal(stats.courseworkEarned, 33);
  assert.equal(stats.courseworkMax, 40);
  assert.equal(stats.totalMax, 100);
  assert.equal(stats.isAnyBonusCapped, true);
  assert.equal(stats.effectivePercent, 82.5);
});

test('combined targeted bonus and Full Coursework bonus apply item-first then cap total at courseworkMax', () => {
  const college = createDefaultCollegeConfig();
  const subject = makeSubject({
    gradeConfig: {
      finalExamLabel: 'Final Exam',
      finalMax: 60,
      finalEarned: 50,
      courseworkItems: [
        { id: 'cw-midterm', label: 'Midterm Exam', maxScore: 15, earnedScore: 14 },
        { id: 'cw-oral', label: 'Oral Exam', maxScore: 10, earnedScore: 9 },
        { id: 'cw-practical', label: 'Practical Exam', maxScore: 15, earnedScore: 15 },
      ],
      bonusItems: [
        { id: 'b-mid', label: 'Midterm extra', score: 3, targetItemId: 'cw-midterm' },
        { id: 'b-full', label: 'General participation', score: 5 },
      ],
    },
  });

  const stats = computeSubjectGradeStats(subject, college);
  // Midterm capped 14 + 3 -> 15 (+1 applied); subtotal = 15 + 9 + 15 = 39
  assert.equal(stats.itemBonusStats['cw-midterm'].bonusApplied, 1);
  assert.equal(stats.itemBonusStats['cw-midterm'].isCapped, true);
  assert.equal(stats.targetedBonusApplied, 1);
  // Full CW bonus 5 pushes 39 -> 44, capped at 40 (+1 applied)
  assert.equal(stats.fullCourseworkBonusRaw, 5);
  assert.equal(stats.fullCourseworkBonusApplied, 1);
  assert.equal(stats.courseworkBonusApplied, 2);
  assert.equal(stats.courseworkEarned, 40);
  assert.equal(stats.courseworkMax, 40);
  assert.equal(stats.isCourseworkCapped, true);
  assert.equal(stats.totalEarned, 90);
  assert.equal(stats.totalMax, 100);
});

test('targeted bonus on an ungraded item counts baseEarned 0 and adds item max to gradedMax', () => {
  const college = createDefaultCollegeConfig();
  const subject = makeSubject({
    gradeConfig: {
      finalExamLabel: 'Final Exam',
      finalMax: 60,
      courseworkItems: [
        { id: 'cw-midterm', label: 'Midterm Exam', maxScore: 15 },
        { id: 'cw-oral', label: 'Oral Exam', maxScore: 10 },
        { id: 'cw-practical', label: 'Practical Exam', maxScore: 15 },
      ],
      bonusItems: [
        { id: 'b-mid', label: 'Early quiz bonus', score: 3, targetItemId: 'cw-midterm' },
      ],
    },
  });

  const stats = computeSubjectGradeStats(subject, college);
  assert.equal(stats.itemBonusStats['cw-midterm'].effectiveEarned, 3);
  assert.equal(stats.itemBonusStats['cw-midterm'].bonusApplied, 3);
  assert.equal(stats.courseworkGradedMax, 15);
  assert.equal(stats.gradedMax, 15);
  assert.equal(stats.displayMax, 15);
  assert.equal(stats.courseworkEarned, 3);
  assert.equal(stats.effectivePercent, 20);
  assert.equal(stats.hasAnyScore, true);
  assert.equal(stats.isComplete, false);
});

test('deleted or invalid targetItemId cleanly falls back to Full Coursework during normalization', () => {
  const college = createDefaultCollegeConfig();
  const subject = makeSubject({
    gradeConfig: {
      finalExamLabel: 'Final Exam',
      finalMax: 60,
      finalEarned: 55,
      courseworkItems: [
        { id: 'cw-midterm', label: 'Midterm Exam', maxScore: 15, earnedScore: 12 },
        { id: 'cw-oral', label: 'Oral Exam', maxScore: 10, earnedScore: 8 },
        { id: 'cw-practical', label: 'Practical Exam', maxScore: 15, earnedScore: 15 },
      ],
      bonusItems: [
        { id: 'b-orphan', label: 'Old bonus', score: 2, targetItemId: 'cw-deleted-id' },
      ],
    },
  });

  const stats = computeSubjectGradeStats(subject, college);
  assert.equal(stats.targetedBonusRaw, 0);
  assert.equal(stats.fullCourseworkBonusRaw, 2);
  assert.equal(stats.fullCourseworkBonusApplied, 2);
  assert.equal(stats.courseworkEarned, 37);
  assert.equal(stats.totalEarned, 92);
});
