import { useState, type FormEvent } from 'react';
import { Plus, Users } from 'lucide-react';
import type { User } from 'firebase/auth';
import { ResilientImage } from './ResilientImage';
import { PLEDGE_CATEGORY_OPTIONS } from '../constants';
import type { CommunityPledgeItem, NewPledgeInput, PledgeCategory } from '../types';
import { validatePledgeDraft } from '../utils/pledgeHelpers';

interface NeighborhoodPledgesCardProps {
  user: User | null;
  currentCityName: string;
  pledges: CommunityPledgeItem[];
  onSignIn: () => void;
  onCreatePledge: (input: NewPledgeInput) => Promise<void>;
  onToggleJoinPledge: (pledge: CommunityPledgeItem) => Promise<void>;
}

type PledgeFilter = 'All' | PledgeCategory;

const PLEDGE_FILTERS: readonly PledgeFilter[] = ['All', ...PLEDGE_CATEGORY_OPTIONS];
const PLEDGE_ERROR_ID = 'pledge-form-error';

export function NeighborhoodPledgesCard({
  user,
  currentCityName,
  pledges,
  onSignIn,
  onCreatePledge,
  onToggleJoinPledge,
}: NeighborhoodPledgesCardProps) {
  const [pledgeFilter, setPledgeFilter] = useState<PledgeFilter>('All');
  const [cityOnly, setCityOnly] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [pledgeTitle, setPledgeTitle] = useState('');
  const [pledgeNeighborhood, setPledgeNeighborhood] = useState('');
  const [pledgeCategory, setPledgeCategory] = useState<PledgeCategory>('Carpool Pod');
  const [pledgeDesc, setPledgeDesc] = useState('');
  const [pledgeError, setPledgeError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [joiningId, setJoiningId] = useState<string | null>(null);

  const filteredPledges = pledges.filter((pledge) => {
    if (pledgeFilter !== 'All' && pledge.category !== pledgeFilter) return false;
    if (cityOnly && pledge.city.toLowerCase() !== currentCityName.toLowerCase()) return false;
    return true;
  });

  async function handleSubmitPledge(e: FormEvent) {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }

    const title = pledgeTitle.trim();
    const neighborhood = pledgeNeighborhood.trim();
    const description = pledgeDesc.trim();
    const validationError = validatePledgeDraft({ title, neighborhood, description });
    if (validationError) {
      setPledgeError(validationError);
      return;
    }

    setSubmitting(true);
    setPledgeError(null);
    try {
      await onCreatePledge({
        city: currentCityName,
        neighborhood,
        category: pledgeCategory,
        title,
        description,
      });
      setPledgeTitle('');
      setPledgeNeighborhood('');
      setPledgeDesc('');
      setShowCreateForm(false);
    } catch (err) {
      setPledgeError(err instanceof Error ? err.message : 'Failed to publish pledge.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoinClick(pledge: CommunityPledgeItem) {
    if (!user) {
      onSignIn();
      return;
    }
    setJoiningId(pledge.id);
    setPledgeError(null);
    try {
      await onToggleJoinPledge(pledge);
    } catch (err) {
      setPledgeError(err instanceof Error ? err.message : 'Could not update pledge.');
    } finally {
      setJoiningId(null);
    }
  }

  return (
    <section
      aria-labelledby="pledges-heading"
      className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 id="pledges-heading" className="font-display text-lg font-semibold text-slate-900">
            Neighborhood Pledges
          </h2>
          <p className="text-xs text-slate-500">
            Carpool pods, zero leaf burning, and RWA dust control.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!user) {
              onSignIn();
            } else {
              setShowCreateForm((v) => !v);
            }
          }}
          aria-expanded={user ? showCreateForm : undefined}
          aria-controls={showCreateForm ? 'pledge-create-form' : undefined}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{showCreateForm ? 'Close' : 'Start Pledge'}</span>
        </button>
      </div>

      <div className="relative h-36 sm:h-40 rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
        <ResilientImage
          src="/src/assets/images/community_rwa_green_corridor_1795619039519.jpg"
          alt="Neighbors walking and cycling along a tree-lined Indian residential lane"
          fallbackLabel="Neighborhood Green Corridor"
          className="w-full h-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/15 to-transparent pointer-events-none"
        />
        <p className="absolute bottom-3 left-4 right-4 text-xs text-slate-100 leading-snug">
          Shared street habits reduce ward-level dust and smoke.
        </p>
      </div>

      {showCreateForm && (
        <form
          id="pledge-create-form"
          aria-label="Start a neighborhood pledge"
          noValidate
          onSubmit={handleSubmitPledge}
          className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="pledge-title" className="block text-xs font-semibold text-slate-700">
                Title
              </label>
              <input
                id="pledge-title"
                type="text"
                maxLength={100}
                required
                aria-describedby={pledgeError ? PLEDGE_ERROR_ID : undefined}
                value={pledgeTitle}
                onChange={(e) => setPledgeTitle(e.target.value)}
                placeholder="e.g. Sector 56 Zero Leaf-Burning"
                className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="pledge-neighborhood"
                className="block text-xs font-semibold text-slate-700"
              >
                Locality ({currentCityName})
              </label>
              <input
                id="pledge-neighborhood"
                type="text"
                maxLength={80}
                required
                aria-describedby={pledgeError ? PLEDGE_ERROR_ID : undefined}
                value={pledgeNeighborhood}
                onChange={(e) => setPledgeNeighborhood(e.target.value)}
                placeholder="e.g. Indiranagar 2nd Stage"
                className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="pledge-category"
                className="block text-xs font-semibold text-slate-700"
              >
                Category
              </label>
              <select
                id="pledge-category"
                value={pledgeCategory}
                onChange={(e) => setPledgeCategory(e.target.value as PledgeCategory)}
                className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                {PLEDGE_CATEGORY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2 space-y-1">
              <label htmlFor="pledge-desc" className="block text-xs font-semibold text-slate-700">
                Action
              </label>
              <input
                id="pledge-desc"
                type="text"
                maxLength={400}
                required
                aria-describedby={pledgeError ? PLEDGE_ERROR_ID : undefined}
                value={pledgeDesc}
                onChange={(e) => setPledgeDesc(e.target.value)}
                placeholder="How neighbors participate..."
                className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              aria-busy={submitting}
              className="px-4 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
            >
              {submitting ? 'Publishing...' : 'Publish'}
            </button>
          </div>
        </form>
      )}

      {pledgeError && (
        <p id={PLEDGE_ERROR_ID} role="alert" className="text-xs text-red-700 font-medium">
          {pledgeError}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div
          role="group"
          aria-label="Filter pledges by category"
          className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg"
        >
          {PLEDGE_FILTERS.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setPledgeFilter(cat)}
              aria-pressed={pledgeFilter === cat}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                pledgeFilter === cat
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setCityOnly((v) => !v)}
          aria-pressed={cityOnly}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
            cityOnly
              ? 'bg-teal-50 text-teal-900 border-teal-600'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          {cityOnly ? currentCityName : `Filter: ${currentCityName}`}
        </button>
      </div>

      {filteredPledges.length === 0 ? (
        <div className="py-10 text-center space-y-1.5 border border-dashed border-slate-200 rounded-xl">
          <p className="text-sm font-medium text-slate-700">No pledges match</p>
          <p className="text-xs text-slate-500">
            Try another filter or start a pledge in {currentCityName}.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {filteredPledges.map((pledge) => (
            <article
              key={pledge.id}
              className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-teal-800">{pledge.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {pledge.neighborhood}, {pledge.city}
                  </span>
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {pledge.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{pledge.description}</p>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono-tabular text-slate-700">
                  <Users className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  <span>{pledge.supportersCount}</span>
                  <span className="sr-only">supporters</span>
                </div>
                <button
                  type="button"
                  disabled={joiningId === pledge.id}
                  aria-busy={joiningId === pledge.id}
                  onClick={() => handleJoinClick(pledge)}
                  aria-label={
                    pledge.joinedByCurrentUser
                      ? `Leave pledge "${pledge.title}"`
                      : `Join pledge "${pledge.title}"`
                  }
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                    pledge.joinedByCurrentUser
                      ? 'bg-teal-50 text-teal-900 border-teal-600 hover:bg-teal-100'
                      : 'bg-white text-slate-900 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {joiningId === pledge.id
                    ? 'Updating...'
                    : pledge.joinedByCurrentUser
                      ? 'Joined'
                      : 'Join'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
