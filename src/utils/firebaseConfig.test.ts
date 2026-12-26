import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FirebaseClientConfig,
  formatFirebaseAuthError,
  isCustomDeploymentHost,
  resolveFirebaseConfig,
  resolveFirebaseConfigWithDiagnostics,
} from './firebaseConfig';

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

test('resolveFirebaseConfigWithDiagnostics tracks source, partial overrides, and missing keys without leaking apiKey', () => {
  const full = resolveFirebaseConfigWithDiagnostics(
    {
      VITE_FIREBASE_API_KEY: 'super-secret-value',
      VITE_FIREBASE_PROJECT_ID: 'it-exam-studio',
      VITE_FIREBASE_APP_ID: '1:545213353758:web:xyz',
    },
    FALLBACK,
  );
  assert.equal(full.diagnostics.source, 'env-secrets');
  assert.equal(full.diagnostics.sourceLabel, 'GitHub / Env Secrets');
  assert.equal(full.diagnostics.hasPartialEnvOverrides, false);
  assert.deepEqual(full.diagnostics.missingRequiredKeys, []);
  assert.equal(JSON.stringify(full.diagnostics).includes('super-secret-value'), false);

  const partial = resolveFirebaseConfigWithDiagnostics(
    {
      VITE_FIREBASE_PROJECT_ID: 'it-exam-studio',
      VITE_FIREBASE_API_KEY: '',
      VITE_FIREBASE_APP_ID: '',
    },
    FALLBACK,
  );
  assert.equal(partial.diagnostics.source, 'applet-default');
  assert.equal(partial.diagnostics.projectId, 'fallback-proj');
  assert.equal(partial.diagnostics.hasPartialEnvOverrides, true);
  assert.deepEqual(partial.diagnostics.presentOverrideKeys, ['VITE_FIREBASE_PROJECT_ID']);
  assert.deepEqual(partial.diagnostics.missingRequiredKeys, [
    'VITE_FIREBASE_API_KEY',
    'VITE_FIREBASE_APP_ID',
  ]);
});

test('isCustomDeploymentHost distinguishes localhost and AI Studio preview from custom domains like GitHub Pages', () => {
  assert.equal(isCustomDeploymentHost('localhost'), false);
  assert.equal(isCustomDeploymentHost('127.0.0.1'), false);
  assert.equal(isCustomDeploymentHost('ais-dev-demo.europe-west2.run.app'), false);
  assert.equal(isCustomDeploymentHost('aistudio.google.com'), false);
  assert.equal(isCustomDeploymentHost('alimohamedfikri.github.io'), true);
});

test('formatFirebaseAuthError includes active project, authDomain, source, and switch hint on unauthorized-domain', () => {
  const defaultDiag = resolveFirebaseConfigWithDiagnostics({}, FALLBACK).diagnostics;
  const msg = formatFirebaseAuthError(
    { code: 'auth/unauthorized-domain', message: 'Firebase: Error (auth/unauthorized-domain).' },
    defaultDiag,
    'alimohamedfikri.github.io',
  );
  assert.match(msg, /alimohamedfikri\.github\.io/);
  assert.match(msg, /fallback-proj/);
  assert.match(msg, /fallback-proj\.firebaseapp\.com/);
  assert.match(msg, /Bundled Default/);
  assert.match(msg, /VITE_FIREBASE_API_KEY/);
});
