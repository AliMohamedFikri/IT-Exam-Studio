import test from 'node:test';
import assert from 'node:assert/strict';
import {
  autoMapHeadersToComponents,
  buildClassScoreAiPrompt,
  buildLeaderboardView,
  exportClassScoresToCsv,
  isFinalComponentLabel,
  materializeImportedClassScores,
  parseClassScoresText,
} from './classLeaderboard';
import { addGrade, addSemester, addSubject, createInitialWorkspace, updateSubjectGradeConfig } from './workspaceStore';
import { ClassScoreRecord } from '../types/exam';

function makeFixtureWorkspace() {
  let ws = createInitialWorkspace();
  const g = addGrade(ws, 'Grade 4');
  ws = g.ws;
  const s = addSemester(ws, g.grade.id, 'Semester 1');
  ws = s.ws;
  const sub1 = addSubject(ws, { semesterId: s.semester.id, name: 'Network & Wireless', code: 'IT306' });
  ws = sub1.ws;
  const sub2 = addSubject(ws, { semesterId: s.semester.id, name: 'Image Processing', code: 'CS401' });
  ws = sub2.ws;

  ws = updateSubjectGradeConfig(ws, sub1.subject.id, () => ({
    gradeConfig: {
      finalExamLabel: 'Final Exam',
      finalMax: 60,
      finalEarned: 52,
      courseworkItems: [
        { id: 'mid', label: 'Midterm', maxScore: 20, earnedScore: 18 },
        { id: 'oral', label: 'Oral', maxScore: 20, earnedScore: 17 },
      ],
      bonusItems: [{ id: 'b1', label: 'Quiz Bonus', score: 2 }],
    },
  }));
  ws = updateSubjectGradeConfig(ws, sub2.subject.id, () => ({
    gradeConfig: {
      finalExamLabel: 'Final Exam',
      finalMax: 60,
      finalEarned: 48,
      courseworkItems: [
        { id: 'mid', label: 'Midterm', maxScore: 20, earnedScore: 16 },
        { id: 'oral', label: 'Oral', maxScore: 20, earnedScore: 18 },
      ],
    },
  }));

  const classScores: ClassScoreRecord[] = [
    {
      id: 'cs-1',
      studentName: 'Omar Hassan',
      subjectId: sub1.subject.id,
      subjectName: 'Network & Wireless',
      componentScores: { Midterm: 19, Oral: 19, 'Final Exam': 56 },
      totalScore: 94,
      updatedAt: '2026-12-28T10:00:00.000Z',
    },
    {
      id: 'cs-2',
      studentName: 'Sara Ali',
      subjectId: sub1.subject.id,
      subjectName: 'Network & Wireless',
      componentScores: { Midterm: 18, Oral: 17, 'Final Exam': 54 },
      totalScore: 89,
      updatedAt: '2026-12-28T10:00:00.000Z',
    },
    {
      id: 'cs-3',
      studentName: 'Omar Hassan',
      subjectId: sub2.subject.id,
      subjectName: 'Image Processing',
      componentScores: { Midterm: 15, Oral: 14, 'Final Exam': 45 },
      totalScore: 74,
      updatedAt: '2026-12-28T10:00:00.000Z',
    },
  ];

  return { ws, sub1: sub1.subject, sub2: sub2.subject, classScores };
}

