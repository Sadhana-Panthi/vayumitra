import { memo, useId, useMemo, type KeyboardEvent } from 'react';
import { CPCB_PM25_SAFE_LIMIT } from '../constants';
import type { HourlyAirPoint } from '../types';

interface Pm25TrendChartProps {
  hourly: HourlyAirPoint[];
  ventilationStart: string;
  ventilationEnd: string;
  hoveredIndex: number | null;
  onHoverIndex: (idx: number | null) => void;
}

const WIDTH = 640;
const HEIGHT = 210;
const PAD = { left: 42, right: 16, top: 18, bottom: 30 } as const;
const CHART_W = WIDTH - PAD.left - PAD.right;
const CHART_H = HEIGHT - PAD.top - PAD.bottom;
const X_LABEL_EVERY = 4;
const TEAL = '#0F766E';

/** Pure geometry for the chart, memoized per data set so hover re-renders stay cheap. */
function useChartGeometry(
  hourly: HourlyAirPoint[],
  ventilationStart: string,
  ventilationEnd: string
) {
  return useMemo(() => {
    const maxPm = Math.max(100, ...hourly.map((h) => h.pm25)) * 1.12;
    const xFor = (idx: number) => PAD.left + (idx / Math.max(1, hourly.length - 1)) * CHART_W;
    const yFor = (val: number) => PAD.top + CHART_H - (val / maxPm) * CHART_H;
    const baseline = (PAD.top + CHART_H).toFixed(1);

    const points = hourly.map((h, i) => `${xFor(i).toFixed(1)},${yFor(h.pm25).toFixed(1)}`);
    const linePath = `M ${points.join(' L ')}`;
    const areaPath = `${linePath} L ${xFor(hourly.length - 1).toFixed(1)},${baseline} L ${xFor(0).toFixed(1)},${baseline} Z`;

    const startIdx = Math.max(
      0,
      hourly.findIndex((h) => h.hourLabel === ventilationStart)
    );
    const endHourNum = Number(ventilationEnd.slice(0, 2));
    const endIdx = Math.min(
      hourly.length - 1,
      Math.max(
        startIdx + 1,
        hourly.findIndex((h) => h.hour24 === endHourNum)
      )
    );
    const bandX = xFor(startIdx);

    const values = hourly.map((h) => h.pm25);
    const minIdx = values.indexOf(Math.min(...values));
    const maxIdx = values.indexOf(Math.max(...values));

    return {
      maxPm,
      xFor,
      yFor,
      linePath,
      areaPath,
      bandX,
      bandW: Math.max(18, xFor(endIdx) - bandX),
      limitY: yFor(CPCB_PM25_SAFE_LIMIT),
      slotW: CHART_W / Math.max(1, hourly.length),
      summary: `Lowest ${hourly[minIdx].pm25} µg/m³ at ${hourly[minIdx].hourLabel}, highest ${hourly[maxIdx].pm25} µg/m³ at ${hourly[maxIdx].hourLabel}. Best ventilation window ${ventilationStart} to ${ventilationEnd} IST.`,
    };
  }, [hourly, ventilationStart, ventilationEnd]);
}

function Pm25TrendChartInner({
  hourly,
  ventilationStart,
  ventilationEnd,
  hoveredIndex,
  onHoverIndex,
}: Pm25TrendChartProps) {
  const descId = useId();
  const geo = useChartGeometry(hourly, ventilationStart, ventilationEnd);
  const lastIdx = hourly.length - 1;

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const next: Record<string, number> = {
      ArrowRight: hoveredIndex === null ? 0 : Math.min(lastIdx, hoveredIndex + 1),
      ArrowLeft: hoveredIndex === null ? lastIdx : Math.max(0, hoveredIndex - 1),
      Home: 0,
      End: lastIdx,
    };
    if (e.key in next) {
      e.preventDefault();
      onHoverIndex(next[e.key]);
    } else if (e.key === 'Escape') {
      onHoverIndex(null);
    }
  }

  return (
    <div
      role="group"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onBlur={() => onHoverIndex(null)}
      aria-label="24-hour PM2.5 trend chart. Use Left and Right arrow keys to inspect hourly readings."
      aria-describedby={descId}
      className="w-full overflow-hidden rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
    >
      <p id={descId} className="sr-only">
        {geo.summary}
      </p>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full h-auto select-none"
        aria-hidden="true"
        focusable="false"
      >
        <rect
          x={geo.bandX}
          y={PAD.top}
          width={geo.bandW}
          height={CHART_H}
          fill="#CCFBF1"
          opacity="0.7"
        />

        {[0, 0.5, 1].map((frac) => {
          const val = Math.round(geo.maxPm * frac);
          const y = geo.yFor(val);
          return (
            <g key={frac}>
              <line
                x1={PAD.left}
                y1={y}
                x2={WIDTH - PAD.right}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
              />
              <text
                x={PAD.left - 6}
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

        {geo.limitY >= PAD.top && geo.limitY <= PAD.top + CHART_H && (
          <g>
            <line
              x1={PAD.left}
              y1={geo.limitY}
              x2={WIDTH - PAD.right}
              y2={geo.limitY}
              stroke={TEAL}
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <text
              x={WIDTH - PAD.right - 2}
              y={geo.limitY - 4}
              textAnchor="end"
              className="fill-teal-800 text-[9px] font-medium"
            >
              Safe Limit ({CPCB_PM25_SAFE_LIMIT} µg/m³)
            </text>
          </g>
        )}

        <path d={geo.areaPath} fill={TEAL} opacity="0.1" />
        <path d={geo.linePath} fill="none" stroke={TEAL} strokeWidth="2.5" strokeLinejoin="round" />

        {hourly.map((point, idx) => {
          const cx = geo.xFor(idx);
          const isHovered = hoveredIndex === idx;
          return (
            <g key={point.time}>
              <circle
                cx={cx}
                cy={geo.yFor(point.pm25)}
                r={isHovered ? 5 : 2.5}
                fill={isHovered ? TEAL : '#FFFFFF'}
                stroke={TEAL}
                strokeWidth="1.75"
              />
              <rect
                x={cx - geo.slotW / 2}
                y={PAD.top}
                width={geo.slotW}
                height={CHART_H}
                fill="transparent"
                onMouseEnter={() => onHoverIndex(idx)}
                onMouseLeave={() => onHoverIndex(null)}
              />
            </g>
          );
        })}

        {hourly.map((point, idx) =>
          idx % X_LABEL_EVERY === 0 || idx === lastIdx ? (
            <text
              key={point.time}
              x={geo.xFor(idx)}
              y={HEIGHT - 8}
              textAnchor="middle"
              className="fill-slate-500 text-[10px]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {point.hourLabel}
            </text>
          ) : null
        )}
      </svg>
    </div>
  );
}

const MemoizedChart = memo(Pm25TrendChartInner);

export function Pm25TrendChart(props: Pm25TrendChartProps) {
  if (!props.hourly.length) {
    return <p className="text-sm text-slate-500 py-8">No hourly data available.</p>;
  }
  return <MemoizedChart {...props} />;
}
