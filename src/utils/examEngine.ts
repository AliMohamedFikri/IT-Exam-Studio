import {
  BreakdownRow,
  ChapterNumber,
  ExamDefinition,
  ExamResultSummary,
  MindFilter,
  Question,
  QuestionCategory,
  QuestionFormat,
  QuestionMindStyle,
} from '../types/exam';
import {
  ALL_QUESTIONS,
  CHAPTER_META,
  CHAPTER_ORDER,
  QUESTIONS_BY_CHAPTER,
  QUESTIONS_BY_ID,
} from '../data/chapters';
import { NW_CHAPTER_META, NW_SUBJECT_ID } from '../data/networkWireless';

export const CATEGORY_LABELS: Record<QuestionCategory, string> = {
  knowledge: 'Knowledge',
  misunderstanding: 'Misunderstanding & Traps',
  conceptual: 'Conceptual',
  'problem-solving': 'Problem Solving',
};

export const FORMAT_LABELS: Record<QuestionFormat, string> = {
  mcq: 'Multiple Choice (4 Choices)',
  tf: 'True / False',
};

export const MIND_LABELS: Record<QuestionMindStyle, string> = {
  doctor: 'Doctor-Mind Style',
  'non-doctor': 'Non-Doctor Style',
};

/**
 * Deterministic PRNG (Mulberry32) so final exams stay identical across reloads
 * while supporting optional question shuffling inside a session.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function deterministicShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  const rand = mulberry32(seed);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildChapterExams(): ExamDefinition[] {
  return CHAPTER_ORDER.map((chapter) => {
    const meta = CHAPTER_META[chapter];
    const qs = QUESTIONS_BY_CHAPTER[chapter];
    return {
      id: `chapter-${chapter}`,
      kind: 'chapter',
      title: `Chapter ${chapter}: ${meta.title}`,
      subtitle: `${qs.length} questions · 85% MCQ / 15% T/F · 50% Doctor-Mind / 50% Non-Doctor`,
      chapter,
      recommendedMinutes: meta.recommendedMinutes,
      questionIds: qs.map((q) => q.id),
    };
  });
}

/**
 * Builds 3 DISJOINT (zero-overlap) 90-question Final Module Exams spanning all 7 chapters.
 *
 * Exact per-final counts (each = 90 questions):
 * - Format: 77 MCQ (85.6%) + 13 T/F (14.4%)  [closest integer split to 85% / 15%: 90 * 0.85 = 76.5]
 * - Mind Style: 45 Doctor-Mind (50.0%) + 45 Non-Doctor (50.0%)
 * - Inside Doctor (45): 38 MCQ + 7 T/F (Final 1, 2) or 39 MCQ + 6 T/F — wait let's balance cleanly:
 *   Per chapter we have 25 doctor-MCQ, 5 doctor-TF, 26 non-doctor-MCQ, 4 non-doctor-TF.
 *   Across 7 chapters: 175 d-MCQ, 35 d-TF, 182 n-MCQ, 28 n-TF = 420 total.
 *   Notice: 3 * 38 = 114 <= 175 d-MCQ, 3 * 7 = 21 <= 35 d-TF, 3 * 39 = 117 <= 182 n-MCQ, 3 * 6 = 18 <= 28 n-TF!
 *   Sum per final: (38 + 39) = 77 MCQ, (7 + 6) = 13 T/F -> TOTAL = 90!
 *   Doctor per final: 38 + 7 = 45 (EXACT 50.0%)!
 *   Non-Doctor per final: 39 + 6 = 45 (EXACT 50.0%)!
 */
