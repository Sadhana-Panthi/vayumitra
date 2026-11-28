import { ArrowRight } from 'lucide-react';
import type { AirQualityPayload, CityPreset } from '../types';
import type { AppPage } from '../utils/navigation';
import { ResilientImage } from './ResilientImage';

interface HeroSectionProps {
  airQuality: AirQualityPayload | null;
  selectedCity: CityPreset;
  onNavigate: (page: AppPage) => void;
}

const HERO_IMAGE_PATH = '/src/assets/images/hero_indian_skyline_morning_1795619038613.jpg';

const QUICK_ROUTES: Array<{ page: AppPage; step: string; title: string; summary: string }> = [
  {
    page: 'monitor',
    step: '01',
    title: 'Air Monitor',
    summary: 'Check live NAQI, 24h PM2.5 curve, and your ventilation window.',
  },
  {
    page: 'plan',
    step: '02',
    title: 'Clean-Air Plan',
    summary: 'Get 6 practical steps tailored to your home and commute.',
  },
  {
    page: 'collective',
    step: '03',
    title: 'Collective',
    summary: 'Track daily family habits and join neighborhood pledges.',
  },
];

export function HeroSection({ airQuality, selectedCity, onNavigate }: HeroSectionProps) {
  return (
    <div className="space-y-6">
      <section
        aria-labelledby="hero-heading"
        className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <p className="text-xs font-medium text-teal-800">Indian Clean-Air Companion</p>

              <h1
                id="hero-heading"
                className="font-display font-bold tracking-tight text-slate-900 leading-[1.08]"
                style={{
                  fontSize: 'clamp(2.1rem, 3.6vw, 3.15rem)',
                  textWrap: 'balance',
                }}
              >
                Know when to open your windows.
              </h1>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-md">
                Live Indian NAQI, daily breeze timing, and tailored steps for cleaner indoor air.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('monitor')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
                >
                  <span>Open Air Monitor</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('plan')}
                  className="px-3 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 decoration-slate-300 hover:decoration-slate-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded"
                >
                  Create Clean-Air Plan
                </button>
              </div>
            </div>

            <div className="pt-5 border-t border-slate-100 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
              <span className="font-semibold text-slate-900">{selectedCity.name}</span>
              <span aria-hidden="true">·</span>
              {airQuality ? (
                <>
                  <span className="font-mono-tabular">
                    NAQI {airQuality.assessment.naqi} ({airQuality.assessment.category})
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    Window {airQuality.ventilationWindow.startLabel}–
                    {airQuality.ventilationWindow.endLabel} IST
                  </span>
                </>
              ) : (
                <span>Loading live reading...</span>
              )}
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[250px] sm:min-h-[300px] lg:min-h-full bg-slate-100">
            <ResilientImage
              src={HERO_IMAGE_PATH}
              alt="Sunlit Indian apartment balcony with wooden louver doors overlooking morning city haze"
              fallbackLabel="Indian Urban Balcony"
              className="w-full h-full lg:absolute lg:inset-0 object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/10 to-transparent pointer-events-none"
            />
            <p className="absolute bottom-4 left-5 right-5 text-xs sm:text-sm text-slate-100 leading-snug max-w-sm">
              Midday warmth lifts winter smog, creating a brief window for fresh air.
            </p>
          </div>
        </div>
      </section>

      {/* Clear 3-page guide for new users */}
      <section aria-label="Quick navigation" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {QUICK_ROUTES.map((item) => (
          <button
            key={item.page}
            type="button"
            onClick={() => onNavigate(item.page)}
            className="group text-left bg-white border border-slate-200 hover:border-teal-600 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            <div className="space-y-1.5">
              <span className="font-mono-tabular text-xs font-medium text-teal-800">
                {item.step}
              </span>
              <h2 className="font-display text-lg font-semibold text-slate-900 group-hover:text-teal-800 transition-colors">
                {item.title}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">{item.summary}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-800">
              <span>Explore</span>
              <ArrowRight
                className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>
          </button>
        ))}
      </section>
    </div>
  );
}
