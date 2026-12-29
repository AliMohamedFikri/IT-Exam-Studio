import test from 'node:test';
import assert from 'node:assert/strict';
import { isAdminUser } from './adminRole';

test('isAdminUser grants admin only when verified user has Firestore role="admin"', () => {
  assert.equal(isAdminUser({ emailVerified: true }, { role: 'admin' }), true);
  assert.equal(isAdminUser({}, { role: 'admin' }), true);
  assert.equal(isAdminUser({ emailVerified: false }, { role: 'admin' }), false);
  assert.equal(isAdminUser({ emailVerified: true }, { role: 'user' }), false);
  assert.equal(isAdminUser({ emailVerified: true }, { role: 'ADMIN' }), false);
  assert.equal(isAdminUser({ emailVerified: true }, { role: null }), false);
  assert.equal(isAdminUser({ emailVerified: true }, {}), false);
  assert.equal(isAdminUser({ emailVerified: true }, null), false);
  assert.equal(isAdminUser(null, { role: 'admin' }), false);
});
