import type { CleanAirRecommendation, FamilyRoutineItem } from '../types';
import { previousIsoDate } from './dates';

/** Upper bound for streak counters (~10 years), mirrored in firestore.rules. */
export const MAX_STREAK_DAYS = 3650;

/** Owner id used for routines that only live in this browser (signed-out preview). */
export const LOCAL_OWNER_ID = 'local_preview';

export type RoutineCompletionPatch = Pick<
  FamilyRoutineItem,
  'completedToday' | 'lastCompletedDate' | 'streak'
>;

/**
 * Computes the next completion state when a routine is checked or unchecked.
 * Checking extends the streak only if the routine was also done yesterday;
 * otherwise a new streak starts at 1. Unchecking today's completion restores
 * yesterday's state, so check → uncheck → check is lossless.
 * Shared by the local preview and the Firestore write path so both behave identically.
 */
export function toggleRoutineCompletion(
  routine: Pick<FamilyRoutineItem, 'completedToday' | 'streak' | 'lastCompletedDate'>,
  today: string
): RoutineCompletionPatch {
  const yesterday = previousIsoDate(today);
  if (!routine.completedToday) {
    const continuesStreak = routine.lastCompletedDate === yesterday;
    return {
      completedToday: true,
      lastCompletedDate: today,
      streak: continuesStreak ? Math.min(MAX_STREAK_DAYS, routine.streak + 1) : 1,
    };
  }
  const streak = Math.max(0, routine.streak - 1);
  return { completedToday: false, lastCompletedDate: streak > 0 ? yesterday : '', streak };
}

/** A streak is only "live" if the routine was completed today or yesterday. */
export function currentStreak(
  routine: Pick<FamilyRoutineItem, 'streak' | 'lastCompletedDate'>,
  today: string
): number {
  const isLive =
    routine.lastCompletedDate === today || routine.lastCompletedDate === previousIsoDate(today);
  return isLive ? routine.streak : 0;
}

/**
 * Converts an AI recommendation into a fresh, not-yet-completed routine.
 * Metric bounds mirror the storage limits in firestore.rules (the AI plausibility
 * clamp is stricter and lives in geminiService).
 */
export function routineFromRecommendation(
  rec: CleanAirRecommendation,
  id: string,
  ownerId: string
): FamilyRoutineItem {
  return {
    id,
    ownerId,
    title: rec.title.trim().slice(0, 120),
    category: rec.category,
    pm25ReductionPercent: Math.min(100, Math.max(0, Number(rec.pm25ReductionPercent) || 0)),
    weeklyCo2eAvoidedKg: Math.min(500, Math.max(0, Number(rec.weeklyCo2eAvoidedKg) || 0)),
    rationale: rec.rationale.trim().slice(0, 500),
    completedToday: false,
    lastCompletedDate: '',
    streak: 0,
  };
}

/** Aggregate stats shown at the top of the Family Routines card. */
export function summarizeRoutines(routines: FamilyRoutineItem[]): {
  completedCount: number;
  maxStreak: number;
  totalWeeklyCo2e: number;
} {
  return {
    completedCount: routines.filter((r) => r.completedToday).length,
    maxStreak: routines.reduce((max, r) => Math.max(max, r.streak), 0),
    totalWeeklyCo2e:
      Math.round(routines.reduce((acc, r) => acc + r.weeklyCo2eAvoidedKg, 0) * 10) / 10,
  };
}
