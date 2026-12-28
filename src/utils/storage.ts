import { ActiveExamSession, ExamAttemptRecord, SyncMeta, WorkspaceState } from '../types/exam';
import {
  createInitialWorkspace,
  normalizeAttemptHistory,
  normalizeWorkspaceState,
} from './workspaceStore';

const WORKSPACE_KEY = 'it-exam-studio:workspace:v2';
const LEGACY_WORKSPACE_KEY = 'it-exam-studio:workspace:v1';
const SESSION_KEY = 'it-exam-studio:active-session:v2';
const LEGACY_SESSION_KEY = 'dip-exam-studio:active-session:v1';
const HISTORY_KEY = 'dip-exam-studio:history:v1';
const THEME_KEY = 'dip-exam-studio:theme:v1';
const LANG_KEY = 'it-exam-studio:lang:v1';
const SYNC_META_KEY = 'it-exam-studio:sync-meta:v1';
const SIDEBAR_COLLAPSED_KEY = 'it-exam-studio:sidebar-collapsed:v1';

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
    // Discard obsolete v1 seeded workspace key so old Grade 1–4 seeds never reappear
    window.localStorage.removeItem(LEGACY_WORKSPACE_KEY);
    const raw = window.localStorage.getItem(WORKSPACE_KEY);
    if (!raw) {
      return createInitialWorkspace();
    }
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    if (
      !parsed ||
      !Array.isArray(parsed.grades) ||
      !Array.isArray(parsed.semesters) ||
      !Array.isArray(parsed.subjects)
    ) {
      return createInitialWorkspace();
    }
    return normalizeWorkspaceState(parsed);
  } catch {
    return createInitialWorkspace();
  }
}

export function clearLocalWorkspaceStorage(): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.removeItem(LEGACY_WORKSPACE_KEY);
    window.localStorage.removeItem(WORKSPACE_KEY);
    window.localStorage.removeItem(LEGACY_SESSION_KEY);
    window.localStorage.removeItem(SESSION_KEY);
    window.localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Ignore storage errors gracefully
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

export function loadSidebarCollapsed(): boolean {
  if (!canUseStorage()) return true;
  try {
    const saved = window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
    if (saved === '0') return false;
    if (saved === '1') return true;
  } catch {
    // Ignore
  }
  return true;
}

export function saveSidebarCollapsed(collapsed: boolean): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? '1' : '0');
  } catch {
    // Ignore
  }
}

export function loadActiveSession(): ActiveExamSession | null {
  if (!canUseStorage()) return null;
  try {
    // Discard obsolete v1 active exam session so ghost banners never linger
    window.localStorage.removeItem(LEGACY_SESSION_KEY);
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
    return Array.isArray(parsed) ? normalizeAttemptHistory(parsed) : [];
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

export function loadLanguagePreference(): 'en' | 'ar' {
  if (!canUseStorage()) return 'en';
  try {
    const saved = window.localStorage.getItem(LANG_KEY);
    if (saved === 'ar' || saved === 'en') return saved;
  } catch {
    // Ignore
  }
  return 'en';
}

export function saveLanguagePreference(lang: 'en' | 'ar'): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(LANG_KEY, lang);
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
