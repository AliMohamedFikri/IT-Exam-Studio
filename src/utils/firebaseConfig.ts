export interface FirebaseClientConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
  storageBucket: string;
  messagingSenderId: string;
  measurementId?: string;
}

export interface FirebaseEnvInput {
  VITE_FIREBASE_API_KEY?: string;
  VITE_FIREBASE_AUTH_DOMAIN?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_STORAGE_BUCKET?: string;
  VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  VITE_FIREBASE_APP_ID?: string;
  VITE_FIREBASE_FIRESTORE_DATABASE_ID?: string;
  VITE_FIREBASE_MEASUREMENT_ID?: string;
}

export type FirebaseConfigSource = 'env-secrets' | 'awaiting-secrets';

export interface FirebaseConfigDiagnostics {
  isConfigured: boolean;
  projectId: string;
  authDomain: string;
  firestoreDatabaseId: string;
  source: FirebaseConfigSource;
  sourceLabel: string;
  hasPartialEnvOverrides: boolean;
  presentOverrideKeys: string[];
  missingRequiredKeys: string[];
}

export interface ResolvedFirebaseConfigResult {
  config: FirebaseClientConfig | null;
  diagnostics: FirebaseConfigDiagnostics;
}

export const DEFAULT_TARGET_PROJECT_ID = 'it-exam-studio';
export const DEFAULT_TARGET_AUTH_DOMAIN = 'it-exam-studio.firebaseapp.com';
export const DEFAULT_TARGET_DATABASE_ID =
  'ai-studio-dipexamstudio-deda7884-f862-42f5-bd43-24c4e1129e90';

const REQUIRED_OVERRIDE_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

const ALL_OVERRIDE_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
  'VITE_FIREBASE_FIRESTORE_DATABASE_ID',
  'VITE_FIREBASE_MEASUREMENT_ID',
] as const;

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Resolves the active Firebase web client config plus non-secret diagnostics.
 * Intentionally never falls back to legacy bundled projects when VITE_FIREBASE_*
 * secrets are absent, keeping the app safely in Local Guest Mode until secrets
 * for the target project (it-exam-studio) are provided at build time.
 */
export function resolveFirebaseConfigWithDiagnostics(
  env: FirebaseEnvInput,
): ResolvedFirebaseConfigResult {
  const apiKey = clean(env.VITE_FIREBASE_API_KEY);
  const projectId = clean(env.VITE_FIREBASE_PROJECT_ID);
  const appId = clean(env.VITE_FIREBASE_APP_ID);

  const presentOverrideKeys = ALL_OVERRIDE_KEYS.filter((key) => clean(env[key]).length > 0);
  const missingRequiredKeys = REQUIRED_OVERRIDE_KEYS.filter((key) => clean(env[key]).length === 0);

  if (apiKey && projectId && appId) {
    const authDomain = clean(env.VITE_FIREBASE_AUTH_DOMAIN) || `${projectId}.firebaseapp.com`;
    const storageBucket = clean(env.VITE_FIREBASE_STORAGE_BUCKET) || `${projectId}.firebasestorage.app`;
    const messagingSenderId = clean(env.VITE_FIREBASE_MESSAGING_SENDER_ID);
    const firestoreDatabaseId = clean(env.VITE_FIREBASE_FIRESTORE_DATABASE_ID) || '(default)';
    const measurementId = clean(env.VITE_FIREBASE_MEASUREMENT_ID);

    const config: FirebaseClientConfig = {
      projectId,
      appId,
      apiKey,
      authDomain,
      firestoreDatabaseId,
      storageBucket,
      messagingSenderId,
      ...(measurementId ? { measurementId } : {}),
    };

    return {
      config,
      diagnostics: {
        isConfigured: true,
        projectId: config.projectId,
        authDomain: config.authDomain,
        firestoreDatabaseId: config.firestoreDatabaseId,
        source: 'env-secrets',
        sourceLabel: 'GitHub / Env Secrets',
        hasPartialEnvOverrides: false,
        presentOverrideKeys,
        missingRequiredKeys: [],
      },
    };
  }

  const targetProjectId = projectId || DEFAULT_TARGET_PROJECT_ID;
  const targetAuthDomain =
    clean(env.VITE_FIREBASE_AUTH_DOMAIN) ||
    (targetProjectId === DEFAULT_TARGET_PROJECT_ID
      ? DEFAULT_TARGET_AUTH_DOMAIN
      : `${targetProjectId}.firebaseapp.com`);
  const targetDbId =
    clean(env.VITE_FIREBASE_FIRESTORE_DATABASE_ID) || DEFAULT_TARGET_DATABASE_ID;

  return {
    config: null,
    diagnostics: {
      isConfigured: false,
      projectId: targetProjectId,
      authDomain: targetAuthDomain,
      firestoreDatabaseId: targetDbId,
      source: 'awaiting-secrets',
      sourceLabel: 'Awaiting Secrets (Local Guest Mode)',
      hasPartialEnvOverrides: presentOverrideKeys.length > 0,
      presentOverrideKeys,
      missingRequiredKeys,
    },
  };
}

