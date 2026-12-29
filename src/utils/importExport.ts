import {
  Question,
  QuestionCategory,
  QuestionFormat,
  QuestionMindStyle,
} from '../types/exam';
import { makeId } from './workspaceStore';

export interface InvalidImportRow {
  rowNumber: number;
  preview: string;
  errors: string[];
}

export interface BundleMeta {
  title: string;
  subtitle: string;
  recommendedMinutes: number;
}

export interface ImportValidationResult {
  validRows: Question[];
  invalidRows: InvalidImportRow[];
  formatDetected: 'json' | 'bundle' | 'csv';
  cleaningNotes: string[];
  bundleMeta?: BundleMeta;
}

const VALID_CATEGORIES = new Set<QuestionCategory>([
  'knowledge',
  'misunderstanding',
  'conceptual',
  'problem-solving',
]);

/**
 * Strips BOM markers, outer Markdown code fences (```json / ```csv / ```), and
 * conversational wrapper text OUTSIDE the outermost JSON array/object brackets
 * without mutating characters inside valid JSON strings.
 */
export function cleanAiPastedInput(raw: string): {
  cleaned: string;
  notes: string[];
  strippedFence: boolean;
  strippedProse: boolean;
} {
  const notes: string[] = [];
  let text = raw;
  let strippedFence = false;
  let strippedProse = false;

  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
    notes.push('Removed leading BOM marker.');
  }

  text = text.trim();

  // Extract content inside a fenced markdown block if present
  const fenceMatch = text.match(/```(?:json|csv|javascript|js|txt)?\s*\n([\s\S]*?)\n?```/i);
  if (fenceMatch) {
    text = fenceMatch[1].trim();
    strippedFence = true;
    notes.push('Stripped Markdown code fence.');
  }

  // If still not starting with JSON bracket, attempt to extract outermost JSON object or array
  const firstArr = text.indexOf('[');
  const firstObj = text.indexOf('{');
  const firstBracket =
    firstArr === -1 ? firstObj : firstObj === -1 ? firstArr : Math.min(firstArr, firstObj);

  if (firstBracket !== -1) {
    const isArray = text[firstBracket] === '[';
    const closeChar = isArray ? ']' : '}';
    const lastBracket = text.lastIndexOf(closeChar);
    if (lastBracket > firstBracket) {
      const hasLeadingProse = firstBracket > 0 && text.slice(0, firstBracket).trim().length > 0;
      const hasTrailingProse =
        lastBracket < text.length - 1 && text.slice(lastBracket + 1).trim().length > 0;
      if (hasLeadingProse || hasTrailingProse) {
        text = text.slice(firstBracket, lastBracket + 1).trim();
        strippedProse = true;
        notes.push('Removed extra prose outside the JSON payload.');
      }
    }
  }

  return { cleaned: text, notes, strippedFence, strippedProse };
}

