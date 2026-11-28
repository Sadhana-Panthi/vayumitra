import test from 'node:test';
import assert from 'node:assert/strict';
import { formatHashForPage, parsePageFromHash } from './navigation';

test('parsePageFromHash maps valid page hashes and defaults unknown hashes to overview', () => {
  assert.equal(parsePageFromHash('#monitor'), 'monitor');
  assert.equal(parsePageFromHash('#/plan'), 'plan');
  assert.equal(parsePageFromHash('#collective'), 'collective');
  assert.equal(parsePageFromHash('#overview'), 'overview');
  assert.equal(parsePageFromHash(''), 'overview');
  assert.equal(parsePageFromHash('#advisor'), 'overview');
  assert.equal(parsePageFromHash('#unknown'), 'overview');
});

test('formatHashForPage formats clean anchor hashes', () => {
  assert.equal(formatHashForPage('overview'), '#overview');
  assert.equal(formatHashForPage('monitor'), '#monitor');
  assert.equal(formatHashForPage('plan'), '#plan');
  assert.equal(formatHashForPage('collective'), '#collective');
});
