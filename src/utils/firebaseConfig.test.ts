import test from 'node:test';
import assert from 'node:assert/strict';
import { FirebaseClientConfig, resolveFirebaseConfig } from './firebaseConfig';

const FALLBACK: FirebaseClientConfig = {
  projectId: 'fallback-proj',
  appId: '1:111:web:aaa',
  apiKey: 'fallback-key',
  authDomain: 'fallback-proj.firebaseapp.com',
  firestoreDatabaseId: 'fallback-db',
  storageBucket: 'fallback-proj.firebasestorage.app',
  messagingSenderId: '111',
};

test('resolveFirebaseConfig uses complete VITE_FIREBASE_* env config when required fields are present', () => {
  const cfg = resolveFirebaseConfig(
    {
      VITE_FIREBASE_API_KEY: 'custom-key',
      VITE_FIREBASE_PROJECT_ID: 'it-exam-studio',
      VITE_FIREBASE_APP_ID: '1:545213353758:web:xyz',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '545213353758',
      VITE_FIREBASE_FIRESTORE_DATABASE_ID: 'ai-studio-dipexamstudio-deda7884-f862-42f5-bd43-24c4e1129e90',
    },
    FALLBACK,
  );

  assert.equal(cfg.projectId, 'it-exam-studio');
  assert.equal(cfg.apiKey, 'custom-key');
  assert.equal(cfg.appId, '1:545213353758:web:xyz');
  assert.equal(cfg.authDomain, 'it-exam-studio.firebaseapp.com');
  assert.equal(cfg.storageBucket, 'it-exam-studio.firebasestorage.app');
  assert.equal(cfg.messagingSenderId, '545213353758');
  assert.equal(cfg.firestoreDatabaseId, 'ai-studio-dipexamstudio-deda7884-f862-42f5-bd43-24c4e1129e90');
});

test('resolveFirebaseConfig falls back cleanly when secrets are empty or partial (never mixes projects)', () => {
  // All empty (e.g. unset GitHub Actions Secrets evaluate to "")
  assert.deepEqual(
    resolveFirebaseConfig(
      {
        VITE_FIREBASE_API_KEY: '',
        VITE_FIREBASE_PROJECT_ID: '',
        VITE_FIREBASE_APP_ID: '',
      },
      FALLBACK,
    ),
    FALLBACK,
  );

  // Partial override must NOT mix projectId with fallback apiKey
  const partial = resolveFirebaseConfig(
    {
      VITE_FIREBASE_PROJECT_ID: 'it-exam-studio',
      VITE_FIREBASE_API_KEY: '',
    },
    FALLBACK,
  );
  assert.deepEqual(partial, FALLBACK);
});

test('resolveFirebaseConfig defaults firestoreDatabaseId to (default) when omitted on full env config', () => {
  const cfg = resolveFirebaseConfig(
    {
      VITE_FIREBASE_API_KEY: ' key ',
      VITE_FIREBASE_PROJECT_ID: ' it-exam-studio ',
      VITE_FIREBASE_APP_ID: ' app-id ',
    },
    FALLBACK,
  );
  assert.equal(cfg.projectId, 'it-exam-studio');
  assert.equal(cfg.firestoreDatabaseId, '(default)');
});
