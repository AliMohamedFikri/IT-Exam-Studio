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

export type FirebaseConfigSource = 'env-secrets' | 'applet-default';

export interface FirebaseConfigDiagnostics {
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
  config: FirebaseClientConfig;
  diagnostics: FirebaseConfigDiagnostics;
}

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
 * Never exposes secrets (such as apiKey) in diagnostics metadata.
 */
export function resolveFirebaseConfigWithDiagnostics(
  env: FirebaseEnvInput,
  fallback: FirebaseClientConfig,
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

  return {
    config: fallback,
    diagnostics: {
      projectId: fallback.projectId,
      authDomain: fallback.authDomain,
      firestoreDatabaseId: fallback.firestoreDatabaseId || '(default)',
      source: 'applet-default',
      sourceLabel: 'Bundled Default (firebase-applet-config.json)',
      hasPartialEnvOverrides: presentOverrideKeys.length > 0,
      presentOverrideKeys,
      missingRequiredKeys,
    },
  };
}

/**
 * Resolves the active Firebase web client config.
 * When VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID, and VITE_FIREBASE_APP_ID
 * are all provided (for example via GitHub Actions Secrets or a local .env file),
 * uses that complete environment config without mixing fields from fallback config.
 * Otherwise falls back to the bundled firebase-applet-config.json so local preview
 * and empty CI secret runs remain cleanly initialized.
 */
export function resolveFirebaseConfig(
  env: FirebaseEnvInput,
  fallback: FirebaseClientConfig,
): FirebaseClientConfig {
  return resolveFirebaseConfigWithDiagnostics(env, fallback).config;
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

  if (code === 'auth/unauthorized-domain' || msg.includes('auth/unauthorized-domain')) {
    const switchHint =
      diagnostics.source === 'applet-default'
        ? `, or configure VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID, and VITE_FIREBASE_APP_ID in GitHub Actions Secrets and re-run Deploy Pages to switch away from "${diagnostics.projectId}".`
        : '.';
    const partialHint = diagnostics.hasPartialEnvOverrides
      ? ` Partial env override detected (missing ${diagnostics.missingRequiredKeys.join(', ')}).`
      : '';
    return `Domain "${host}" is not authorized in active Firebase project "${diagnostics.projectId}" (authDomain: ${diagnostics.authDomain} · source: ${diagnostics.sourceLabel}). Add "${host}" in Firebase Console → ${diagnostics.projectId} → Authentication → Settings → Authorized domains${switchHint}${partialHint}`;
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