/**
 * RFC-4180 compliant CSV parser handling quoted fields, escaped quotes (""),
 * embedded commas, and LF / CRLF line endings.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\n') {
        row.push(field);
        if (row.some((c) => c.trim().length > 0)) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  row.push(field);
  if (row.some((c) => c.trim().length > 0)) rows.push(row);

  return rows;
}

const PLAIN_NUMBER_PATTERN = /^[+-]?\d+(\.\d+)?$/;

export function escapeCsvCell(value: string): string {
  let safe = value;
  const trimmedStart = safe.replace(/^ +/, '');
  if (
    safe.length > 0 &&
    !PLAIN_NUMBER_PATTERN.test(safe.trim()) &&
    (safe.startsWith('\t') ||
      safe.startsWith('\r') ||
      /^[=+\-@]/.test(trimmedStart))
  ) {
    safe = `'${safe}`;
  }
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function normalizeFormat(raw: unknown): QuestionFormat | null {
  const v = String(raw ?? '').trim().toLowerCase();
  if (v === 'mcq' || v === 'multiple-choice' || v === 'multiple choice') return 'mcq';
  if (v === 'tf' || v === 't/f' || v === 'true/false' || v === 'true-false' || v === 'boolean') return 'tf';
  return null;
}

function normalizeCategory(raw: unknown): QuestionCategory {
  const v = String(raw ?? '').trim().toLowerCase().replace(/\s+/g, '-');
  if (VALID_CATEGORIES.has(v as QuestionCategory)) return v as QuestionCategory;
  if (v.includes('trap') || v.includes('mis')) return 'misunderstanding';
  if (v.includes('prob') || v.includes('calc')) return 'problem-solving';
  if (v.includes('concept')) return 'conceptual';
  return 'knowledge';
}

function normalizeMindStyle(raw: unknown): QuestionMindStyle {
  const v = String(raw ?? '').trim().toLowerCase();
  if (v === 'non-doctor' || v === 'nondoctor' || v === 'non doctor') return 'non-doctor';
  return 'doctor';
}

function resolveCorrectIndex(raw: unknown, format: QuestionFormat): number {
  if (typeof raw === 'number' && Number.isInteger(raw)) return raw;
  const s = String(raw ?? '').trim().toUpperCase();
  if (format === 'tf') {
    if (s === '0' || s === 'T' || s === 'TRUE' || s === 'A') return 0;
    if (s === '1' || s === 'F' || s === 'FALSE' || s === 'B') return 1;
    return -1;
  }
  if (s === 'A') return 0;
  if (s === 'B') return 1;
  if (s === 'C') return 2;
  if (s === 'D') return 3;
  const n = Number(s);
  return Number.isInteger(n) ? n : -1;
}

export function validateQuestionRecord(
  raw: Record<string, unknown>,
  rowNumber: number,
  subjectId: string,
): { question?: Question; invalid?: InvalidImportRow } {
  const errors: string[] = [];
  const stem = String(raw.stem ?? raw.question ?? '').trim();
  const topic = String(raw.topic ?? 'General').trim() || 'General';
  const explanation = String(raw.explanation ?? '').trim();
  const examTip = String(raw.examTip ?? raw.tip ?? '').trim();

  const fmt = normalizeFormat(raw.format ?? (Array.isArray(raw.options) && raw.options.length === 2 ? 'tf' : 'mcq'));
  if (!fmt) errors.push('Format must be "mcq" or "tf".');

  if (stem.length < 5) errors.push('Question stem is required (min 5 characters).');
  if (explanation.length < 3) errors.push('Explanation is required (min 3 characters).');

  let options: string[] = [];
  if (fmt === 'tf') {
    options = ['True', 'False'];
  } else {
    if (Array.isArray(raw.options)) {
      options = raw.options.map((o) => String(o ?? '').trim());
    } else {
      options = [
        String(raw.optionA ?? raw.a ?? '').trim(),
        String(raw.optionB ?? raw.b ?? '').trim(),
        String(raw.optionC ?? raw.c ?? '').trim(),
        String(raw.optionD ?? raw.d ?? '').trim(),
      ];
    }
    if (options.length !== 4 || options.some((o) => o.length === 0)) {
      errors.push('MCQ requires 4 non-empty options.');
    } else if (new Set(options.map((o) => o.toLowerCase())).size < 4) {
      errors.push('MCQ options must be distinct.');
    }
  }

  const effectiveFormat: QuestionFormat = fmt ?? 'mcq';
  const correctIndex = resolveCorrectIndex(raw.correctIndex ?? raw.answer, effectiveFormat);
  if (effectiveFormat === 'mcq' && (correctIndex < 0 || correctIndex > 3)) {
    errors.push('Correct answer must be 0–3 or A–D for MCQ.');
  }
  if (effectiveFormat === 'tf' && correctIndex !== 0 && correctIndex !== 1) {
    errors.push('Correct answer must be 0/1 or True/False for T/F.');
  }

  if (errors.length > 0) {
    return {
      invalid: {
        rowNumber,
        preview: stem ? stem.slice(0, 72) : '(empty stem)',
        errors,
      },
    };
  }

  const now = new Date().toISOString();
  const question: Question = {
    id: typeof raw.id === 'string' && /^[a-zA-Z0-9_\-]+$/.test(raw.id.trim()) ? raw.id.trim() : makeId('q'),
    subjectId,
    topic,
    format: effectiveFormat,
    category: normalizeCategory(raw.category),
    mindStyle: normalizeMindStyle(raw.mindStyle ?? raw.style),
    stem,
    options,
    correctIndex,
    explanation,
    ...(examTip ? { examTip } : {}),
    updatedAt: now,
  };

  return { question };
}

export function validateJsonQuestionImport(
  rawText: string,
  subjectId: string,
): ImportValidationResult {
  const { cleaned, notes } = cleanAiPastedInput(rawText);
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return {
      formatDetected: 'json',
      validRows: [],
      invalidRows: [{ rowNumber: 1, preview: 'JSON parse error', errors: ['Input is not valid JSON.'] }],
      cleaningNotes: notes,
    };
  }

  let list: unknown[] | null = null;
  let bundleMeta: BundleMeta | undefined;
  let formatDetected: 'json' | 'bundle' = 'json';

  if (Array.isArray(parsed)) {
    list = parsed;
  } else if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { questions?: unknown[] }).questions)) {
    const obj = parsed as Record<string, unknown>;
    list = obj.questions as unknown[];
    if (typeof obj.title === 'string' && obj.title.trim().length > 0) {
      formatDetected = 'bundle';
      const rawMins = Number(obj.recommendedMinutes ?? obj.durationMinutes ?? obj.minutes);
      const recommendedMinutes =
        Number.isFinite(rawMins) && rawMins >= 5 && rawMins <= 300
          ? Math.round(rawMins)
          : Math.max(15, Math.round(list.length * 1.5));
      bundleMeta = {
        title: obj.title.trim(),
        subtitle: typeof obj.subtitle === 'string' ? obj.subtitle.trim() : '',
        recommendedMinutes,
      };
    }
  }

  if (!list) {
    return {
      formatDetected: 'json',
      validRows: [],
      invalidRows: [
        {
          rowNumber: 1,
          preview: 'Root structure error',
          errors: [
            'JSON must be a question array [...] or a named exam bundle { title, recommendedMinutes, questions: [...] }.',
          ],
        },
      ],
      cleaningNotes: notes,
    };
  }

  const validRows: Question[] = [];
  const invalidRows: InvalidImportRow[] = [];

  list.forEach((item, idx) => {
    if (!item || typeof item !== 'object') {
      invalidRows.push({
        rowNumber: idx + 1,
        preview: String(item),
        errors: ['Row must be a JSON object.'],
      });
      return;
    }
    const { question, invalid } = validateQuestionRecord(
      item as Record<string, unknown>,
      idx + 1,
      subjectId,
    );
    if (question) validRows.push(question);
    if (invalid) invalidRows.push(invalid);
  });

  return {
    formatDetected,
    validRows,
    invalidRows,
    cleaningNotes: notes,
    bundleMeta,
  };
}

export function validateCsvQuestionImport(
  rawText: string,
  subjectId: string,
): ImportValidationResult {
  const { cleaned, notes } = cleanAiPastedInput(rawText);
  const rows = parseCsv(cleaned);
  if (rows.length < 2) {
    return {
      formatDetected: 'csv',
      validRows: [],
      invalidRows: [
        {
          rowNumber: 1,
          preview: 'CSV too short',
          errors: ['CSV must include a header row and at least one question row.'],
        },
      ],
      cleaningNotes: notes,
    };
  }

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const validRows: Question[] = [];
  const invalidRows: InvalidImportRow[] = [];

  for (let i = 1; i < rows.length; i++) {
    const cells = rows[i];
    const rec: Record<string, unknown> = {};
    headers.forEach((h, colIdx) => {
      const val = cells[colIdx] ?? '';
      if (h === 'mindstyle' || h === 'mind_style' || h === 'style') rec.mindStyle = val;
      else if (h === 'correctindex' || h === 'correct_index' || h === 'answer') rec.correctIndex = val;
      else if (h === 'optiona' || h === 'option_a' || h === 'a') rec.optionA = val;
      else if (h === 'optionb' || h === 'option_b' || h === 'b') rec.optionB = val;
      else if (h === 'optionc' || h === 'option_c' || h === 'c') rec.optionC = val;
      else if (h === 'optiond' || h === 'option_d' || h === 'd') rec.optionD = val;
      else if (h === 'examtips' || h === 'examtip' || h === 'exam_tip' || h === 'tip') rec.examTip = val;
      else rec[h] = val;
    });

    const { question, invalid } = validateQuestionRecord(rec, i + 1, subjectId);
    if (question) validRows.push(question);
    if (invalid) invalidRows.push(invalid);
  }

  return { formatDetected: 'csv', validRows, invalidRows, cleaningNotes: notes };
}

/**
 * Smart importer auto-detecting Named Exam Bundle, JSON Question Array, or CSV
 * after automatically stripping Markdown code fences and wrapper prose.
 */
