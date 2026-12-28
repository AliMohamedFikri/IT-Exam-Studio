import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TARGET_AUTH_DOMAIN,
  DEFAULT_TARGET_DATABASE_ID,
  DEFAULT_TARGET_PROJECT_ID,
  formatFirebaseAuthError,
  formatFirestoreSyncError,
  isCustomDeploymentHost,
  resolveFirebaseConfig,
  resolveFirebaseConfigWithDiagnostics,
} from './firebaseConfig';

test('resolveFirebaseConfig uses complete VITE_FIREBASE_* env config when required fields are present', () => {
  const cfg = resolveFirebaseConfig({
    VITE_FIREBASE_API_KEY: 'custom-key',
    VITE_FIREBASE_PROJECT_ID: 'it-exam-studio',
    VITE_FIREBASE_APP_ID: '1:545213353758:web:xyz',
    VITE_FIREBASE_MESSAGING_SENDER_ID: '545213353758',
    VITE_FIREBASE_FIRESTORE_DATABASE_ID: 'ai-studio-dipexamstudio-deda7884-f862-42f5-bd43-24c4e1129e90',
  });

  assert.ok(cfg);
  assert.equal(cfg.projectId, 'it-exam-studio');
  assert.equal(cfg.apiKey, 'custom-key');
  assert.equal(cfg.appId, '1:545213353758:web:xyz');
  assert.equal(cfg.authDomain, 'it-exam-studio.firebaseapp.com');
  assert.equal(cfg.storageBucket, 'it-exam-studio.firebasestorage.app');
  assert.equal(cfg.messagingSenderId, '545213353758');
  assert.equal(cfg.firestoreDatabaseId, 'ai-studio-dipexamstudio-deda7884-f862-42f5-bd43-24c4e1129e90');
});

test('resolveFirebaseConfig returns null (never falls back to legacy project) when secrets are empty or partial', () => {
  assert.equal(
    resolveFirebaseConfig({
      VITE_FIREBASE_API_KEY: '',
      VITE_FIREBASE_PROJECT_ID: '',
      VITE_FIREBASE_APP_ID: '',
    }),
    null,
  );

  assert.equal(
    resolveFirebaseConfig({
      VITE_FIREBASE_PROJECT_ID: 'it-exam-studio',
      VITE_FIREBASE_API_KEY: '',
    }),
    null,
  );
});

test('resolveFirebaseConfig defaults firestoreDatabaseId to (default) when omitted on full env config', () => {
  const cfg = resolveFirebaseConfig({
    VITE_FIREBASE_API_KEY: ' key ',
    VITE_FIREBASE_PROJECT_ID: ' it-exam-studio ',
    VITE_FIREBASE_APP_ID: ' app-id ',
  });
  assert.ok(cfg);
  assert.equal(cfg.projectId, 'it-exam-studio');
  assert.equal(cfg.firestoreDatabaseId, '(default)');
});

test('resolveFirebaseConfigWithDiagnostics anchors unconfigured builds to it-exam-studio without exposing secrets', () => {
  const full = resolveFirebaseConfigWithDiagnostics({
    VITE_FIREBASE_API_KEY: 'super-secret-value',
    VITE_FIREBASE_PROJECT_ID: 'it-exam-studio',
    VITE_FIREBASE_APP_ID: '1:545213353758:web:xyz',
  });
  assert.equal(full.diagnostics.isConfigured, true);
  assert.equal(full.diagnostics.source, 'env-secrets');
  assert.equal(full.diagnostics.sourceLabel, 'GitHub / Env Secrets');
  assert.equal(full.diagnostics.hasPartialEnvOverrides, false);
  assert.deepEqual(full.diagnostics.missingRequiredKeys, []);
  assert.equal(JSON.stringify(full.diagnostics).includes('super-secret-value'), false);

  const empty = resolveFirebaseConfigWithDiagnostics({});
  assert.equal(empty.config, null);
  assert.equal(empty.diagnostics.isConfigured, false);
  assert.equal(empty.diagnostics.source, 'awaiting-secrets');
  assert.equal(empty.diagnostics.projectId, DEFAULT_TARGET_PROJECT_ID);
  assert.equal(empty.diagnostics.authDomain, DEFAULT_TARGET_AUTH_DOMAIN);
  assert.equal(empty.diagnostics.firestoreDatabaseId, DEFAULT_TARGET_DATABASE_ID);
  assert.equal(empty.diagnostics.hasPartialEnvOverrides, false);

  const partial = resolveFirebaseConfigWithDiagnostics({
    VITE_FIREBASE_PROJECT_ID: 'it-exam-studio',
    VITE_FIREBASE_API_KEY: '',
    VITE_FIREBASE_APP_ID: '',
  });
  assert.equal(partial.config, null);
  assert.equal(partial.diagnostics.isConfigured, false);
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

test('formatFirebaseAuthError explains missing secrets when unconfigured and domain authorization when active', () => {
  const unconfiguredDiag = resolveFirebaseConfigWithDiagnostics({}).diagnostics;
  const unconfiguredMsg = formatFirebaseAuthError(
    { code: 'auth/not-configured' },
    unconfiguredDiag,
    'alimohamedfikri.github.io',
  );
  assert.match(unconfiguredMsg, /it-exam-studio/);
  assert.match(unconfiguredMsg, /VITE_FIREBASE_API_KEY/);
  assert.doesNotMatch(unconfiguredMsg, /gen-lang-client/);

  const activeDiag = resolveFirebaseConfigWithDiagnostics({
    VITE_FIREBASE_API_KEY: 'key',
    VITE_FIREBASE_PROJECT_ID: 'it-exam-studio',
    VITE_FIREBASE_APP_ID: 'app-id',
  }).diagnostics;
  const domainMsg = formatFirebaseAuthError(
    { code: 'auth/unauthorized-domain', message: 'Firebase: Error (auth/unauthorized-domain).' },
    activeDiag,
    'alimohamedfikri.github.io',
  );
  assert.match(domainMsg, /alimohamedfikri\.github\.io/);
  assert.match(domainMsg, /it-exam-studio/);
  assert.match(domainMsg, /it-exam-studio\.firebaseapp\.com/);
});

test('formatFirestoreSyncError diagnoses missing Firestore rules on target database', () => {
  const diag = resolveFirebaseConfigWithDiagnostics({
    VITE_FIREBASE_API_KEY: 'key',
    VITE_FIREBASE_PROJECT_ID: 'it-exam-studio',
    VITE_FIREBASE_APP_ID: 'app-id',
    VITE_FIREBASE_FIRESTORE_DATABASE_ID: DEFAULT_TARGET_DATABASE_ID,
  }).diagnostics;

  const permMsg = formatFirestoreSyncError(
    new Error(JSON.stringify({ error: 'Missing or insufficient permissions.', operationType: 'list', path: 'users/123' })),
    diag,
  );
  assert.match(permMsg, /firestore\.rules/);
  assert.match(permMsg, /it-exam-studio/);
  assert.match(permMsg, /ai-studio-dipexamstudio-deda7884-f862-42f5-bd43-24c4e1129e90/);

  assert.doesNotMatch(
    resolveFirebaseConfigWithDiagnostics({}).diagnostics.sourceLabel,
    /Local Guest Mode/i,
  );
  const genericMsg = formatFirestoreSyncError(new Error('Network offline'), diag);
  assert.doesNotMatch(genericMsg, /keep working locally/i);
});