test('buildLeaderboardView aggregates multiple subjects per student and calculates tie-aware ranks', () => {
  const { ws, sub1, classScores } = makeFixtureWorkspace();

  // Single subject view with Final included: Omar 94 (#1), Ali (self) 89 (#2 tied), Sara 89 (#2 tied)
  const single = buildLeaderboardView({
    workspace: ws,
    classScores,
    includeSelf: true,
    includeFinal: true,
    selfDisplayName: 'Ali Fikri',
    selectedSubjectKeys: [sub1.id],
    searchQuery: '',
    sortColumn: 'total',
    sortDir: 'desc',
  });
  assert.equal(single.stats.totalStudents, 3);
  assert.equal(single.stats.myRank, 2);
  assert.equal(single.stats.myScore, 89);
  assert.equal(single.courseworkMax, 40);
  assert.equal(single.finalMax, 60);
  assert.equal(single.totalMax, 100);
  assert.equal(single.rows[0].studentName, 'Omar Hassan');
  assert.equal(single.rows[0].rank, 1);
  assert.equal(single.rows[0].courseworkTotal, 38);
  assert.equal(single.rows[0].finalTotal, 56);
  assert.equal(single.rows[1].rank, 2);
  assert.equal(single.rows[2].rank, 2);

  // All subjects aggregated with Final included: Ali = 89 + 82 = 171 (#1), Omar = 94 + 74 = 168 (#2), Sara = 89 (#3)
  const all = buildLeaderboardView({
    workspace: ws,
    classScores,
    includeSelf: true,
    includeFinal: true,
    selfDisplayName: 'Ali Fikri',
    selectedSubjectKeys: [],
    searchQuery: '',
    sortColumn: 'total',
    sortDir: 'desc',
  });
  assert.equal(all.stats.totalStudents, 3);
  assert.equal(all.stats.myRank, 1);
  assert.equal(all.rows[0].isSelf, true);
  assert.equal(all.rows[0].totalScore, 171);
  assert.equal(all.rows[0].courseworkTotal, 71);
  assert.equal(all.rows[1].studentName, 'Omar Hassan');
  assert.equal(all.rows[1].totalScore, 168);
  assert.equal(all.rows[1].courseworkTotal, 67);
  assert.equal(all.rows[1].componentScores.midterm, 34); // 19 + 15
  assert.equal(all.rows[2].studentName, 'Sara Ali');
  assert.equal(all.rows[2].rank, 3);

  // Sort by Midterm ascending
  const byMidAsc = buildLeaderboardView({
    workspace: ws,
    classScores,
    includeSelf: true,
    includeFinal: true,
    selfDisplayName: 'Ali Fikri',
    selectedSubjectKeys: [],
    searchQuery: '',
    sortColumn: 'comp:midterm',
    sortDir: 'asc',
  });
  assert.equal(byMidAsc.rows[0].studentName, 'Sara Ali'); // 18
  assert.equal(byMidAsc.rows[1].studentName, 'Ali Fikri'); // 34 (18+16)
  assert.equal(byMidAsc.rows[2].studentName, 'Omar Hassan'); // 34 (19+15)
});

test('buildLeaderboardView defaults to Coursework Only mode and hides Final Exam columns', () => {
  const { ws, sub1, classScores } = makeFixtureWorkspace();

  // Single subject default (CW only): Omar 38 (#1), Ali 37 (18+17+2 bonus, #2), Sara 35 (#3)
  const cwSingle = buildLeaderboardView({
    workspace: ws,
    classScores,
    includeSelf: true,
    selfDisplayName: 'Ali Fikri',
    selectedSubjectKeys: [sub1.id],
    searchQuery: '',
    sortColumn: 'coursework',
    sortDir: 'desc',
  });
  assert.equal(cwSingle.columns.some((c) => c.isFinal), false);
  assert.equal(cwSingle.columns.some((c) => c.key === 'final exam'), false);
  assert.equal(cwSingle.stats.myRank, 2);
  assert.equal(cwSingle.stats.myScore, 37);
  assert.equal(cwSingle.stats.topScore, 38);
  assert.equal(cwSingle.rows[0].studentName, 'Omar Hassan');
  assert.equal(cwSingle.rows[0].courseworkTotal, 38);
  assert.equal(cwSingle.rows[0].totalScore, 38);
  assert.equal(cwSingle.rows[1].isSelf, true);
  assert.equal(cwSingle.rows[1].courseworkTotal, 37);
  assert.equal(cwSingle.rows[2].studentName, 'Sara Ali');
  assert.equal(cwSingle.rows[2].courseworkTotal, 35);

  // CSV export in CW-only mode omits Final and Total Score columns and neutralizes formula names
  const csvCw = exportClassScoresToCsv(cwSingle.rows, cwSingle.columns, cwSingle.hasBonusColumn, {
    includeFinal: false,
  });
  const header = csvCw.split('\n')[0];
  assert.match(header, /Coursework Total/);
  assert.doesNotMatch(header, /Final Exam/);
  assert.doesNotMatch(header, /Total Score/);

  const csvFormula = exportClassScoresToCsv(
    [
      {
        ...cwSingle.rows[0],
        studentName: '=HYPERLINK("http://example.com","click")',
      },
    ],
    cwSingle.columns,
    false,
    { includeFinal: false },
  );
  assert.match(csvFormula, /"'=HYPERLINK\(""http:\/\/example\.com"",""click""\)"/);

  // Multi-subject default (CW only): Ali = 37 + 34 = 71 (#1), Omar = 38 + 29 = 67 (#2), Sara = 35 (#3)
  const cwAll = buildLeaderboardView({
    workspace: ws,
    classScores,
    includeSelf: true,
    selfDisplayName: 'Ali Fikri',
    selectedSubjectKeys: [],
    searchQuery: '',
    sortColumn: 'coursework',
    sortDir: 'desc',
  });
  assert.equal(cwAll.columns.some((c) => c.isFinal), false);
  assert.equal(cwAll.stats.myRank, 1);
  assert.equal(cwAll.stats.myScore, 71);
  assert.equal(cwAll.rows[0].isSelf, true);
  assert.equal(cwAll.rows[0].courseworkTotal, 71);
  assert.equal(cwAll.rows[1].studentName, 'Omar Hassan');
  assert.equal(cwAll.rows[1].courseworkTotal, 67);
  assert.equal(cwAll.rows[2].studentName, 'Sara Ali');
  assert.equal(cwAll.rows[2].courseworkTotal, 35);
});

