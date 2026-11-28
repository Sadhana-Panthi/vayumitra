import { Check, Plus } from 'lucide-react';
import type { CleanAirRecommendation } from '../types';

interface RecommendationCardProps {
  rec: CleanAirRecommendation;
  isAdopted: boolean;
  onAdopt: (rec: CleanAirRecommendation) => void;
}

/** One Gemini plan step with its PM2.5 / CO₂e impact and an "adopt as routine" action. */
export function RecommendationCard({ rec, isAdopted, onAdopt }: RecommendationCardProps) {
  return (
    <article className="bg-slate-50/70 border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
      <div className="space-y-2">
        <div className="text-xs font-medium text-teal-800">{rec.category}</div>
        <h2 className="font-display text-base font-semibold text-slate-900 leading-snug">
          {rec.title}
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">{rec.rationale}</p>
        <p className="text-xs text-slate-700 font-medium pt-0.5">Step: {rec.actionStep}</p>
      </div>

      <div className="space-y-3 pt-3 border-t border-slate-200/80">
        <div className="flex items-center justify-between text-xs">
          <div>
            <span className="text-slate-500 block">PM2.5 Cut</span>
            <span className="font-mono-tabular text-sm font-semibold text-teal-800">
              -{rec.pm25ReductionPercent}%
            </span>
          </div>
          <div className="text-right">
            <span className="text-slate-500 block">CO₂e Saved</span>
            <span className="font-mono-tabular text-sm font-semibold text-slate-900">
              {rec.weeklyCo2eAvoidedKg} kg/wk
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={isAdopted}
          onClick={() => onAdopt(rec)}
          aria-label={isAdopted ? `"${rec.title}" adopted` : `Adopt "${rec.title}" as a routine`}
          className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
            isAdopted
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-default'
              : 'bg-white text-slate-900 border border-slate-300 hover:bg-slate-100'
          }`}
        >
          {isAdopted ? (
            <>
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Adopted</span>
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Adopt Routine</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
}
