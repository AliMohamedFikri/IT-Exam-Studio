import test from 'node:test';
import assert from 'node:assert/strict';
import { ADMIN_EMAIL, isAdminUser } from './adminRole';

test('isAdminUser allows only verified alimohamed1142005@gmail.com (case-insensitive)', () => {
  assert.equal(isAdminUser({ email: ADMIN_EMAIL, emailVerified: true }), true);
  assert.equal(isAdminUser({ email: '  ALIMOHAMED1142005@GMAIL.COM ', emailVerified: true }), true);
  assert.equal(isAdminUser({ email: ADMIN_EMAIL }), true);
  assert.equal(isAdminUser({ email: ADMIN_EMAIL, emailVerified: false }), false);
  assert.equal(isAdminUser({ email: 'other@gmail.com', emailVerified: true }), false);
  assert.equal(isAdminUser({ email: '' }), false);
  assert.equal(isAdminUser(null), false);
});
