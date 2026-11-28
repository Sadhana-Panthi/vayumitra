import { useState, type FormEvent } from 'react';
import { Search } from 'lucide-react';
import type { CityPreset } from '../types';
import { requestJson } from '../utils/api';
import { INDIAN_CITY_PRESETS } from '../utils/cities';

interface CityPickerProps {
  selectedCity: CityPreset;
  onSelectCity: (city: CityPreset) => void;
}

/** Air Monitor header: page title, free-text Indian city search, and one-click city presets. */
export function CityPicker({ selectedCity, onSelectCity }: CityPickerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<CityPreset[]>([]);

  async function handleCitySearch(e: FormEvent) {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchError('Enter at least 2 characters.');
      return;
    }

    setSearchLoading(true);
    setSearchError(null);
    try {
      const data = await requestJson<{ results?: CityPreset[] }>(
        `/api/geocode?q=${encodeURIComponent(trimmed)}`,
        'Could not search city.'
      );
      const results = data.results ?? [];
      setSearchResults(results);
      if (results.length === 0) {
        setSearchError(`No cities found for "${trimmed}".`);
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setSearchLoading(false);
    }
  }

  function handleSelectSearchResult(city: CityPreset) {
    onSelectCity(city);
    setSearchResults([]);
    setSearchQuery('');
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1
            id="monitor-heading"
            className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900"
          >
            Air Monitor
          </h1>
          <p className="text-sm text-slate-600">
            Live CPCB NAQI and cleanest window for cross-ventilation.
          </p>
        </div>

        <form onSubmit={handleCitySearch} className="w-full lg:w-auto flex items-stretch gap-2">
          <div className="relative flex-1 lg:w-60">
            <label htmlFor="city-search-input" className="sr-only">
              Search any Indian city
            </label>
            <input
              id="city-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search city (e.g. Pune)"
              autoComplete="off"
              maxLength={64}
              aria-invalid={Boolean(searchError)}
              aria-describedby={searchError ? 'city-search-error' : undefined}
              className="w-full h-10 pl-3.5 pr-9 text-sm text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700 focus:bg-white"
            />
            <Search
              className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none"
              aria-hidden="true"
            />
          </div>
          <button
            type="submit"
            disabled={searchLoading}
            aria-busy={searchLoading}
            className="h-10 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
          >
            {searchLoading ? 'Searching...' : 'Search'}
          </button>
        </form>
      </div>

      {searchError && (
        <p id="city-search-error" role="alert" className="text-xs text-red-700 font-medium">
          {searchError}
        </p>
      )}

      {searchResults.length > 0 && (
        <div
          role="group"
          aria-label="City search results"
          className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2"
        >
          {searchResults.map((city) => (
            <button
              key={city.id}
              type="button"
              onClick={() => handleSelectSearchResult(city)}
              className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-teal-50 hover:text-teal-900 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              {city.name}, {city.state}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSearchResults([])}
            aria-label="Clear city search results"
            className="text-xs text-slate-500 hover:text-slate-800 underline ml-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded"
          >
            Clear
          </button>
        </div>
      )}

      <div
        role="group"
        aria-label="Indian city presets"
        className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2"
      >
        {INDIAN_CITY_PRESETS.map((city) => {
          const isSelected = selectedCity.id === city.id || selectedCity.name === city.name;
          return (
            <button
              key={city.id}
              type="button"
              onClick={() => onSelectCity(city)}
              aria-pressed={isSelected}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-1 ${
                isSelected
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              {city.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