export function buildFinalExams(): ExamDefinition[] {
  // Exact per-chapter allocations across each of the 3 disjoint finals (sum = 90 each)
  // Every chapter contributes 12 or 13 questions per final (total <= 39 out of 60 per chapter).
  const chapterTotalPerFinal: Record<ChapterNumber, [number, number, number]> = {
    2: [13, 13, 12],
    3: [13, 13, 13],
    4: [13, 13, 13],
    5: [13, 13, 13],
    6: [12, 12, 13],
    8: [13, 13, 13],
    10: [13, 13, 13],
  };

  // Explicit per-final bucket targets by (chapter, mind, format) ensuring zero exhaustion & exact totals:
  // Totals across 3 finals:
  //   d-MCQ: 38 each (5-6 per chapter per final -> max 17 of 25 used)
  //   n-MCQ: 39 each (5-6 per chapter per final -> max 18 of 26 used)
  //   d-TF:  7 each (1 per chapter per final -> 3 of 5 used!)
  //   n-TF:  6 each (1 from 6 chapters per final -> 2-3 of 4 used!)
  const finals: [string[], string[], string[]] = [[], [], []];

  // Track running counts of d-MCQ and n-MCQ per final
  const dMcqTarget = [38, 38, 38];
  const nMcqTarget = [39, 39, 39];
  const dMcqCount = [0, 0, 0];
  const nMcqCount = [0, 0, 0];

  // Track per-chapter TF pools
  const poolsByCh = CHAPTER_ORDER.reduce((acc, ch) => {
    const qs = QUESTIONS_BY_CHAPTER[ch];
    acc[ch] = {
      dMcq: deterministicShuffle(qs.filter((q) => q.mindStyle === 'doctor' && q.format === 'mcq'), ch * 101 + 1),
      nMcq: deterministicShuffle(qs.filter((q) => q.mindStyle === 'non-doctor' && q.format === 'mcq'), ch * 101 + 2),
      dTf: deterministicShuffle(qs.filter((q) => q.mindStyle === 'doctor' && q.format === 'tf'), ch * 101 + 3),
      nTf: deterministicShuffle(qs.filter((q) => q.mindStyle === 'non-doctor' && q.format === 'tf'), ch * 101 + 4),
    };
    return acc;
  }, {} as Record<ChapterNumber, { dMcq: Question[]; nMcq: Question[]; dTf: Question[]; nTf: Question[] }>);

  // Assign T/F cleanly: every final gets 1 d-TF from all 7 chapters = 7 d-TF,
  // and 1 n-TF from 6 of 7 chapters (rotating skipped chapter) = 6 n-TF.
  const skippedNtfChapter: ChapterNumber[] = [6, 2, 10];
  for (let f = 0; f < 3; f++) {
    for (const ch of CHAPTER_ORDER) {
      const dTfQ = poolsByCh[ch].dTf.shift();
      if (dTfQ) finals[f].push(dTfQ.id);
      if (ch !== skippedNtfChapter[f]) {
        const nTfQ = poolsByCh[ch].nTf.shift();
        if (nTfQ) finals[f].push(nTfQ.id);
      }
    }
  }

  // Now assign remaining MCQ slots per chapter per final while hitting exact dMcq=38, nMcq=39
  for (let f = 0; f < 3; f++) {
    for (const ch of CHAPTER_ORDER) {
      const totalForCh = chapterTotalPerFinal[ch][f];
      const tfAlready = 1 + (ch !== skippedNtfChapter[f] ? 1 : 0);
      const mcqNeeded = totalForCh - tfAlready;

      for (let i = 0; i < mcqNeeded; i++) {
        const remD = dMcqTarget[f] - dMcqCount[f];
        const remN = nMcqTarget[f] - nMcqCount[f];
        // Choose whichever bucket needs more (alternate nicely on ties)
        const pickDoctor =
          remD > remN || (remD === remN && (i + ch + f) % 2 === 0);

        if (pickDoctor && remD > 0 && poolsByCh[ch].dMcq.length > 0) {
          finals[f].push(poolsByCh[ch].dMcq.shift()!.id);
          dMcqCount[f]++;
        } else if (remN > 0 && poolsByCh[ch].nMcq.length > 0) {
          finals[f].push(poolsByCh[ch].nMcq.shift()!.id);
          nMcqCount[f]++;
        } else if (poolsByCh[ch].dMcq.length > 0) {
          finals[f].push(poolsByCh[ch].dMcq.shift()!.id);
          dMcqCount[f]++;
        }
      }
    }
  }

  const descriptions = [
    'Full-curriculum module exam covering Chapters 2, 3, 4, 5, 6, 8, and 10 with balanced difficulty and zero overlap with Finals 2 & 3.',
    'Independent full-curriculum module exam with an entirely distinct 90-question set emphasizing mixed traps, theory, and calculations.',
    'Final comprehensive dress-rehearsal exam featuring 90 unique questions spanning every core topic across all 7 chapters.',
  ];

  return ([1, 2, 3] as const).map((idx, i) => ({
    id: `final-${idx}`,
    kind: 'final',
    title: `Final DIP Module Exam ${idx}`,
    subtitle: descriptions[i],
    finalIndex: idx,
    recommendedMinutes: 90,
    questionIds: deterministicShuffle(finals[i], 9000 + idx * 77),
  }));
}