export function resolveFirebaseConfig(env: FirebaseEnvInput): FirebaseClientConfig | null {
  return resolveFirebaseConfigWithDiagnostics(env).config;
}

export function isCustomDeploymentHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  if (!host) return false;
  if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0') return false;
  if (
    host.endsWith('.local') ||
    host.endsWith('.run.app') ||
    host === 'aistudio.google.com' ||
    host.endsWith('.aistudio.google.com')
  ) {
    return false;
  }
  return true;
}

export function formatFirebaseAuthError(
  error: unknown,
  diagnostics: FirebaseConfigDiagnostics,
  hostname = 'this domain',
): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  const msg = error instanceof Error ? error.message : String(error ?? '');
  const host = hostname.trim() || 'this domain';

  if (!diagnostics.isConfigured || code === 'auth/not-configured') {
    const missing = diagnostics.missingRequiredKeys.join(', ') || 'VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID';
    return `Google Sign-In is paused on "${host}" because build-time secrets for "${diagnostics.projectId}" are not set yet (missing: ${missing}). Add those secrets in GitHub → Settings → Secrets and variables → Actions and re-run Deploy Pages.`;
  }

  if (code === 'auth/unauthorized-domain' || msg.includes('auth/unauthorized-domain')) {
    return `Domain "${host}" is not authorized in active Firebase project "${diagnostics.projectId}" (authDomain: ${diagnostics.authDomain} · source: ${diagnostics.sourceLabel}). Add "${host}" in Firebase Console → ${diagnostics.projectId} → Authentication → Settings → Authorized domains.`;
  }
  if (code === 'auth/popup-blocked' || msg.includes('auth/popup-blocked')) {
    return `Google Sign-In popup was blocked by the browser on "${host}" (project: ${diagnostics.projectId}). Allow popups for this site and try again.`;
  }
  if (code === 'auth/popup-closed-by-user' || msg.includes('auth/popup-closed-by-user')) {
    return 'Google Sign-In window was closed before completing sign-in.';
  }
  if (code === 'auth/network-request-failed' || msg.includes('auth/network-request-failed')) {
    return `Network error while contacting ${diagnostics.authDomain}. Check your connection and try again.`;
  }
  const codeSuffix = code ? ` [${code}]` : '';
  return `Google Sign-In failed on "${host}" (project: ${diagnostics.projectId} · ${diagnostics.sourceLabel})${codeSuffix}. Please try again.`;
}

export function formatFirestoreSyncError(
  error: unknown,
  diagnostics: FirebaseConfigDiagnostics,
): string {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  if (
    msg.includes('Missing or insufficient permissions') ||
    msg.includes('permission-denied')
  ) {
    return `Firestore permission denied on "${diagnostics.projectId}" (database: ${diagnostics.firestoreDatabaseId}). Copy firestore.rules into Firebase Console → ${diagnostics.projectId} → Firestore Database → Rules and click Publish.`;
  }
  if (msg.includes('NOT_FOUND') || msg.includes('not-found')) {
    return `Firestore database "${diagnostics.firestoreDatabaseId}" was not found on "${diagnostics.projectId}". Verify VITE_FIREBASE_FIRESTORE_DATABASE_ID in your build secrets.`;
  }
  return `Cloud sync failed on "${diagnostics.projectId}" (${diagnostics.firestoreDatabaseId}). You can keep working locally and retry from Settings.`;
}
