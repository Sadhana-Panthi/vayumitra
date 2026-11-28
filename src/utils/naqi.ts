import { CPCB_PM25_SAFE_LIMIT } from '../constants.ts';
import type {
  GRAPStage,
  HourlyAirPoint,
  NAQIAssessment,
  NAQICategory,
  PollutantReadings,
  PollutantSubIndices,
  VentilationWindow,
} from '../types';

interface Breakpoint {
  bLo: number;
  bHi: number;
  iLo: number;
  iHi: number;
}

// Official CPCB (Central Pollution Control Board, India) National Air Quality Index breakpoints.
// Note: CPCB reports NAQI on 24-hour (PM, NO2) and 8-hour (O3) averages. VayuMitra applies the
// same breakpoints to the latest hourly readings, so the value is an indicative, real-time NAQI.
const PM25_BREAKPOINTS: Breakpoint[] = [
  { bLo: 0, bHi: 30, iLo: 0, iHi: 50 },
  { bLo: 30, bHi: 60, iLo: 51, iHi: 100 },
  { bLo: 60, bHi: 90, iLo: 101, iHi: 200 },
  { bLo: 90, bHi: 120, iLo: 201, iHi: 300 },
  { bLo: 120, bHi: 250, iLo: 301, iHi: 400 },
  { bLo: 250, bHi: 380, iLo: 401, iHi: 500 },
];

const PM10_BREAKPOINTS: Breakpoint[] = [
  { bLo: 0, bHi: 50, iLo: 0, iHi: 50 },
  { bLo: 50, bHi: 100, iLo: 51, iHi: 100 },
  { bLo: 100, bHi: 250, iLo: 101, iHi: 200 },
  { bLo: 250, bHi: 350, iLo: 201, iHi: 300 },
  { bLo: 350, bHi: 430, iLo: 301, iHi: 400 },
  { bLo: 430, bHi: 510, iLo: 401, iHi: 500 },
];

const NO2_BREAKPOINTS: Breakpoint[] = [
  { bLo: 0, bHi: 40, iLo: 0, iHi: 50 },
  { bLo: 40, bHi: 80, iLo: 51, iHi: 100 },
  { bLo: 80, bHi: 180, iLo: 101, iHi: 200 },
  { bLo: 180, bHi: 280, iLo: 201, iHi: 300 },
  { bLo: 280, bHi: 400, iLo: 301, iHi: 400 },
  { bLo: 400, bHi: 520, iLo: 401, iHi: 500 },
];

const O3_BREAKPOINTS: Breakpoint[] = [
  { bLo: 0, bHi: 50, iLo: 0, iHi: 50 },
  { bLo: 50, bHi: 100, iLo: 51, iHi: 100 },
  { bLo: 100, bHi: 168, iLo: 101, iHi: 200 },
  { bLo: 168, bHi: 208, iLo: 201, iHi: 300 },
  { bLo: 208, bHi: 748, iLo: 301, iHi: 400 },
  { bLo: 748, bHi: 900, iLo: 401, iHi: 500 },
];

export function computeSubIndex(concentration: number, table: Breakpoint[]): number {
  const safeVal = Number.isFinite(concentration) ? Math.max(0, concentration) : 0;
  for (const bp of table) {
    if (safeVal <= bp.bHi) {
      const ratio = (safeVal - bp.bLo) / (bp.bHi - bp.bLo);
      return Math.round(bp.iLo + ratio * (bp.iHi - bp.iLo));
    }
  }
  return 500;
}

export function classifyNAQI(naqi: number): NAQICategory {
  if (naqi <= 50) return 'Good';
  if (naqi <= 100) return 'Satisfactory';
  if (naqi <= 200) return 'Moderate';
  if (naqi <= 300) return 'Poor';
  if (naqi <= 400) return 'Very Poor';
  return 'Severe';
}

