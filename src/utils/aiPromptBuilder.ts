export type AiSchemaMode = 'bundle' | 'array';

export interface AiPromptConfig {
  schemaMode: AiSchemaMode;
  subjectName: string;
  subjectCode?: string;
  totalQuestions: number;
  mcqPercent: number;
  doctorPercent: number;
  topicFocus?: string;
  examTitle?: string;
  examSubtitle?: string;
  recommendedMinutes?: number;
  includeCognitiveBalance?: boolean;
}

export interface AiPromptSplits {
  total: number;
  mcqCount: number;
  tfCount: number;
  mcqPercent: number;
  tfPercent: number;
  doctorCount: number;
  nonDoctorCount: number;
  doctorPercent: number;
  nonDoctorPercent: number;
  perCategory: number;
  remainderCategory: number;
}

export function computePromptSplits(
  totalQuestions: number,
  mcqPercent: number,
  doctorPercent: number,
): AiPromptSplits {
  const total = Math.max(1, Math.min(200, Math.round(Number(totalQuestions) || 1)));
  const clampedMcqPct = Math.max(0, Math.min(100, Math.round(Number(mcqPercent) || 0)));
  const clampedDocPct = Math.max(0, Math.min(100, Math.round(Number(doctorPercent) || 0)));

  const mcqCount = Math.round((total * clampedMcqPct) / 100);
  const tfCount = total - mcqCount;

  const doctorCount = Math.round((total * clampedDocPct) / 100);
  const nonDoctorCount = total - doctorCount;

  return {
    total,
    mcqCount,
    tfCount,
    mcqPercent: Math.round((mcqCount / total) * 100),
    tfPercent: Math.round((tfCount / total) * 100),
    doctorCount,
    nonDoctorCount,
    doctorPercent: Math.round((doctorCount / total) * 100),
    nonDoctorPercent: Math.round((nonDoctorCount / total) * 100),
    perCategory: Math.floor(total / 4),
    remainderCategory: total % 4,
  };
}

