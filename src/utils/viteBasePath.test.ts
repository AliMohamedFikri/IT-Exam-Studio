import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveViteBasePath } from './viteBasePath';

test('resolveViteBasePath prioritizes explicit VITE_BASE_PATH and normalizes slashes', () => {
  assert.equal(
    resolveViteBasePath({
      VITE_BASE_PATH: 'custom-subpath',
      GITHUB_ACTIONS: 'true',
      GITHUB_REPOSITORY: 'alimohamedfikri/IT-Exam-Studio',
    }),
    '/custom-subpath/',
  );
  assert.equal(resolveViteBasePath({ VITE_BASE_PATH: '/nested/app' }), '/nested/app/');
  assert.equal(resolveViteBasePath({ VITE_BASE_PATH: '/' }), '/');
});

test('resolveViteBasePath auto-detects project repo subpath inside GitHub Actions', () => {
  assert.equal(
    resolveViteBasePath({
      GITHUB_ACTIONS: 'true',
      GITHUB_REPOSITORY: 'alimohamedfikri/IT-Exam-Studio',
    }),
    '/IT-Exam-Studio/',
  );
  assert.equal(
    resolveViteBasePath({
      GITHUB_ACTIONS: 'true',
      GITHUB_REPOSITORY: 'alimohamedfikri/renamed-study-app',
    }),
    '/renamed-study-app/',
  );
});

test('resolveViteBasePath returns root / for GitHub user/org sites and non-CI environments', () => {
  assert.equal(
    resolveViteBasePath({
      GITHUB_ACTIONS: 'true',
      GITHUB_REPOSITORY: 'alimohamedfikri/alimohamedfikri.github.io',
    }),
    '/',
  );
  assert.equal(
    resolveViteBasePath({
      GITHUB_ACTIONS: 'false',
      GITHUB_REPOSITORY: 'alimohamedfikri/IT-Exam-Studio',
    }),
    '/',
  );
  assert.equal(resolveViteBasePath({}), '/');
});
