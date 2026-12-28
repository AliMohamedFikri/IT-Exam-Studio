import { ActiveExamSession, ExamAttemptRecord, Question, SyncMeta, WorkspaceState } from '../types/exam';
import {
  createInitialWorkspace,
  ensureNetworkWirelessSeed,
  migrateLegacyHistory,
} from './workspaceStore';

const WORKSPACE_KEY = 'it-exam-studio:workspace:v1';
const NW_SEED_FLAG_KEY = 'it-exam-studio:seed:nw-v1';
const SESSION_KEY = 'dip-exam-studio:active-session:v1';
const HISTORY_KEY = 'dip-exam-studio:history:v1';
const THEME_KEY = 'dip-exam-studio:theme:v1';
const SYNC_META_KEY = 'it-exam-studio:sync-meta:v1';

function canUseStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function loadWorkspace(): WorkspaceState {
  if (!canUseStorage()) return createInitialWorkspace();
  try {
    const raw = window.localStorage.getItem(WORKSPACE_KEY);
    if (!raw) {
      window.localStorage.setItem(NW_SEED_FLAG_KEY, '1');
      return createInitialWorkspace();
    }
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    if (
      !parsed ||
      !Array.isArray(parsed.grades) ||
      !Array.isArray(parsed.semesters) ||
      !Array.isArray(parsed.subjects)
    ) {
      window.localStorage.setItem(NW_SEED_FLAG_KEY, '1');
      return createInitialWorkspace();
    }
    // Migrate v1 workspaces seamlessly by stripping any legacy folders/notes/folderId fields
    const cleanQuestions = Array.isArray(parsed.customQuestions)
      ? parsed.customQuestions.map(({ folderId: _f, ...q }: Question & { folderId?: string }) => q)
      : [];
    const hydrated: WorkspaceState = {
      schemaVersion: 2,
      grades: parsed.grades,
      semesters: parsed.semesters,
      subjects: parsed.subjects,
      customQuestions: cleanQuestions,
      questionOverrides:
        parsed.questionOverrides && typeof parsed.questionOverrides === 'object'
          ? parsed.questionOverrides
          : {},
      deletedBuiltInQuestionIds: Array.isArray(parsed.deletedBuiltInQuestionIds)
        ? parsed.deletedBuiltInQuestionIds
        : [],
      customExams: Array.isArray(parsed.customExams) ? parsed.customExams : [],
      examOverrides:
        parsed.examOverrides && typeof parsed.examOverrides === 'object'
          ? parsed.examOverrides
          : {},
      deletedBuiltInExamIds: Array.isArray(parsed.deletedBuiltInExamIds)
        ? parsed.deletedBuiltInExamIds
        : [],
    };

    if (!window.localStorage.getItem(NW_SEED_FLAG_KEY)) {
      const seeded = ensureNetworkWirelessSeed(hydrated);
      window.localStorage.setItem(NW_SEED_FLAG_KEY, '1');
      if (seeded.added) {
        saveWorkspace(seeded.ws);
        return seeded.ws;
      }
    }

    return hydrated;
  } catch {
    return createInitialWorkspace();
  }
}

export function saveWorkspace(workspace: WorkspaceState): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(WORKSPACE_KEY, JSON.stringify(workspace));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadActiveSession(): ActiveExamSession | null {
  if (!canUseStorage()) return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveExamSession;
    if (!parsed || !Array.isArray(parsed.questionIds) || parsed.questionIds.length === 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveSession(session: ActiveExamSession | null): void {
  if (!canUseStorage()) return;
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_KEY);
    } else {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadAttemptHistory(): ExamAttemptRecord[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? migrateLegacyHistory(parsed) : [];
  } catch {
    return [];
  }
}

export function saveAttemptHistory(history: ExamAttemptRecord[]): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 100)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadThemePreference(): 'light' | 'dark' {
  if (!canUseStorage()) return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore
  }
  return 'light';
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore
  }
}

export function loadSyncMeta(): SyncMeta {
  if (!canUseStorage()) return {};
  try {
    const raw = window.localStorage.getItem(SYNC_META_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as SyncMeta;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveSyncMeta(meta: SyncMeta): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(SYNC_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore
  }
}