export function buildAiExamPrompt(config: AiPromptConfig): string {
  const splits = computePromptSplits(
    config.totalQuestions,
    config.mcqPercent,
    config.doctorPercent,
  );
  const subjectLabel = config.subjectCode?.trim()
    ? `${config.subjectName.trim()} (${config.subjectCode.trim()})`
    : config.subjectName.trim() || 'IT Subject';
  const focus = config.topicFocus?.trim();
  const title = config.examTitle?.trim() || `${config.subjectName.trim() || 'Subject'} Practice Exam`;
  const subtitle = config.examSubtitle?.trim() || (focus ? `Focused on ${focus}` : `Balanced ${splits.total}-question assessment`);
  const minutes = Math.max(5, Math.min(300, Math.round(Number(config.recommendedMinutes) || Math.max(15, Math.round(splits.total * 1.5)))));
  const includeCognitive = config.includeCognitiveBalance !== false;

  const headerLines = [
    `Generate exactly ${splits.total} exam questions for "${subjectLabel}" formatted strictly for IT Exam Studio import.`,
    focus ? `Topic / chapter scope: ${focus}.` : 'Scope: Cover the core concepts thoroughly with no duplicate or near-duplicate questions.',
  ];

  const distributionLines = [
    '',
    'Required exact distribution:',
    `- Total questions: ${splits.total}`,
    `- Format split: ${splits.mcqCount} "mcq" (4 distinct options) and ${splits.tfCount} "tf" (["True", "False"])`,
    `- Mind style split: ${splits.doctorCount} "doctor" (exam-professor style, subtle phrasing, trap distractors, definition precision) and ${splits.nonDoctorCount} "non-doctor" (direct textbook, conceptual intuition, worked problem-solving)`,
  ];

  if (includeCognitive) {
    const remNote = splits.remainderCategory > 0 ? ` (distribute the remaining ${splits.remainderCategory} evenly)` : '';
    distributionLines.push(
      `- Cognitive categories: aim for ~${splits.perCategory} each across "knowledge", "misunderstanding", "conceptual", and "problem-solving"${remNote}`,
    );
  }

  const rulesLines = [
    '',
    'Strict JSON field rules:',
    '- "topic": short string (2–5 words)',
    '- "format": "mcq" or "tf"',
    '- "category": "knowledge" | "misunderstanding" | "conceptual" | "problem-solving"',
    '- "mindStyle": "doctor" | "non-doctor"',
    '- "stem": clear, self-contained question string (min 10 characters)',
    '- "options": array of EXACTLY 4 distinct non-empty strings for "mcq", or EXACTLY ["True", "False"] for "tf"',
    '- "correctIndex": integer 0–3 for "mcq", or 0 (True) / 1 (False) for "tf"',
    '- "explanation": concise explanation proving why the answer is right',
    '- "examTip": optional short note flagging a trap or quick rule',
    '',
    'Output rules:',
    '- Return RAW valid JSON only — no intro text, no summary, no comments, no trailing commas.',
  ];

  const exampleQuestionMcq = {
    topic: 'Core Topic',
    format: 'mcq',
    category: 'conceptual',
    mindStyle: 'doctor',
    stem: 'Replace with a complete, unambiguous multiple-choice question stem.',
    options: ['Option A', 'Option B', 'Option C', 'Option D'],
    correctIndex: 1,
    explanation: 'State clearly why Option B is correct and why distractors fail.',
    examTip: 'Highlight the key trap or precondition.',
  };

  const exampleQuestionTf = {
    topic: 'Common Trap',
    format: 'tf',
    category: 'misunderstanding',
    mindStyle: 'non-doctor',
    stem: 'Replace with a precise True/False statement testing a common misconception.',
    options: ['True', 'False'],
    correctIndex: 1,
    explanation: 'Explain what makes the statement False.',
  };

  const schemaExample =
    config.schemaMode === 'bundle'
      ? JSON.stringify(
          {
            title,
            subtitle,
            recommendedMinutes: minutes,
            questions: [exampleQuestionMcq, exampleQuestionTf],
          },
          null,
          2,
        )
      : JSON.stringify([exampleQuestionMcq, exampleQuestionTf], null, 2);

  const schemaHeader =
    config.schemaMode === 'bundle'
      ? ['', 'Exact JSON schema (Named Exam Bundle):']
      : ['', 'Exact JSON schema (JSON Question Array):'];

  return [
    ...headerLines,
    ...distributionLines,
    ...rulesLines,
    ...schemaHeader,
    schemaExample,
  ].join('\n');
}

/** Single fixed copy-ready sample schema prompt for generating or converting exam JSON bundles. */
export const SAMPLE_EXAM_SCHEMA_PROMPT = [
  'Convert the attached exam material into a valid JSON object matching this exact schema.',
  'Return ONLY raw valid JSON (no intro text, comments, or trailing commas).',
  '',
  'Rules:',
  '- "format": "mcq" (4 distinct options) or "tf" (exact options ["True", "False"]).',
  '- "category": "knowledge" | "misunderstanding" | "conceptual" | "problem-solving".',
  '- "mindStyle": "doctor" | "non-doctor".',
  '- "correctIndex": 0-based integer (0–3 for mcq, 0=True / 1=False for tf).',
  '- "examTip": optional short note.',
  '',
  JSON.stringify(
    {
      title: 'Subject Final Practice',
      subtitle: 'Chapters 1–5',
      recommendedMinutes: 60,
      questions: [
        {
          topic: 'Core Concept',
          format: 'mcq',
          category: 'conceptual',
          mindStyle: 'doctor',
          stem: 'Clear, unambiguous multiple-choice question?',
          options: ['Option A', 'Option B', 'Option C', 'Option D'],
          correctIndex: 1,
          explanation: 'Why Option B is correct.',
          examTip: 'Key trap to watch for.',
        },
        {
          topic: 'Common Trap',
          format: 'tf',
          category: 'misunderstanding',
          mindStyle: 'non-doctor',
          stem: 'Clear True/False statement testing a misconception.',
          options: ['True', 'False'],
          correctIndex: 1,
          explanation: 'Why the statement is False.',
        },
      ],
    },
    null,
    2,
  ),
].join('\n');
