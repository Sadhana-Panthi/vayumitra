import type { AirQualityPayload, HouseholdProfile } from '../src/types.ts';

/** Realistic Delhi winter telemetry shared by server and UI tests. */
export const SAMPLE_AIR_QUALITY: AirQualityPayload = {
  city: {
    id: 'delhi',
    name: 'Delhi',
    state: 'NCT Delhi',
    lat: 28.6139,
    lon: 77.209,
    regionTag: 'Indo-Gangetic Basin',
  },
  fetchedAt: '2026-11-28T10:00',
  current: { pm25: 165, pm10: 250, no2: 48, o3: 32 },
  assessment: {
    naqi: 335,
    category: 'Very Poor',
    dominantPollutant: 'PM2.5',
    subIndices: { pm25: 335, pm10: 200, no2: 60, o3: 32 },
    grapStage: 'GRAP Stage II',
    grapTitle: 'Stage II — Very Poor Alert',
    grapAdvisories: ['Run HEPA purifiers on medium-high in bedrooms.'],
    healthMessage: 'Limit exposure.',
  },
  hourly: Array.from({ length: 24 }, (_, hour24) => ({
    time: `2026-11-28T${String(hour24).padStart(2, '0')}:00`,
    hourLabel: `${String(hour24).padStart(2, '0')}:00`,
    hour24,
    pm25: hour24 >= 13 && hour24 <= 15 ? 110 : 220,
    pm10: 250,
    no2: 48,
    o3: 32,
    naqi: 335,
  })),
  ventilationWindow: {
    startLabel: '13:00',
    endLabel: '16:00',
    avgPm25: 110,
    peakPm25: 220,
    reductionVsPeakPercent: 50,
    actionTier: 'Brief Purge Only',
    guidance: 'Brief purge.',
  },
};

export const SAMPLE_CONTEXT = {
  city: SAMPLE_AIR_QUALITY.city,
  current: SAMPLE_AIR_QUALITY.current,
  assessment: SAMPLE_AIR_QUALITY.assessment,
  ventilationWindow: SAMPLE_AIR_QUALITY.ventilationWindow,
};

export const SAMPLE_PROFILE: HouseholdProfile = {
  city: 'Delhi',
  householdSize: 4,
  sensitiveMembers: ['Elderly (60+)'],
  commuteMode: 'Metro / Public Transit',
  homeAirSetup: 'HEPA Air Purifier',
  cookingFuel: 'PNG Piped Gas',
};
