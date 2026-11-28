import test from 'node:test';
import assert from 'node:assert/strict';
import { getLocalIsoDate, getTodayIsoDate, previousIsoDate } from './dates';

test('getLocalIsoDate formats local dates and applies day offsets across boundaries', () => {
  const newYearsEve = new Date(2026, 11, 31, 23, 30);
  assert.equal(getTodayIsoDate(newYearsEve), '2026-12-31');
  assert.equal(getLocalIsoDate(1, newYearsEve), '2027-01-01');
  assert.equal(getLocalIsoDate(-1, new Date(2026, 2, 1)), '2026-02-28');
});

test('previousIsoDate handles month, year, and leap-day boundaries', () => {
  assert.equal(previousIsoDate('2026-11-28'), '2026-11-27');
  assert.equal(previousIsoDate('2026-01-01'), '2025-12-31');
  assert.equal(previousIsoDate('2028-03-01'), '2028-02-29');
});
