import { CheckCircle2, Circle, Flame, Trash2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { FamilyRoutineItem } from '../types';

interface FamilyRoutinesCardProps {
  user: User | null;
  signingIn: boolean;
  routines: FamilyRoutineItem[];
  onSignIn: () => void;
  onToggleRoutine: (routine: FamilyRoutineItem) => void;
  onDeleteRoutine: (id: string) => void;
}

export function FamilyRoutinesCard({
  user,
  signingIn,
  routines,
  onSignIn,
  onToggleRoutine,
  onDeleteRoutine,
}: FamilyRoutinesCardProps) {
  const completedCount = routines.filter((r) => r.completedToday).length;
  const maxStreak = routines.reduce((max, r) => Math.max(max, r.streak), 0);
  const totalWeeklyCo2e =
    Math.round(routines.reduce((acc, r) => acc + r.weeklyCo2eAvoidedKg, 0) * 10) / 10;

  return (
    <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div className="space-y-0.5">
        <h2 className="font-display text-lg font-semibold text-slate-900">Family Routines</h2>
        <p className="text-xs text-slate-500">
          {user ? 'Synced with your Google account' : 'Preview mode — sign in to save streaks'}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3 py-3 border-y border-slate-100">
        <div>
          <span className="block text-xs text-slate-500">Done Today</span>
          <span className="font-mono-tabular text-lg font-bold text-slate-900">
            {completedCount}/{routines.length}
          </span>
        </div>
        <div>
          <span className="block text-xs text-slate-500">Best Streak</span>
          <span className="font-mono-tabular text-lg font-bold text-teal-800">{maxStreak}d</span>
        </div>
        <div>
          <span className="block text-xs text-slate-500">CO₂e Saved</span>
          <span className="font-mono-tabular text-lg font-bold text-slate-900">
            {totalWeeklyCo2e} kg/wk
          </span>
        </div>
      </div>

      {!user && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-3">
          <span className="text-xs text-slate-700">Sign in to sync across devices.</span>
          <button
            type="button"
            disabled={signingIn}
            onClick={onSignIn}
            className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-md whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            {signingIn ? 'Signing in...' : 'Sign In'}
          </button>
        </div>
      )}

      {routines.length === 0 ? (
        <div className="py-8 text-center space-y-1.5">
          <p className="text-sm font-medium text-slate-700">No routines yet</p>
          <p className="text-xs text-slate-500">
            Adopt a step from Clean-Air Plan to track it here.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {routines.map((routine) => (
            <li key={routine.id} className="py-3.5 flex items-start gap-3">
              <button
                type="button"
                onClick={() => onToggleRoutine(routine)}
                aria-label={
                  routine.completedToday
                    ? `Mark "${routine.title}" incomplete`
                    : `Mark "${routine.title}" complete`
                }
                aria-pressed={routine.completedToday}
                className="mt-0.5 text-teal-700 hover:text-teal-800 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded-full"
              >
                {routine.completedToday ? (
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Circle className="w-5 h-5 text-slate-400" aria-hidden="true" />
                )}
              </button>

              <div className="flex-1 min-w-0 space-y-1">
                <div
                  className={`text-sm font-medium leading-snug ${
                    routine.completedToday ? 'line-through text-slate-500' : 'text-slate-900'
                  }`}
                >
                  {routine.title}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono-tabular">-{routine.pm25ReductionPercent}% PM2.5</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-teal-800 font-medium">
                    <Flame className="w-3 h-3" aria-hidden="true" />
                    {routine.streak}d
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDeleteRoutine(routine.id)}
                aria-label={`Remove "${routine.title}"`}
                className="p-1.5 text-slate-400 hover:text-red-700 rounded-md transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
