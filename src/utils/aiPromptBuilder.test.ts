import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAiExamPrompt, computePromptSplits } from './aiPromptBuilder';

test('computePromptSplits produces exact integer sums matching requested totals', () => {
  const s1 = computePromptSplits(30, 85, 50);
  assert.equal(s1.total, 30);
  assert.equal(s1.mcqCount + s1.tfCount, 30);
  assert.equal(s1.doctorCount + s1.nonDoctorCount, 30);
  assert.equal(s1.mcqCount, 26);
  assert.equal(s1.tfCount, 4);
  assert.equal(s1.doctorCount, 15);
  assert.equal(s1.nonDoctorCount, 15);

  const s2 = computePromptSplits(17, 100, 0);
  assert.equal(s2.mcqCount, 17);
  assert.equal(s2.tfCount, 0);
  assert.equal(s2.doctorCount, 0);
  assert.equal(s2.nonDoctorCount, 17);

  // Clamps out-of-range inputs safely
  const s3 = computePromptSplits(999, 150, -20);
  assert.equal(s3.total, 200);
  assert.equal(s3.mcqCount, 200);
  assert.equal(s3.doctorCount, 0);
});

test('buildAiExamPrompt generates valid bundle and array schema instructions with exact counts', () => {
  const bundlePrompt = buildAiExamPrompt({
    schemaMode: 'bundle',
    subjectName: 'Operating Systems',
    subjectCode: 'CS 302',
    totalQuestions: 20,
    mcqPercent: 80,
    doctorPercent: 60,
    topicFocus: 'Scheduling & Deadlocks',
    examTitle: 'OS Midterm',
    recommendedMinutes: 30,
  });

  assert.ok(bundlePrompt.includes('Operating Systems (CS 302)'));
  assert.ok(bundlePrompt.includes('16 "mcq"'));
  assert.ok(bundlePrompt.includes('4 "tf"'));
  assert.ok(bundlePrompt.includes('12 "doctor"'));
  assert.ok(bundlePrompt.includes('8 "non-doctor"'));
  assert.ok(bundlePrompt.includes('Named Exam Bundle'));
  assert.ok(bundlePrompt.includes('"title": "OS Midterm"'));
  assert.ok(bundlePrompt.includes('"recommendedMinutes": 30'));

  const arrayPrompt = buildAiExamPrompt({
    schemaMode: 'array',
    subjectName: 'Databases',
    totalQuestions: 10,
    mcqPercent: 70,
    doctorPercent: 50,
    includeCognitiveBalance: false,
  });

  assert.ok(arrayPrompt.includes('JSON Question Array'));
  assert.ok(arrayPrompt.includes('7 "mcq"'));
  assert.ok(arrayPrompt.includes('3 "tf"'));
  assert.equal(arrayPrompt.includes('Cognitive categories:'), false);
});
