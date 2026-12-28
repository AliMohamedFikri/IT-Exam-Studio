import { initializeApp } from 'firebase/app';
import {
  Auth,
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { Firestore, doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import {
  FirebaseEnvInput,
  formatFirebaseAuthError,
  formatFirestoreSyncError,
  resolveFirebaseConfigWithDiagnostics,
} from '../utils/firebaseConfig';

const resolvedFirebase = resolveFirebaseConfigWithDiagnostics(
  (import.meta.env ?? {}) as FirebaseEnvInput,
);
const firebaseConfig = resolvedFirebase.config;

export const firebaseDiagnostics = resolvedFirebase.diagnostics;
export const isFirebaseConfigured = Boolean(firebaseConfig);

const app = firebaseConfig ? initializeApp(firebaseConfig) : null;

// CRITICAL: pass explicit firestoreDatabaseId (never ignore named databases)
export const db: Firestore | null =
  app && firebaseConfig ? getFirestore(app, firebaseConfig.firestoreDatabaseId) : null;
export const auth: Auth | null = app ? getAuth(app) : null;
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function requireDb(): Firestore {
  if (!db) {
    throw new Error(
      `Firebase is awaiting secrets for project "${firebaseDiagnostics.projectId}".`,
    );
  }
  return db;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const currentUser = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  if (!db) return false;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied on non-existent test doc is fine; network responded.
    return true;
  }
}

export function formatAuthError(error: unknown): string {
  const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
  return formatFirebaseAuthError(error, firebaseDiagnostics, host);
}

export function formatSyncError(error: unknown): string {
  return formatFirestoreSyncError(error, firebaseDiagnostics);
}

export async function signInWithGoogle() {
  if (!auth) {
    const err = new Error(
      `Firebase is awaiting build-time secrets for ${firebaseDiagnostics.projectId}.`,
    ) as Error & { code?: string };
    err.code = 'auth/not-configured';
    throw err;
  }
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  if (!auth) return;
  return firebaseSignOut(auth);
}

export { firebaseConfig };