test('isFinalComponentLabel matches standard English, renamed labels, and Arabic final labels', () => {
  assert.equal(isFinalComponentLabel('Final'), true);
  assert.equal(isFinalComponentLabel('Final Exam'), true);
  assert.equal(isFinalComponentLabel('Written Final'), true);
  assert.equal(isFinalComponentLabel('فاينال'), true);
  assert.equal(isFinalComponentLabel('النهائي'), true);
  assert.equal(isFinalComponentLabel('الامتحان النهائي'), true);
  assert.equal(isFinalComponentLabel('Theory Paper', new Set(['theory paper'])), true);
  assert.equal(isFinalComponentLabel('Midterm'), false);
  assert.equal(isFinalComponentLabel('Oral'), false);
});

test('parseClassScoresText handles CSV, TSV Excel paste, and JSON arrays with markdown fences', () => {
  const csv = parseClassScoresText('Student Name,Midterm,Oral,Final Exam\nMona,18,19,55\nKarim,15,17,48');
  assert.equal(csv.detectedFormat, 'csv');
  assert.equal(csv.rows.length, 2);
  assert.equal(csv.rows[0]['Student Name'], 'Mona');

  const tsv = parseClassScoresText('Name\tMidterm\tFinal\nYoussef\t19\t58\nNadia\t16\t50');
  assert.equal(tsv.detectedFormat, 'tsv');
  assert.equal(tsv.rows.length, 2);
  assert.equal(tsv.rows[1].Final, '50');

  const json = parseClassScoresText('Here is the table:\n```json\n[{"studentName":"Laila","Midterm":20,"Final Exam":57}]\n```');
  assert.equal(json.detectedFormat, 'json');
  assert.equal(json.rows.length, 1);
  assert.equal(json.rows[0].studentName, 'Laila');

  const mapping = autoMapHeadersToComponents(csv.headers, ['Midterm', 'Oral', 'Final Exam']);
  assert.equal(mapping['Student Name'], 'name');
  assert.equal(mapping.Midterm, 'comp:Midterm');
  assert.equal(mapping['Final Exam'], 'comp:Final Exam');

  const mat = materializeImportedClassScores({
    rows: csv.rows,
    mapping,
    defaultSubjectName: 'Network & Wireless',
    existingScores: [],
    mode: 'merge',
  });
  assert.equal(mat.importedCount, 2);
  assert.equal(mat.nextScores[0].totalScore, 92);
});

test('buildClassScoreAiPrompt embeds subject components and respects includeFinal option', () => {
  const promptCsvCwOnly = buildClassScoreAiPrompt({
    subjectName: 'Network & Wireless',
    components: [
      { key: 'midterm', label: 'Midterm', maxScore: 20 },
      { key: 'final exam', label: 'Final Exam', maxScore: 60, isFinal: true },
    ],
    includeStudentCode: true,
    includeBonus: false,
    format: 'csv',
  });
  assert.match(promptCsvCwOnly, /CSV/);
  assert.match(promptCsvCwOnly, /Midterm/);
  assert.match(promptCsvCwOnly, /Coursework Total/);
  assert.doesNotMatch(promptCsvCwOnly, /"Final Exam"/);
  assert.match(promptCsvCwOnly, /Network & Wireless/);

  const promptCsvFull = buildClassScoreAiPrompt({
    subjectName: 'Network & Wireless',
    components: [
      { key: 'midterm', label: 'Midterm', maxScore: 20 },
      { key: 'final exam', label: 'Final Exam', maxScore: 60, isFinal: true },
    ],
    includeStudentCode: true,
    includeBonus: false,
    includeFinal: true,
    format: 'csv',
  });
  assert.match(promptCsvFull, /Final Exam/);
  assert.match(promptCsvFull, /Total Score/);

  const promptJson = buildClassScoreAiPrompt({
    subjectName: 'Network & Wireless',
    components: [
      { key: 'oral', label: 'Oral', maxScore: 10 },
      { key: 'final exam', label: 'Final Exam', maxScore: 60, isFinal: true },
    ],
    includeStudentCode: false,
    includeBonus: true,
    format: 'json',
  });
  assert.match(promptJson, /JSON array/);
  assert.match(promptJson, /"Bonus"/);
  assert.match(promptJson, /"courseworkTotal"/);
  assert.doesNotMatch(promptJson, /"Final Exam"/);
});