export function validateSmartImport(
  rawText: string,
  subjectId: string,
  forcedFormat?: 'auto' | 'json' | 'csv',
): ImportValidationResult {
  const { cleaned } = cleanAiPastedInput(rawText);
  if (!cleaned) {
    return {
      formatDetected: forcedFormat === 'csv' ? 'csv' : 'json',
      validRows: [],
      invalidRows: [{ rowNumber: 1, preview: 'Empty input', errors: ['Paste JSON, an exam bundle, or CSV rows first.'] }],
      cleaningNotes: [],
    };
  }
  const looksLikeJson = cleaned.startsWith('[') || cleaned.startsWith('{');
  if (forcedFormat === 'csv' || (forcedFormat !== 'json' && !looksLikeJson)) {
    return validateCsvQuestionImport(rawText, subjectId);
  }
  return validateJsonQuestionImport(rawText, subjectId);
}

export function exportQuestionsToJson(questions: Question[]): string {
  return JSON.stringify(questions, null, 2);
}

export function exportExamBundleToJson(
  title: string,
  subtitle: string,
  recommendedMinutes: number,
  questions: Question[],
): string {
  return JSON.stringify(
    {
      title,
      subtitle,
      recommendedMinutes,
      questions: questions.map(({ id: _id, subjectId: _sid, updatedAt: _u, ...rest }) => rest),
    },
    null,
    2,
  );
}

