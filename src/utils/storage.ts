const THEME_KEY = 'dip-exam-studio:theme:v1';
const LANG_KEY = 'it-exam-studio:lang:v1';
const SIDEBAR_COLLAPSED_KEY = 'it-exam-studio:sidebar-collapsed:v1';

// Obsolete offline/local-data keys purged once offline mode is retired.
const OBSOLETE_LOCAL_DATA_KEYS = [
  'it-exam-studio:workspace:v2',
  'it-exam-studio:workspace:v1',
  'it-exam-studio:active-session:v2',
  'dip-exam-studio:active-session:v1',
  'dip-exam-studio:history:v1',
  'it-exam-studio:sync-meta:v1',
  'it-exam-studio:nw-seed-version:v1',
  'it-exam-studio:nw-extra-seed-version:v1',
] as const;

function canUseStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function clearObsoleteLocalWorkspaceKeys(): void {
  if (!canUseStorage()) return;
  try {
    for (const key of OBSOLETE_LOCAL_DATA_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors gracefully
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
