import test from 'node:test';
import assert from 'node:assert/strict';
import { formatFirebaseAuthError } from './authError';

test('formatFirebaseAuthError gives actionable message for cancelled-popup-request', () => {
  const msg = formatFirebaseAuthError({
    code: 'auth/cancelled-popup-request',
    message: 'Firebase: Error (auth/cancelled-popup-request).',
  });
  assert.match(msg, /duplicate request|allow popups/i);
});

test('formatFirebaseAuthError handles popup-blocked and popup-closed-by-user', () => {
  assert.match(
    formatFirebaseAuthError(new Error('Firebase: Error (auth/popup-blocked).')),
    /blocked the Google sign-in popup/i
  );
  assert.match(
    formatFirebaseAuthError({ code: 'auth/popup-closed-by-user' }),
    /closed before finishing/i
  );
});

test('formatFirebaseAuthError falls back cleanly for unknown errors', () => {
  assert.equal(formatFirebaseAuthError(new Error('Unexpected failure')), 'Unexpected failure');
  assert.equal(formatFirebaseAuthError(null), 'Google Sign-In could not be completed.');
});
