import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { ResilientImage } from './ResilientImage';

const EDITORIAL_IMAGE_PATH = '/src/assets/images/editorial_family_indoor_air_1795619038116.jpg';

const AWARENESS_QUOTES = [
  {
    quote:
      'Clean indoor air is won by timing the afternoon breeze and venting cooking smoke at the source.',
    attribution: 'VayuMitra Field Notes',
  },
  {
    quote:
      'Shifting a walk or window purge from cold early morning to midday cuts PM2.5 inhalation sharply.',
    attribution: 'Winter Dispersion Guide',
  },
  {
    quote:
      'One purifier protects a room; one neighborhood ending leaf burning protects an entire ward.',
    attribution: 'Clean-Air Collective',
  },
];

export function AwarenessQuote() {
  const [index, setIndex] = useState(0);
  const current = AWARENESS_QUOTES[index];

  return (
    <section
      aria-label="Clean-air awareness quote"
      className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
        <div className="lg:col-span-5">
          <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
            <ResilientImage
              src={EDITORIAL_IMAGE_PATH}
              alt="Sunlit Indian living room with open balcony doors and indoor air-filtering plants"
              fallbackLabel="Indoor Cross-Ventilation"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <span className="font-mono-tabular text-xs font-medium text-teal-800">
              Reflection · {String(index + 1).padStart(2, '0')} /{' '}
              {String(AWARENESS_QUOTES.length).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={() => setIndex((i) => (i + 1) % AWARENESS_QUOTES.length)}
              aria-controls="awareness-quote"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Next Quote</span>
            </button>
          </div>

          <blockquote
            id="awareness-quote"
            aria-live="polite"
            className="font-display text-xl sm:text-2xl font-semibold text-slate-900 leading-snug tracking-tight"
          >
            &ldquo;{current.quote}&rdquo;
          </blockquote>

          <div className="pt-2 border-t border-slate-100 text-xs font-medium text-slate-500">
            {current.attribution}
          </div>
        </div>
      </div>
    </section>
  );
}
