import { useState } from 'react';
import { RefreshCw, ShieldAlert, Wind } from 'lucide-react';
import type { AirQualityPayload, CityPreset } from '../types';
import { getNAQIBadgeStyle } from '../utils/naqi';
import { CityPicker } from './CityPicker';
import { Pm25TrendChart } from './Pm25TrendChart';

interface AirQualityMonitorProps {
  airQuality: AirQualityPayload | null;
  selectedCity: CityPreset;
  loading: boolean;
  error: string | null;
  onSelectCity: (city: CityPreset) => void;
  onRetry: () => void;
}

export function AirQualityMonitor({
  airQuality,
  selectedCity,
  loading,
  error,
  onSelectCity,
  onRetry,
}: AirQualityMonitorProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const badgeStyle = airQuality ? getNAQIBadgeStyle(airQuality.assessment.category) : null;
  const hoveredPoint = hoveredIndex === null ? undefined : airQuality?.hourly[hoveredIndex];

  return (
    <section aria-labelledby="monitor-heading" className="space-y-6">
      <CityPicker selectedCity={selectedCity} onSelectCity={onSelectCity} />

      {/* Loading / Error / Telemetry */}
      {loading && !airQuality ? (
        <div role="status" aria-busy="true" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <span className="sr-only">Loading live air quality for {selectedCity.name}…</span>
          <div
            aria-hidden="true"
            className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 h-64 animate-pulse"
          />
          <div
            aria-hidden="true"
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 h-64 animate-pulse"
          />
        </div>
      ) : error && !airQuality ? (
        <div
          role="alert"
          className="bg-white border border-red-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-red-900">Air data unavailable</h2>
            <p className="text-sm text-red-700">{error}</p>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : airQuality && badgeStyle ? (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* NAQI Score Card */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>{airQuality.city.name}</span>
                    <span aria-hidden="true">·</span>
                    <span>{airQuality.city.state}</span>
                  </div>
                  <div className="flex items-baseline gap-4 pt-1">
                    <span
                      data-testid="naqi-value"
                      aria-label={`NAQI ${airQuality.assessment.naqi}`}
                      className="font-mono-tabular text-5xl sm:text-6xl font-bold tracking-tight text-slate-900"
                    >
                      {airQuality.assessment.naqi}
                    </span>
                    <div className="space-y-0.5">
                      <div
                        data-testid="naqi-category"
                        className={`inline-block px-2.5 py-0.5 text-xs font-semibold border rounded-md ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border}`}
                      >
                        {airQuality.assessment.category}
                      </div>
                      <p className="text-xs text-slate-500">
                        Main pollutant: {airQuality.assessment.dominantPollutant}
                      </p>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onRetry}
                  disabled={loading}
                  aria-label="Refresh air quality readings"
                  aria-busy={loading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Refresh</span>
                </button>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">
                {airQuality.assessment.healthMessage}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100">
                {[
                  { label: 'PM2.5', conc: `${airQuality.current.pm25.toFixed(1)} µg/m³` },
                  { label: 'PM10', conc: `${airQuality.current.pm10.toFixed(1)} µg/m³` },
                  { label: 'NO₂', conc: `${airQuality.current.no2.toFixed(1)} µg/m³` },
                  { label: 'O₃', conc: `${airQuality.current.o3.toFixed(1)} µg/m³` },
                ].map((pol) => (
                  <div key={pol.label} className="py-1 space-y-0.5">
                    <div className="text-xs text-slate-500">{pol.label}</div>
                    <div className="font-mono-tabular text-base font-semibold text-slate-900">
                      {pol.conc}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Ventilation Window Card */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Wind className="w-4 h-4 text-teal-700" aria-hidden="true" />
                    <h2>Best Window Today</h2>
                  </div>
                  <span className="text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-md whitespace-nowrap">
                    {airQuality.ventilationWindow.actionTier}
                  </span>
                </div>

                <div className="pt-1">
                  <div
                    data-testid="ventilation-window"
                    className="font-mono-tabular text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight"
                  >
                    {airQuality.ventilationWindow.startLabel} –{' '}
                    {airQuality.ventilationWindow.endLabel} IST
                  </div>
                  <p className="font-mono-tabular text-xs text-slate-600 mt-1.5">
                    {airQuality.ventilationWindow.avgPm25} µg/m³ avg ·{' '}
                    {airQuality.ventilationWindow.reductionVsPeakPercent}% cleaner than peak
                  </p>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed pt-1">
                  {airQuality.ventilationWindow.guidance}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Open-Meteo CAMS</span>
                <span className="font-mono-tabular">
                  {airQuality.fetchedAt.replace('T', ' ').slice(11, 16)} IST
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* 24-Hour PM2.5 Trend Chart */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    24-Hour PM2.5 Trend
                  </h2>
                  <p className="text-xs text-slate-500">
                    Shaded band: {airQuality.ventilationWindow.startLabel}–
                    {airQuality.ventilationWindow.endLabel} IST window
                  </p>
                </div>
                <div aria-live="polite" aria-atomic="true">
                  {hoveredPoint && (
                    <div className="font-mono-tabular text-xs font-medium text-slate-800 bg-slate-100 px-2.5 py-1 rounded-md">
                      {hoveredPoint.hourLabel} · {hoveredPoint.pm25} µg/m³
                    </div>
                  )}
                </div>
              </div>

              <Pm25TrendChart
                hourly={airQuality.hourly}
                ventilationStart={airQuality.ventilationWindow.startLabel}
                ventilationEnd={airQuality.ventilationWindow.endLabel}
                hoveredIndex={hoveredIndex}
                onHoverIndex={setHoveredIndex}
              />
            </div>

            {/* GRAP Actions */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-slate-700" aria-hidden="true" />
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    {airQuality.assessment.grapTitle}
                  </h2>
                </div>
                <span className="font-mono-tabular text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-100 text-slate-800 border border-slate-200 whitespace-nowrap">
                  {airQuality.assessment.grapStage}
                </span>
              </div>

              <ul className="space-y-2.5 pt-1">
                {airQuality.assessment.grapAdvisories.map((adv, idx) => (
                  <li key={adv} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <span
                      aria-hidden="true"
                      className="font-mono-tabular text-xs font-semibold text-teal-800 mt-0.5"
                    >
                      0{idx + 1}.
                    </span>
                    <span className="leading-relaxed">{adv}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}
