import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanAiPastedInput,
  escapeCsvCell,
  exportExamBundleToJson,
  exportQuestionsToCsv,
  exportQuestionsToJson,
  getCsvTemplate,
  getJsonTemplate,
  parseCsv,
  validateCsvQuestionImport,
  validateJsonQuestionImport,
  validateSmartImport,
} from './importExport';

test('parseCsv handles quoted commas, escaped quotes, and multiline fields', () => {
  const raw = 'a,b,c\n"hello, world","say ""hi""","line 1\nline 2"';
  const rows = parseCsv(raw);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[1], ['hello, world', 'say "hi"', 'line 1\nline 2']);
});

test('cleanAiPastedInput strips BOM, Markdown fences, and outer prose without altering string values', () => {
  const messy = [
    '\uFEFFHere is your exam bundle as requested:',
    '```json',
    JSON.stringify(
      {
        title: 'AI Copy Exam',
        subtitle: 'Fenced test',
        recommendedMinutes: 25,
        questions: [
          {
            topic: 'Syntax',
            format: 'mcq',
            category: 'knowledge',
            mindStyle: 'doctor',
            stem: 'What does `x = 1` mean inside [brackets] in a prose example?',
            options: ['Assignment', 'Comparison', 'Loop', 'Import'],
            correctIndex: 0,
            explanation: 'Single equals assigns a value to x.',
          },
        ],
      },
      null,
      2,
    ),
    '```',
    'Hope this helps with your study session!',
  ].join('\n');

  const cleaned = cleanAiPastedInput(messy);
  assert.equal(cleaned.strippedFence, true);
  assert.ok(cleaned.notes.length >= 2);
  assert.ok(cleaned.cleaned.startsWith('{'));
  assert.ok(cleaned.cleaned.endsWith('}'));
  assert.ok(cleaned.cleaned.includes('`x = 1` mean inside [brackets]'));
});

test('validateSmartImport detects Named Exam Bundle, JSON array, and CSV accurately', () => {
  // Starter template is a Named Exam Bundle
  const bundleRes = validateSmartImport(getJsonTemplate(), 'sub-algo');
  assert.equal(bundleRes.formatDetected, 'bundle');
  assert.equal(bundleRes.bundleMeta?.title, 'Algorithms Midterm Practice');
  assert.equal(bundleRes.validRows.length, 2);
  assert.equal(bundleRes.invalidRows.length, 0);

  // Raw prose-wrapped fenced JSON array
  const fencedArray = [
    'Sure! Here are 2 questions:',
    '```json',
    JSON.stringify([
      {
        topic: 'Graphs',
        format: 'mcq',
        category: 'knowledge',
        mindStyle: 'doctor',
        stem: 'Which traversal uses a FIFO queue?',
        options: ['DFS', 'BFS', 'Inorder', 'Postorder'],
        correctIndex: 1,
        explanation: 'Breadth-first search explores vertices level by level using a queue.',
      },
      {
        topic: 'Bad',
        format: 'mcq',
        stem: 'Hi',
        options: ['Only', 'Only', '', 'Four'],
        correctIndex: 9,
        explanation: '',
      },
    ]),
    '```',
    'Let me know if you need more!',
  ].join('\n');

  const arrRes = validateSmartImport(fencedArray, 'sub-graphs');
  assert.equal(arrRes.formatDetected, 'json');
  assert.equal(arrRes.validRows.length, 1);
  assert.equal(arrRes.invalidRows.length, 1);
  assert.ok(arrRes.cleaningNotes.length >= 1);

  // CSV auto-detection
  const csvRes = validateSmartImport(getCsvTemplate(), 'sub-ds');
  assert.equal(csvRes.formatDetected, 'csv');
  assert.equal(csvRes.validRows.length, 2);
  assert.equal(csvRes.invalidRows.length, 0);
});

test('exportExamBundleToJson, exportQuestionsToCsv, and exportQuestionsToJson round-trip cleanly', () => {
  const csvRes = validateCsvQuestionImport(getCsvTemplate(), 'sub-ds');
  const exportedCsv = exportQuestionsToCsv(csvRes.validRows);
  const reimportedCsv = validateCsvQuestionImport(exportedCsv, 'sub-ds');
  assert.equal(reimportedCsv.invalidRows.length, 0);
  assert.equal(reimportedCsv.validRows.length, 2);

  const exportedJson = exportQuestionsToJson(csvRes.validRows);
  const reimportedJson = validateJsonQuestionImport(exportedJson, 'sub-ds');
  assert.equal(reimportedJson.formatDetected, 'json');
  assert.equal(reimportedJson.invalidRows.length, 0);
  assert.equal(reimportedJson.validRows.length, 2);

  const exportedBundle = exportExamBundleToJson('DS Quiz', 'Trees & Sorting', 35, csvRes.validRows);
  const reimportedBundle = validateSmartImport(exportedBundle, 'sub-ds');
  assert.equal(reimportedBundle.formatDetected, 'bundle');
  assert.equal(reimportedBundle.bundleMeta?.title, 'DS Quiz');
  assert.equal(reimportedBundle.bundleMeta?.recommendedMinutes, 35);
  assert.equal(reimportedBundle.validRows.length, 2);
});

test('escapeCsvCell neutralizes spreadsheet formula triggers while preserving plain numbers', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A5)'), "'=SUM(A1:A5)");
  assert.equal(escapeCsvCell('+cmd|\' /C calc\'!A0'), "'+cmd|' /C calc'!A0");
  assert.equal(escapeCsvCell('-1+1'), "'-1+1");
  assert.equal(escapeCsvCell('@IMPORTDATA("https://example.com")'), `"'@IMPORTDATA(""https://example.com"")"`);
  assert.equal(escapeCsvCell('  =1+1'), "'  =1+1");
  assert.equal(escapeCsvCell('\t=1+1'), "'\t=1+1");
  assert.equal(escapeCsvCell('\r=1+1'), `"\r=1+1"`.replace('\r', "'\r"));
  assert.equal(escapeCsvCell('89'), '89');
  assert.equal(escapeCsvCell('17.5'), '17.5');
  assert.equal(escapeCsvCell('-5'), '-5');
  assert.equal(escapeCsvCell('Sara Ahmed'), 'Sara Ahmed');
  assert.equal(escapeCsvCell('Hassan, Omar'), '"Hassan, Omar"');
});
