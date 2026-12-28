import {
  ActiveExamSession,
  BreakdownRow,
  ChapterNumber,
  ExamResultSummary,
  MindFilter,
  Question,
  QuestionCategory,
  QuestionFormat,
  QuestionMindStyle,
} from '../types/exam';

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

export function resolveQuestions(
  questionIds: string[],
  questionMap: Record<string, Question> = {},
): Question[] {
  return questionIds.map((id) => questionMap[id]).filter(Boolean);
}

export function filterAndOrderQuestionIds(
  baseIds: string[],
  mindFilter: MindFilter,
  shuffle: boolean,
  seed: number,
  questionMap: Record<string, Question> = {},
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
  questionMap: Record<string, Question> = {},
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
  const groupMap = new Map<
    string,
    { label: string; chapterNum?: number; correct: number; total: number; answered: number }
  >();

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
    const groupLabel = q.chapter !== undefined ? `Chapter ${q.chapter}` : q.topic;
    const bucket = groupMap.get(groupKey) ?? {
      label: groupLabel,
      chapterNum: q.chapter,
      correct: 0,
      total: 0,
      answered: 0,
    };
    bucket.total++;
    if (isAnswered) bucket.answered++;
    if (isCorrect) bucket.correct++;
    groupMap.set(groupKey, bucket);
  }

  const orderedChapterRows = Array.from(groupMap.entries())
    .filter(([k]) => k.startsWith('ch-'))
    .sort(([, a], [, b]) => (a.chapterNum ?? 0) - (b.chapterNum ?? 0))
    .map(([, val]) => ({
      key: String(val.chapterNum ?? val.label),
      label: val.label,
      correct: val.correct,
      total: val.total,
      answered: val.answered,
    }));

  const topicRows = Array.from(groupMap.entries())
    .filter(([k]) => k.startsWith('topic-'))
    .map(([key, val]) => ({
      key,
      label: val.label,
      correct: val.correct,
      total: val.total,
      answered: val.answered,
    }));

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

export function isActiveSessionValid(
  session: ActiveExamSession | null | undefined,
  questionMap: Record<string, Question>,
  validSubjectIds?: ReadonlySet<string>,
): boolean {
  if (!session || !Array.isArray(session.questionIds) || session.questionIds.length === 0) {
    return false;
  }
  if (session.subjectId && validSubjectIds && !validSubjectIds.has(session.subjectId)) {
    return false;
  }
  return resolveQuestions(session.questionIds, questionMap).length > 0;
}