export function getGRAPDetails(naqi: number): {
  stage: GRAPStage;
  title: string;
  advisories: string[];
  healthMessage: string;
} {
  if (naqi <= 200) {
    return {
      stage: 'Baseline',
      title: 'Standard Clean-Air Precautions',
      advisories: [
        'Use daytime cross-ventilation during lowest PM2.5 hours.',
        'Prefer metro, cycling, or carpooling to keep local emissions low.',
        'Sensitive groups should monitor evening inversion spikes after 19:00.',
      ],
      healthMessage:
        'Air quality is acceptable for most households. Sensitive individuals should avoid heavy traffic corridors.',
    };
  }
  if (naqi <= 300) {
    return {
      stage: 'GRAP Stage I',
      title: 'Stage I — Poor Air Action Plan',
      advisories: [
        'Report open waste or biomass burning to RWA and municipal helplines.',
        'Avoid morning jogging near arterial roads; shift outdoor walks to midday.',
        'Wet-mop floors daily instead of dry sweeping to keep settled dust down.',
      ],
      healthMessage:
        'Breathing discomfort likely on prolonged exposure. Limit strenuous outdoor exertion for children and seniors.',
    };
  }
  if (naqi <= 400) {
    return {
      stage: 'GRAP Stage II',
      title: 'Stage II — Very Poor Alert',
      advisories: [
        'Eliminate all coal, wood, and outdoor biomass heating; verify DG set filters.',
        'Run HEPA purifiers on medium-high in bedrooms and seal window gaps.',
        'Switch daily errands to Metro/EV and wear N95 masks outdoors.',
      ],
      healthMessage:
        'Respiratory illness risk on prolonged exposure. Keep children, elders, and asthma patients indoors during peak hours.',
    };
  }
  if (naqi <= 450) {
    return {
      stage: 'GRAP Stage III',
      title: 'Stage III — Severe Emergency',
      advisories: [
        'Halt non-essential dust-generating renovation or construction work.',
        'Keep windows closed except brief midday exhaust purges; prioritize indoor HEPA.',
        'Transition schools/young children and respiratory-sensitive members to indoor activities.',
      ],
      healthMessage:
        'Affects healthy individuals and severely impacts sensitive groups. Use fitted N95 respirators for essential travel.',
    };
  }
  return {
    stage: 'GRAP Stage IV',
    title: 'Stage IV — Severe+ Emergency',
    advisories: [
      'Work from home wherever possible and cancel non-essential outdoor trips.',
      'Create a dedicated clean-air bedroom with sealed door sweeps and continuous HEPA filtration.',
      'Check on elderly neighbors and ensure asthma rescue inhalers are accessible.',
    ],
    healthMessage:
      'Emergency smog conditions. Everyone should stay indoors with clean-air filtration and wear N95 masks if stepping out.',
  };
}

export function assessIndianNAQI(readings: PollutantReadings): NAQIAssessment {
  const subIndices: PollutantSubIndices = {
    pm25: computeSubIndex(readings.pm25, PM25_BREAKPOINTS),
    pm10: computeSubIndex(readings.pm10, PM10_BREAKPOINTS),
    no2: computeSubIndex(readings.no2, NO2_BREAKPOINTS),
    o3: computeSubIndex(readings.o3, O3_BREAKPOINTS),
  };

  const candidates: Array<{ key: NAQIAssessment['dominantPollutant']; val: number }> = [
    { key: 'PM2.5', val: subIndices.pm25 },
    { key: 'PM10', val: subIndices.pm10 },
    { key: 'NO₂', val: subIndices.no2 },
    { key: 'O₃', val: subIndices.o3 },
  ];

  candidates.sort((a, b) => b.val - a.val);
  const dominant = candidates[0];
  const naqi = dominant.val;
  const category = classifyNAQI(naqi);
  const grap = getGRAPDetails(naqi);

  return {
    naqi,
    category,
    dominantPollutant: dominant.key,
    subIndices,
    grapStage: grap.stage,
    grapTitle: grap.title,
    grapAdvisories: grap.advisories,
    healthMessage: grap.healthMessage,
  };
}