export const CHAPTER_EXAMS: ExamDefinition[] = buildChapterExams();
export const FINAL_EXAMS: ExamDefinition[] = buildFinalExams();

export function getExamById(id: string): ExamDefinition | undefined {
  return [...CHAPTER_EXAMS, ...FINAL_EXAMS].find((e) => e.id === id);
}

export function resolveQuestions(
  questionIds: string[],
  questionMap: Record<string, Question> = QUESTIONS_BY_ID,
): Question[] {
  return questionIds.map((id) => questionMap[id]).filter(Boolean);
}

export function filterAndOrderQuestionIds(
  baseIds: string[],
  mindFilter: MindFilter,
  shuffle: boolean,
  seed: number,
  questionMap: Record<string, Question> = QUESTIONS_BY_ID,
): string[] {
  const filtered =
    mindFilter === 'all'
      ? baseIds
      : baseIds.filter((id) => questionMap[id]?.mindStyle === mindFilter);
  return shuffle ? deterministicShuffle(filtered, seed) : filtered;
}

export function countQuestionStats(questions: Question[]) {
  const total = questions.length;
  const mcq = questions.filter((q) => q.format === 'mcq').length;
  const tf = questions.filter((q) => q.format === 'tf').length;
  const doctor = questions.filter((q) => q.mindStyle === 'doctor').length;
  const nonDoctor = questions.filter((q) => q.mindStyle === 'non-doctor').length;

  const byCategory: Record<QuestionCategory, number> = {
    knowledge: 0,
    misunderstanding: 0,
    conceptual: 0,
    'problem-solving': 0,
  };
  for (const q of questions) byCategory[q.category]++;

  const byChapter: Partial<Record<ChapterNumber, number>> = {};
  for (const q of questions) {
    if (q.chapter !== undefined) {
      byChapter[q.chapter] = (byChapter[q.chapter] ?? 0) + 1;
    }
  }

  return {
    total,
    mcq,
    tf,
    mcqPercent: total ? Math.round((mcq / total) * 1000) / 10 : 0,
    tfPercent: total ? Math.round((tf / total) * 1000) / 10 : 0,
    doctor,
    nonDoctor,
    doctorPercent: total ? Math.round((doctor / total) * 1000) / 10 : 0,
    nonDoctorPercent: total ? Math.round((nonDoctor / total) * 1000) / 10 : 0,
    byCategory,
    byChapter,
  };
}

function makeBreakdown(
  entries: { key: string; label: string; correct: number; total: number; answered: number }[],
): BreakdownRow[] {
  return entries.map((e) => ({
    ...e,
    accuracy: e.total > 0 ? Math.round((e.correct / e.total) * 1000) / 10 : 0,
  }));
}

