import type { KeyboardEvent } from 'react';
import type { AirQualityPayload } from '../types';

interface Pm25TrendChartProps {
  hourly: AirQualityPayload['hourly'];
  ventilationStart: string;
  ventilationEnd: string;
  hoveredIndex: number | null;
  onHoverIndex: (idx: number | null) => void;
}

export function Pm25TrendChart({
  hourly,
  ventilationStart,
  ventilationEnd,
  hoveredIndex,
  onHoverIndex,
}: Pm25TrendChartProps) {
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
  const xFor = (idx: number) => padLeft + (idx / Math.max(1, hourly.length - 1)) * chartW;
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

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!hourly.length) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onHoverIndex(hoveredIndex === null ? 0 : Math.min(hourly.length - 1, hoveredIndex + 1));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onHoverIndex(hoveredIndex === null ? hourly.length - 1 : Math.max(0, hoveredIndex - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onHoverIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      onHoverIndex(hourly.length - 1);
    }
  }

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onBlur={() => onHoverIndex(null)}
      aria-label="24-hour PM2.5 trend chart. Use Left and Right arrow keys to inspect hourly readings."
      className="w-full overflow-hidden rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
    >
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