export function computeCleanestVentilationWindow(hourly: HourlyAirPoint[]): VentilationWindow {
  if (!hourly.length) {
    return {
      startLabel: '13:00',
      endLabel: '16:00',
      avgPm25: 0,
      peakPm25: 0,
      reductionVsPeakPercent: 0,
      actionTier: 'Brief Purge Only',
      guidance: 'Insufficient hourly data to compute ventilation window.',
    };
  }

  const peakPm25 = Math.max(...hourly.map((h) => h.pm25), 1);
  // Daytime boundary-layer dispersion window: 09:00 to 18:00
  const daytime = hourly.filter((h) => h.hour24 >= 9 && h.hour24 <= 18);
  const pool = daytime.length >= 3 ? daytime : hourly;

  let bestStartIdx = 0;
  let bestAvg = Infinity;

  if (pool.length >= 3) {
    for (let i = 0; i <= pool.length - 3; i++) {
      const avg = (pool[i].pm25 + pool[i + 1].pm25 + pool[i + 2].pm25) / 3;
      if (avg < bestAvg) {
        bestAvg = avg;
        bestStartIdx = i;
      }
    }
  } else {
    bestAvg = pool.reduce((acc, item) => acc + item.pm25, 0) / pool.length;
  }

  const endIdx = Math.min(pool.length - 1, bestStartIdx + 2);
  const startLabel = pool[bestStartIdx].hourLabel;
  const endHourNum = (pool[endIdx].hour24 + 1) % 24;
  const endLabel = `${String(endHourNum).padStart(2, '0')}:00`;

  const roundedAvg = Math.round(bestAvg);
  const roundedPeak = Math.round(peakPm25);
  const reductionVsPeakPercent = Math.max(
    0,
    Math.min(99, Math.round(((roundedPeak - roundedAvg) / Math.max(roundedPeak, 1)) * 100))
  );

  let actionTier: VentilationWindow['actionTier'];
  let guidance: string;

  if (roundedAvg <= CPCB_PM25_SAFE_LIMIT) {
    actionTier = 'Open Cross-Ventilate';
    guidance = `Open opposite windows for 25–30 minutes between ${startLabel} and ${endLabel} to flush indoor CO₂ and cooking VOCs while outdoor PM2.5 is at its daytime trough.`;
  } else if (roundedAvg <= 130) {
    actionTier = 'Brief Purge Only';
    guidance = `Run a quick 10-minute cross-breeze between ${startLabel} and ${endLabel} after midday sun breaks morning inversion, then seal windows and restart indoor filtration.`;
  } else {
    actionTier = 'Keep Sealed & Filter';
    guidance = `Even the cleanest daytime slot (${startLabel}–${endLabel} at ${roundedAvg} µg/m³) remains elevated. Keep windows sealed, run kitchen exhaust only during cooking, and rely on HEPA recirculation.`;
  }

  return {
    startLabel,
    endLabel,
    avgPm25: roundedAvg,
    peakPm25: roundedPeak,
    reductionVsPeakPercent,
    actionTier,
    guidance,
  };
}

export function getNAQIBadgeStyle(category: NAQICategory): {
  bg: string;
  text: string;
  border: string;
  accentHex: string;
} {
  switch (category) {
    case 'Good':
      return {
        bg: 'bg-emerald-50',
        text: 'text-emerald-800',
        border: 'border-emerald-200',
        accentHex: '#15803D',
      };
    case 'Satisfactory':
      return {
        bg: 'bg-lime-50',
        text: 'text-lime-800',
        border: 'border-lime-200',
        accentHex: '#4D7C0F',
      };
    case 'Moderate':
      return {
        bg: 'bg-amber-50',
        text: 'text-amber-800',
        border: 'border-amber-200',
        accentHex: '#CA8A04',
      };
    case 'Poor':
      return {
        bg: 'bg-orange-50',
        text: 'text-orange-800',
        border: 'border-orange-200',
        accentHex: '#EA580C',
      };
    case 'Very Poor':
      return {
        bg: 'bg-red-50',
        text: 'text-red-800',
        border: 'border-red-200',
        accentHex: '#DC2626',
      };
    case 'Severe':
      return {
        bg: 'bg-rose-950',
        text: 'text-rose-100',
        border: 'border-rose-800',
        accentHex: '#9F1239',
      };
  }
}