export function evaluateExam(
  questionIds: string[],
  answers: Record<string, number>,
  questionMap: Record<string, Question> = QUESTIONS_BY_ID,
): ExamResultSummary {
  const questions = resolveQuestions(questionIds, questionMap);
  const totalQuestions = questions.length;

  let answeredCount = 0;
  let correctCount = 0;
  const missedIds: string[] = [];

  const fmtMap: Record<QuestionFormat, { correct: number; total: number; answered: number }> = {
    mcq: { correct: 0, total: 0, answered: 0 },
    tf: { correct: 0, total: 0, answered: 0 },
  };
  const mindMap: Record<QuestionMindStyle, { correct: number; total: number; answered: number }> = {
    doctor: { correct: 0, total: 0, answered: 0 },
    'non-doctor': { correct: 0, total: 0, answered: 0 },
  };
  const catMap: Record<QuestionCategory, { correct: number; total: number; answered: number }> = {
    knowledge: { correct: 0, total: 0, answered: 0 },
    misunderstanding: { correct: 0, total: 0, answered: 0 },
    conceptual: { correct: 0, total: 0, answered: 0 },
    'problem-solving': { correct: 0, total: 0, answered: 0 },
  };
  const groupMap = new Map<string, { label: string; correct: number; total: number; answered: number }>();

  for (const q of questions) {
    const selected = answers[q.id];
    const isAnswered = selected !== undefined;
    const isCorrect = isAnswered && selected === q.correctIndex;

    if (isAnswered) answeredCount++;
    if (isCorrect) correctCount++;
    else missedIds.push(q.id);

    fmtMap[q.format].total++;
    mindMap[q.mindStyle].total++;
    catMap[q.category].total++;
    if (isAnswered) {
      fmtMap[q.format].answered++;
      mindMap[q.mindStyle].answered++;
      catMap[q.category].answered++;
    }
    if (isCorrect) {
      fmtMap[q.format].correct++;
      mindMap[q.mindStyle].correct++;
      catMap[q.category].correct++;
    }

    const groupKey = q.chapter !== undefined ? `ch-${q.chapter}` : `topic-${q.topic}`;
    const isNwQuestion = q.subjectId === NW_SUBJECT_ID || q.id.startsWith('nw-');
    const chapterMeta =
      q.chapter !== undefined
        ? (isNwQuestion ? NW_CHAPTER_META[q.chapter] : CHAPTER_META[q.chapter]) ?? CHAPTER_META[q.chapter]
        : undefined;
    const groupLabel =
      q.chapter !== undefined
        ? `Ch ${q.chapter}: ${chapterMeta?.shortTitle ?? `Chapter ${q.chapter}`}`
        : q.topic;
    const bucket = groupMap.get(groupKey) ?? { label: groupLabel, correct: 0, total: 0, answered: 0 };
    bucket.total++;
    if (isAnswered) bucket.answered++;
    if (isCorrect) bucket.correct++;
    groupMap.set(groupKey, bucket);
  }

  const orderedChapterRows = CHAPTER_ORDER.filter((ch) => groupMap.has(`ch-${ch}`)).map((ch) => ({
    key: String(ch),
    ...groupMap.get(`ch-${ch}`)!,
  }));
  const topicRows = Array.from(groupMap.entries())
    .filter(([k]) => k.startsWith('topic-'))
    .map(([key, val]) => ({ key, ...val }));

  return {
    totalQuestions,
    answeredCount,
    correctCount,
    incorrectCount: answeredCount - correctCount,
    unansweredCount: totalQuestions - answeredCount,
    scorePercent: totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 1000) / 10 : 0,
    byFormat: makeBreakdown([
      { key: 'mcq', label: FORMAT_LABELS.mcq, ...fmtMap.mcq },
      { key: 'tf', label: FORMAT_LABELS.tf, ...fmtMap.tf },
    ]),
    byMindStyle: makeBreakdown([
      { key: 'doctor', label: MIND_LABELS.doctor, ...mindMap.doctor },
      { key: 'non-doctor', label: MIND_LABELS['non-doctor'], ...mindMap['non-doctor'] },
    ]),
    byCategory: makeBreakdown(
      (['knowledge', 'misunderstanding', 'conceptual', 'problem-solving'] as QuestionCategory[]).map(
        (key) => ({ key, label: CATEGORY_LABELS[key], ...catMap[key] }),
      ),
    ),
    byChapter: makeBreakdown([...orderedChapterRows, ...topicRows]),
    missedIds,
  };
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${hrs}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

export function getBankOverviewStats() {
  return countQuestionStats(ALL_QUESTIONS);
}
