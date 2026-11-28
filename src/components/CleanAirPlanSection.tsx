import { useState, type FormEvent } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { RECOMMENDATION_CATEGORIES } from '../constants';
import { buildAirQualityContext } from '../utils/airContext';
import { postJson } from '../utils/api';
import type {
  AirQualityPayload,
  CleanAirRecommendation,
  GeneratedPlan,
  HouseholdProfile,
  RecommendationCategory,
} from '../types';
import { HouseholdBasicsFields, SensitiveMembersPicker } from './HouseholdProfileFields';
import { RecommendationCard } from './RecommendationCard';

interface CleanAirPlanSectionProps {
  airQuality: AirQualityPayload | null;
  profile: HouseholdProfile;
  onUpdateProfile: (profile: HouseholdProfile) => void;
  plan: GeneratedPlan | null;
  onPlanGenerated: (plan: GeneratedPlan) => void;
  adoptedTitles: Set<string>;
  onAdoptRecommendation: (rec: CleanAirRecommendation) => void;
  onOpenCollective?: () => void;
}

type CategoryFilter = 'All' | RecommendationCategory;

const CATEGORY_FILTERS: readonly CategoryFilter[] = ['All', ...RECOMMENDATION_CATEGORIES];

export function CleanAirPlanSection({
  airQuality,
  profile,
  onUpdateProfile,
  plan,
  onPlanGenerated,
  adoptedTitles,
  onAdoptRecommendation,
  onOpenCollective,
}: CleanAirPlanSectionProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('All');

  async function handleGeneratePlan(e: FormEvent) {
    e.preventDefault();
    if (!airQuality) {
      setError('Waiting for city air data.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await postJson<Partial<GeneratedPlan>>(
        '/api/plan',
        { airQuality: buildAirQualityContext(airQuality), profile },
        'Could not create plan.'
      );
      onPlanGenerated({ summary: data.summary ?? '', recommendations: data.recommendations ?? [] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create plan.');
    } finally {
      setLoading(false);
    }
  }

  const recommendations = plan?.recommendations ?? [];
  const visibleRecs =
    activeCategory === 'All'
      ? recommendations
      : recommendations.filter((r) => r.category === activeCategory);

  return (
    <section aria-labelledby="plan-heading" className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1
              id="plan-heading"
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900"
            >
              Clean-Air Plan
            </h1>
            <p className="text-sm text-slate-600">
              Set your household details for 6 custom actions.
            </p>
          </div>
          {airQuality && (
            <div className="text-xs text-slate-500 whitespace-nowrap shrink-0">
              <span className="font-semibold text-slate-800">{airQuality.city.name}</span>
              {' · '}
              <span className="font-mono-tabular">NAQI {airQuality.assessment.naqi}</span>
            </div>
          )}
        </div>

        <form onSubmit={handleGeneratePlan} className="space-y-5 pt-4 border-t border-slate-100">
          <HouseholdBasicsFields profile={profile} onUpdateProfile={onUpdateProfile} />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <SensitiveMembersPicker profile={profile} onUpdateProfile={onUpdateProfile} />

            <button
              type="submit"
              disabled={loading || !airQuality}
              aria-busy={loading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>{loading ? 'Creating Plan...' : 'Generate Clean-Air Plan'}</span>
            </button>
          </div>
        </form>

        {error && (
          <div
            role="alert"
            className="p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
          >
            {error}
          </div>
        )}

        {loading && (
          <div
            role="status"
            aria-busy="true"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2"
          >
            <span className="sr-only">Creating your clean-air plan…</span>
            {Array.from({ length: 6 }, (_, i) => (
              <div
                key={i}
                aria-hidden="true"
                className="h-44 bg-slate-50 border border-slate-200 rounded-xl animate-pulse"
              />
            ))}
          </div>
        )}

        {!loading && recommendations.length > 0 && (
          <div className="space-y-5 pt-4 border-t border-slate-100">
            {plan?.summary && (
              <p className="text-sm text-slate-700 leading-relaxed max-w-3xl">{plan.summary}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
                {CATEGORY_FILTERS.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={activeCategory === cat}
                    onClick={() => setActiveCategory(cat)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                      activeCategory === cat
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {onOpenCollective && adoptedTitles.size > 0 && (
                <button
                  type="button"
                  onClick={onOpenCollective}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-800 hover:text-teal-900 underline underline-offset-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded"
                >
                  <span>View adopted routines in Collective</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {visibleRecs.map((rec) => (
                <RecommendationCard
                  key={rec.id}
                  rec={rec}
                  isAdopted={adoptedTitles.has(rec.title)}
                  onAdopt={onAdoptRecommendation}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
