import test from 'node:test';
import assert from 'node:assert/strict';
import {
  currentStreak,
  MAX_STREAK_DAYS,
  routineFromRecommendation,
  summarizeRoutines,
  toggleRoutineCompletion,
} from './routines';
import type { CleanAirRecommendation } from '../types';

const REC: CleanAirRecommendation = {
  id: 'plan_1_0',
  title: '  Wet-mop floors daily  ',
  category: 'Indoor Air Quality Hack',
  pm25ReductionPercent: 140,
  weeklyCo2eAvoidedKg: -3,
  rationale: 'Traps settled dust.',
  actionStep: 'Mop after sweeping.',
};

const TODAY = '2026-11-28';
const YESTERDAY = '2026-11-27';

test('checking a routine done yesterday extends the streak', () => {
  assert.deepEqual(
    toggleRoutineCompletion(
      { completedToday: false, streak: 2, lastCompletedDate: YESTERDAY },
      TODAY
    ),
    { completedToday: true, lastCompletedDate: TODAY, streak: 3 }
  );
});

test('checking after a missed day starts a new streak at 1', () => {
  const next = toggleRoutineCompletion(
    { completedToday: false, streak: 9, lastCompletedDate: '2026-11-20' },
    TODAY
  );
  assert.equal(next.streak, 1);
});

test('unchecking restores yesterday so check → uncheck → check is lossless', () => {
  const start = { completedToday: false, streak: 2, lastCompletedDate: YESTERDAY };
  const checked = toggleRoutineCompletion(start, TODAY);
  const unchecked = toggleRoutineCompletion(checked, TODAY);
  assert.deepEqual(unchecked, { completedToday: false, lastCompletedDate: YESTERDAY, streak: 2 });
  assert.deepEqual(toggleRoutineCompletion(unchecked, TODAY), checked);
});

test('unchecking a fresh one-day streak clears it', () => {
  assert.deepEqual(
    toggleRoutineCompletion({ completedToday: true, streak: 1, lastCompletedDate: TODAY }, TODAY),
    { completedToday: false, lastCompletedDate: '', streak: 0 }
  );
});

test('toggleRoutineCompletion caps the streak at the Firestore rule limit', () => {
  const next = toggleRoutineCompletion(
    { completedToday: false, streak: MAX_STREAK_DAYS, lastCompletedDate: YESTERDAY },
    TODAY
  );
  assert.equal(next.streak, MAX_STREAK_DAYS);
});

test('currentStreak reads as 0 once a day has been missed', () => {
  assert.equal(currentStreak({ streak: 5, lastCompletedDate: TODAY }, TODAY), 5);
  assert.equal(currentStreak({ streak: 5, lastCompletedDate: YESTERDAY }, TODAY), 5);
  assert.equal(currentStreak({ streak: 5, lastCompletedDate: '2026-11-26' }, TODAY), 0);
  assert.equal(currentStreak({ streak: 5, lastCompletedDate: '' }, TODAY), 0);
});

test('routineFromRecommendation trims text and clamps metrics', () => {
  const routine = routineFromRecommendation(REC, 'rt_1', 'user_1');
  assert.equal(routine.title, 'Wet-mop floors daily');
  assert.equal(routine.pm25ReductionPercent, 100);
  assert.equal(routine.weeklyCo2eAvoidedKg, 0);
  assert.equal(routine.ownerId, 'user_1');
  assert.equal(routine.completedToday, false);
  assert.equal(routine.streak, 0);
});

test('summarizeRoutines aggregates completion, best streak, and CO2e', () => {
  const base = routineFromRecommendation(REC, 'a', 'u');
  const stats = summarizeRoutines([
    { ...base, completedToday: true, streak: 4, weeklyCo2eAvoidedKg: 2.44 },
    { ...base, id: 'b', streak: 7, weeklyCo2eAvoidedKg: 1.13 },
  ]);
  assert.deepEqual(stats, { completedCount: 1, maxStreak: 7, totalWeeklyCo2e: 3.6 });
  assert.deepEqual(summarizeRoutines([]), { completedCount: 0, maxStreak: 0, totalWeeklyCo2e: 0 });
});
