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

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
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
  const apiKey = clean(env.VITE_FIREBASE_API_KEY);
  const projectId = clean(env.VITE_FIREBASE_PROJECT_ID);
  const appId = clean(env.VITE_FIREBASE_APP_ID);

  if (apiKey && projectId && appId) {
    const authDomain = clean(env.VITE_FIREBASE_AUTH_DOMAIN) || `${projectId}.firebaseapp.com`;
    const storageBucket = clean(env.VITE_FIREBASE_STORAGE_BUCKET) || `${projectId}.firebasestorage.app`;
    const messagingSenderId = clean(env.VITE_FIREBASE_MESSAGING_SENDER_ID);
    const firestoreDatabaseId = clean(env.VITE_FIREBASE_FIRESTORE_DATABASE_ID) || '(default)';
    const measurementId = clean(env.VITE_FIREBASE_MEASUREMENT_ID);

    return {
      projectId,
      appId,
      apiKey,
      authDomain,
      firestoreDatabaseId,
      storageBucket,
      messagingSenderId,
      ...(measurementId ? { measurementId } : {}),
    };
  }

  return fallback;
}
