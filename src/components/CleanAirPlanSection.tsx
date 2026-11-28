import { useState, type FormEvent } from 'react';
import { ArrowRight, Check, Plus, Sparkles } from 'lucide-react';
import type {
  AirQualityPayload,
  CleanAirRecommendation,
  CookingFuel,
  CommuteMode,
  HomeAirSetup,
  HouseholdProfile,
  RecommendationCategory,
  SensitiveMember,
} from '../types';

interface CleanAirPlanSectionProps {
  airQuality: AirQualityPayload | null;
  profile: HouseholdProfile;
  onUpdateProfile: (profile: HouseholdProfile) => void;
  adoptedTitles: Set<string>;
  onAdoptRecommendation: (rec: CleanAirRecommendation) => void;
  onOpenCollective?: () => void;
}

const SENSITIVE_OPTIONS: SensitiveMember[] = [
  'Infants & Toddlers',
  'Elderly (60+)',
  'Asthma / Respiratory',
  'Pregnant Member',
  'None',
];

const COMMUTE_OPTIONS: CommuteMode[] = [
  'Metro / Public Transit',
  'Two-Wheeler',
  'Private Car',
  'Walk / Cycle',
  'Work From Home',
];

const HOME_AIR_OPTIONS: HomeAirSetup[] = [
  'Natural Cross-Ventilation',
  'HEPA Air Purifier',
  'Exhaust + Window Mesh',
  'AC Recirculation Only',
];

const COOKING_FUEL_OPTIONS: CookingFuel[] = [
  'PNG Piped Gas',
  'LPG Cylinder',
  'Electric / Induction',
  'Solid Biomass',
];

const CATEGORY_FILTERS: Array<'All' | RecommendationCategory> = [
  'All',
  'Low-Emission Routine',
  'Indoor Air Quality Hack',
  'Sustainable Swap',
];

export function CleanAirPlanSection({
  airQuality,
  profile,
  onUpdateProfile,
  adoptedTitles,
  onAdoptRecommendation,
  onOpenCollective,
}: CleanAirPlanSectionProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [planSummary, setPlanSummary] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<CleanAirRecommendation[]>([]);
  const [activeCategory, setActiveCategory] = useState<'All' | RecommendationCategory>('All');

  function toggleSensitiveMember(member: SensitiveMember) {
    if (member === 'None') {
      onUpdateProfile({ ...profile, sensitiveMembers: ['None'] });
      return;
    }
    const withoutNone = profile.sensitiveMembers.filter((m) => m !== 'None');
    const exists = withoutNone.includes(member);
    const updated = exists
      ? withoutNone.filter((m) => m !== member)
      : [...withoutNone, member];
    onUpdateProfile({
      ...profile,
      sensitiveMembers: updated.length ? updated : ['None'],
    });
  }

  async function handleGeneratePlan(e: FormEvent) {
    e.preventDefault();
    if (!airQuality) {
      setError('Waiting for city air data.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          airQuality: {
            city: airQuality.city,
            current: airQuality.current,
            assessment: airQuality.assessment,
            ventilationWindow: airQuality.ventilationWindow,
          },
          profile,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not create plan.');
      }
      setPlanSummary(data.summary || null);
      setRecommendations(data.recommendations || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create plan.');
    } finally {
      setLoading(false);
    }
  }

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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="household-size" className="block text-xs font-semibold text-slate-700">
                People at Home
              </label>
              <input
                id="household-size"
                type="number"
                min={1}
                max={20}
                value={profile.householdSize}
                onChange={(e) =>
                  onUpdateProfile({
                    ...profile,
                    householdSize: Math.min(20, Math.max(1, Number(e.target.value) || 1)),
                  })
                }
                className="w-full h-10 px-3 text-sm font-mono-tabular text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700 focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="commute-mode" className="block text-xs font-semibold text-slate-700">
                Commute
              </label>
              <select
                id="commute-mode"
                value={profile.commuteMode}
                onChange={(e) =>
                  onUpdateProfile({ ...profile, commuteMode: e.target.value as CommuteMode })
                }
                className="w-full h-10 px-3 text-sm text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700 focus:bg-white"
              >
                {COMMUTE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="home-air-setup" className="block text-xs font-semibold text-slate-700">
                Home Air Setup
              </label>
              <select
                id="home-air-setup"
                value={profile.homeAirSetup}
                onChange={(e) =>
                  onUpdateProfile({ ...profile, homeAirSetup: e.target.value as HomeAirSetup })
                }
                className="w-full h-10 px-3 text-sm text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700 focus:bg-white"
              >
                {HOME_AIR_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cooking-fuel" className="block text-xs font-semibold text-slate-700">
                Cooking Fuel
              </label>
              <select
                id="cooking-fuel"
                value={profile.cookingFuel}
                onChange={(e) =>
                  onUpdateProfile({ ...profile, cookingFuel: e.target.value as CookingFuel })
                }
                className="w-full h-10 px-3 text-sm text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700 focus:bg-white"
              >
                {COOKING_FUEL_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700">
                Sensitive Members
              </span>
              <div className="flex flex-wrap gap-2">
                {SENSITIVE_OPTIONS.map((member) => {
                  const selected = profile.sensitiveMembers.includes(member);
                  return (
                    <button
                      key={member}
                      type="button"
                      onClick={() => toggleSensitiveMember(member)}
                      aria-pressed={selected}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selected
                          ? 'bg-teal-50 text-teal-900 border-teal-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {member}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !airQuality}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>{loading ? 'Creating Plan...' : 'Generate Clean-Air Plan'}</span>
            </button>
          </div>
        </form>

        {error && (
          <div role="alert" className="p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
            {error}
          </div>
        )}

        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2" aria-busy="true">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-44 bg-slate-50 border border-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
        )}

        {!loading && recommendations.length > 0 && (
          <div className="space-y-5 pt-4 border-t border-slate-100">
            {planSummary && (
              <p className="text-sm text-slate-700 leading-relaxed max-w-3xl">{planSummary}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
                {CATEGORY_FILTERS.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-800 hover:text-teal-900 underline underline-offset-4 cursor-pointer"
                >
                  <span>View adopted routines in Collective</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {visibleRecs.map((rec) => {
                const isAdopted = adoptedTitles.has(rec.title);
                return (
                  <article
                    key={rec.id}
                    className="bg-slate-50/70 border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="text-xs font-medium text-teal-800">{rec.category}</div>
                      <h2 className="font-display text-base font-semibold text-slate-900 leading-snug">
                        {rec.title}
                      </h2>
                      <p className="text-sm text-slate-600 leading-relaxed">{rec.rationale}</p>
                      <p className="text-xs text-slate-700 font-medium pt-0.5">
                        Step: {rec.actionStep}
                      </p>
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
                        onClick={() => onAdoptRecommendation(rec)}
                        className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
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
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
