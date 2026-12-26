export type ChapterNumber = 2 | 3 | 4 | 5 | 6 | 8 | 10;

export type QuestionFormat = 'mcq' | 'tf';

export type QuestionCategory =
  | 'knowledge'
  | 'misunderstanding'
  | 'conceptual'
  | 'problem-solving';

export type QuestionMindStyle = 'doctor' | 'non-doctor';

export type ExamMode = 'practice' | 'exam';

export type MindFilter = 'all' | 'doctor' | 'non-doctor';

export type DiagramKind =
  | { type: 'matrix'; title: string; cells: (string | number)[][]; highlight?: [number, number][]; caption?: string }
  | { type: 'adjacency-grid'; title: string; grid: number[][]; p: [number, number]; q: [number, number]; caption?: string }
  | { type: 'intensity-curves'; title: string; caption?: string }
  | { type: 'freq-filters'; title: string; mode: 'lpf' | 'hpf'; caption?: string }
  | { type: 'noise-pdfs'; title: string; caption?: string }
  | { type: 'hsi-model'; title: string; caption?: string }
  | { type: 'jpeg-pipeline'; title: string; caption?: string }
  | { type: 'quadtree'; title: string; caption?: string }
  | { type: 'hough-space'; title: string; caption?: string }
  | { type: 'histogram-bars'; title: string; levels: string[]; counts: number[]; caption?: string };

export interface Question {
  id: string;
  subjectId?: string;
  chapter?: ChapterNumber;
  topic: string;
  format: QuestionFormat;
  category: QuestionCategory;
  mindStyle: QuestionMindStyle;
  stem: string;
  /** Always length 4 for 'mcq', length 2 (['True', 'False']) for 'tf'. */
  options: string[];
  /** Zero-based index into options. */
  correctIndex: number;
  explanation: string;
  /** Optional concise note highlighting the exact trap or professor reasoning pattern. */
  examTip?: string;
  diagram?: DiagramKind;
  updatedAt?: string;
}

export interface ChapterMeta {
  number: ChapterNumber;
  title: string;
  shortTitle: string;
  summary: string;
  keyTopics: string[];
  recommendedMinutes: number;
}

export interface ExamDefinition {
  id: string;
  subjectId?: string;
  kind: 'chapter' | 'final' | 'custom' | 'missed-review';
  title: string;
  subtitle: string;
  chapter?: ChapterNumber;
  finalIndex?: 1 | 2 | 3;
  recommendedMinutes: number;
  questionIds: string[];
  isBuiltIn?: boolean;
  updatedAt?: string;
}

export interface ActiveExamSession {
  examId: string;
  subjectId?: string;
  subjectName?: string;
  examTitle: string;
  examKind: 'chapter' | 'final' | 'custom' | 'missed-review';
  chapter?: ChapterNumber;
  finalIndex?: 1 | 2 | 3;
  mode: ExamMode;
  mindFilter: MindFilter;
  questionIds: string[];
  answers: Record<string, number>;
  flaggedIds: string[];
  currentIndex: number;
  startedAt: string;
  elapsedSeconds: number;
  timeLimitSeconds: number | null;
}

export interface BreakdownRow {
  key: string;
  label: string;
  correct: number;
  total: number;
  answered: number;
  accuracy: number;
}

export interface ExamResultSummary {
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  scorePercent: number;
  byFormat: BreakdownRow[];
  byMindStyle: BreakdownRow[];
  byCategory: BreakdownRow[];
  byChapter: BreakdownRow[];
  missedIds: string[];
}

export interface ExamAttemptRecord {
  id: string;
  examId: string;
  subjectId?: string;
  subjectName?: string;
  examTitle: string;
  examKind: 'chapter' | 'final' | 'custom' | 'missed-review';
  chapter?: ChapterNumber;
  finalIndex?: 1 | 2 | 3;
  mode: ExamMode;
  mindFilter: MindFilter;
  completedAt: string;
  durationSeconds: number;
  questionIds: string[];
  answers: Record<string, number>;
  flaggedIds: string[];
  summary: ExamResultSummary;
}

export type AppView = 'overview' | 'chapters' | 'finals' | 'analysis' | 'history' | 'runner' | 'results';

export type WorkspaceView =
  | 'dashboard'
  | 'subject'
  | 'history'
  | 'leaderboard'
  | 'pool'
  | 'settings'
  | 'runner'
  | 'results';

export type SubjectTab = 'exams' | 'analysis';

export interface Grade {
  id: string;
  name: string;
  order: number;
  updatedAt?: string;
}

export interface Semester {
  id: string;
  gradeId: string;
  name: string;
  order: number;
  updatedAt?: string;
}

export interface Subject {
  id: string;
  semesterId: string;
  name: string;
  code: string;
  description: string;
  order: number;
  isBuiltInDip?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface WorkspaceState {
  schemaVersion: 2;
  grades: Grade[];
  semesters: Semester[];
  subjects: Subject[];
  customQuestions: Question[];
  questionOverrides: Record<string, Question>;
  deletedBuiltInQuestionIds: string[];
  customExams: ExamDefinition[];
  examOverrides: Record<string, ExamDefinition>;
  deletedBuiltInExamIds: string[];
}

export interface WorkspaceBackupEnvelope {
  app: 'IT Exam Studio';
  schemaVersion: 2;
  exportedAt: string;
  workspace: WorkspaceState;
  history: ExamAttemptRecord[];
}

// ---------- Cloud, Sync, Leaderboard & Global Pool ----------

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  shareScoresOnLeaderboard: boolean;
  lastSyncedAt?: string;
  updatedAt: string;
}

export interface SyncMeta {
  lastSyncedAt?: string;
  lastSyncedUid?: string;
}

export type SyncCollectionKey =
  | 'grades'
  | 'semesters'
  | 'subjects'
  | 'exams'
  | 'questions'
  | 'history';

export type SyncResolutionChoice = 'local' | 'cloud';

export interface SyncDiffItem {
  key: string; // `${collection}:${id}`
  collection: SyncCollectionKey;
  id: string;
  label: string;
  detail: string;
  status: 'local-only' | 'cloud-only' | 'conflict';
  localUpdatedAt?: string;
  cloudUpdatedAt?: string;
  localMeta?: string;
  cloudMeta?: string;
}

export interface SyncDiffReport {
  localOnly: SyncDiffItem[];
  cloudOnly: SyncDiffItem[];
  conflicts: SyncDiffItem[];
  inSyncCount: number;
}

export interface LeaderboardEntry {
  id: string;
  ownerUid: string;
  displayName: string;
  photoURL?: string;
  subjectName: string;
  examTitle: string;
  bestScorePercent: number;
  latestScorePercent: number;
  correctCount?: number;
  totalCount?: number;
  attemptsCount: number;
  updatedAt: string;
}

export interface GlobalPoolExamSummary {
  title: string;
  subtitle: string;
  recommendedMinutes: number;
  questionIds: string[];
}

export interface GlobalPoolItem {
  id: string;
  authorUid: string;
  authorName: string;
  kind: 'exam' | 'subject';
  title: string;
  description: string;
  subjectName: string;
  gradeTag: string;
  examCount: number;
  questionCount: number;
  mcqCount: number;
  tfCount: number;
  examsSummary: GlobalPoolExamSummary[];
  createdAt: string;
  updatedAt: string;
}