export function exportQuestionsToCsv(questions: Question[]): string {
  const header = [
    'topic',
    'format',
    'category',
    'mindStyle',
    'stem',
    'optionA',
    'optionB',
    'optionC',
    'optionD',
    'correctIndex',
    'explanation',
    'examTip',
  ].join(',');

  const lines = questions.map((q) => {
    const [a = '', b = '', c = '', d = ''] = q.options;
    return [
      q.topic,
      q.format,
      q.category,
      q.mindStyle,
      q.stem,
      a,
      b,
      c,
      d,
      String(q.correctIndex),
      q.explanation,
      q.examTip ?? '',
    ]
      .map((cell) => escapeCsvCell(String(cell)))
      .join(',');
  });

  return [header, ...lines].join('\n');
}

export function getJsonTemplate(): string {
  return JSON.stringify(
    {
      title: 'Algorithms Midterm Practice',
      subtitle: 'Asymptotics, sorting, and hashing',
      recommendedMinutes: 30,
      questions: [
        {
          topic: 'Binary Search',
          format: 'mcq',
          category: 'problem-solving',
          mindStyle: 'doctor',
          stem: 'What is the worst-case time complexity of binary search on a sorted array of n elements?',
          options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
          correctIndex: 1,
          explanation: 'Each comparison halves the search interval, giving logarithmic worst-case time O(log n).',
          examTip: 'Verify the input is sorted before assuming O(log n).',
        },
        {
          topic: 'Hash Tables',
          format: 'tf',
          category: 'misunderstanding',
          mindStyle: 'non-doctor',
          stem: 'Hash tables always guarantee O(1) worst-case lookup time regardless of hash collisions.',
          options: ['True', 'False'],
          correctIndex: 1,
          explanation: 'Average lookup is O(1), but pathological collisions can degrade lookup to O(n).',
        },
      ],
    },
    null,
    2,
  );
}

export function getCsvTemplate(): string {
  return [
    'topic,format,category,mindStyle,stem,optionA,optionB,optionC,optionD,correctIndex,explanation,examTip',
    'Binary Search,mcq,problem-solving,doctor,"What is the worst-case time complexity of binary search?",O(1),O(log n),O(n),O(n log n),1,"Each comparison halves the remaining search space.","Confirm sorted precondition."',
    'Hash Tables,tf,misunderstanding,non-doctor,"Hash tables guarantee O(1) worst-case lookup even with heavy collisions.",True,False,,,1,"Average is O(1); worst case can degrade to O(n).","Watch for always/never wording."',
  ].join('\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
