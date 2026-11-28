import { useState, type FormEvent } from 'react';
import { RefreshCw, Search, ShieldAlert, Wind } from 'lucide-react';
import type { AirQualityPayload, CityPreset } from '../types';
import { INDIAN_CITY_PRESETS } from '../utils/cities';
import { getNAQIBadgeStyle } from '../utils/naqi';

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
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<CityPreset[]>([]);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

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
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(trimmed)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not search city.');
      }
      const results = (data.results || []) as CityPreset[];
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

  const badgeStyle = airQuality ? getNAQIBadgeStyle(airQuality.assessment.category) : null;

  return (
    <section aria-labelledby="monitor-heading" className="space-y-6">
      {/* City Picker */}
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
              className="h-10 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {searchLoading ? 'Searching...' : 'Search'}
            </button>
          </form>
        </div>

        {searchError && (
          <p role="alert" className="text-xs text-red-700 font-medium">
            {searchError}
          </p>
        )}

        {searchResults.length > 0 && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
            {searchResults.map((city) => (
              <button
                key={city.id}
                type="button"
                onClick={() => {
                  onSelectCity(city);
                  setSearchResults([]);
                  setSearchQuery('');
                }}
                className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-teal-50 hover:text-teal-900 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {city.name}, {city.state}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSearchResults([])}
              className="text-xs text-slate-500 hover:text-slate-800 underline ml-1 cursor-pointer"
            >
              Clear
            </button>
          </div>
        )}

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
          {INDIAN_CITY_PRESETS.map((city) => {
            const isSelected = selectedCity.id === city.id || selectedCity.name === city.name;
            return (
              <button
                key={city.id}
                type="button"
                onClick={() => onSelectCity(city)}
                aria-pressed={isSelected}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

      {/* Loading / Error / Telemetry */}
      {loading && !airQuality ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" aria-busy="true">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 h-64 animate-pulse" />
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 h-64 animate-pulse" />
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
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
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
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                    {airQuality.ventilationWindow.startLabel} – {airQuality.ventilationWindow.endLabel} IST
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
                {hoveredIndex !== null && airQuality.hourly[hoveredIndex] && (
                  <div className="font-mono-tabular text-xs font-medium text-slate-800 bg-slate-100 px-2.5 py-1 rounded-md">
                    {airQuality.hourly[hoveredIndex].hourLabel} ·{' '}
                    {airQuality.hourly[hoveredIndex].pm25} µg/m³
                  </div>
                )}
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
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <span className="font-mono-tabular text-xs font-semibold text-teal-800 mt-0.5">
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

function Pm25TrendChart({
  hourly,
  ventilationStart,
  ventilationEnd,
  hoveredIndex,
  onHoverIndex,
}: {
  hourly: AirQualityPayload['hourly'];
  ventilationStart: string;
  ventilationEnd: string;
  hoveredIndex: number | null;
  onHoverIndex: (idx: number | null) => void;
}) {
  if (!hourly.length) {
    return <p className="text-sm text-slate-500 py-8">No hourly data available.</p>;
  }

  const width = 640;
  const height = 210;
  const padLeft = 42;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 30;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const maxPm = Math.max(100, ...hourly.map((h) => h.pm25)) * 1.12;
  const xFor = (idx: number) =>
    padLeft + (idx / Math.max(1, hourly.length - 1)) * chartW;
  const yFor = (val: number) => padTop + chartH - (val / maxPm) * chartH;

  const points = hourly.map((h, i) => `${xFor(i).toFixed(1)},${yFor(h.pm25).toFixed(1)}`);
  const linePath = `M ${points.join(' L ')}`;
  const areaPath = `${linePath} L ${xFor(hourly.length - 1).toFixed(1)},${(
    padTop + chartH
  ).toFixed(1)} L ${xFor(0).toFixed(1)},${(padTop + chartH).toFixed(1)} Z`;

  const startIdx = Math.max(
    0,
    hourly.findIndex((h) => h.hourLabel === ventilationStart)
  );
  const endHourNum = Number(ventilationEnd.slice(0, 2));
  const endIdx = Math.min(
    hourly.length - 1,
    Math.max(startIdx + 1, hourly.findIndex((h) => h.hour24 === endHourNum))
  );
  const bandX = xFor(startIdx);
  const bandW = Math.max(18, xFor(endIdx) - bandX);
  const cpcbLimitY = yFor(60);

  return (
    <div className="w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto select-none"
        role="img"
        aria-label="24-hour PM2.5 trend chart"
      >
        <rect x={bandX} y={padTop} width={bandW} height={chartH} fill="#CCFBF1" opacity="0.7" />

        {[0, 0.5, 1].map((frac) => {
          const val = Math.round(maxPm * frac);
          const y = yFor(val);
          return (
            <g key={frac}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 6}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 text-[10px]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {val}
              </text>
            </g>
          );
        })}

        {cpcbLimitY >= padTop && cpcbLimitY <= padTop + chartH && (
          <g>
            <line
              x1={padLeft}
              y1={cpcbLimitY}
              x2={width - padRight}
              y2={cpcbLimitY}
              stroke="#0F766E"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <text
              x={width - padRight - 2}
              y={cpcbLimitY - 4}
              textAnchor="end"
              className="fill-teal-800 text-[9px] font-medium"
            >
              Safe Limit (60 µg/m³)
            </text>
          </g>
        )}

        <path d={areaPath} fill="#0F766E" opacity="0.1" />
        <path d={linePath} fill="none" stroke="#0F766E" strokeWidth="2.5" strokeLinejoin="round" />

        {hourly.map((point, idx) => {
          const cx = xFor(idx);
          const cy = yFor(point.pm25);
          const isHovered = hoveredIndex === idx;
          return (
            <g key={point.time}>
              <circle
                cx={cx}
                cy={cy}
                r={isHovered ? 5 : 2.5}
                fill={isHovered ? '#0F766E' : '#FFFFFF'}
                stroke="#0F766E"
                strokeWidth="1.75"
              />
              <rect
                x={cx - chartW / Math.max(1, hourly.length) / 2}
                y={padTop}
                width={chartW / Math.max(1, hourly.length)}
                height={chartH}
                fill="transparent"
                onMouseEnter={() => onHoverIndex(idx)}
                onMouseLeave={() => onHoverIndex(null)}
              />
            </g>
          );
        })}

        {hourly
          .filter((_, idx) => idx % 4 === 0 || idx === hourly.length - 1)
          .map((point) => {
            const origIdx = hourly.indexOf(point);
            return (
              <text
                key={point.time}
                x={xFor(origIdx)}
                y={height - 8}
                textAnchor="middle"
                className="fill-slate-500 text-[10px]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {point.hourLabel}
              </text>
            );
          })}
      </svg>
    </div>
  );
}
