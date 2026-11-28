import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCleanAirPlanPrompt,
  extractReadableError,
  normalizePlanRecommendations,
} from './geminiService.ts';
import type { AirQualityContext, HouseholdProfile } from '../src/types.ts';

const SAMPLE_CONTEXT: AirQualityContext = {
  city: {
    id: 'delhi',
    name: 'Delhi',
    state: 'NCT Delhi',
    lat: 28.6139,
    lon: 77.209,
    regionTag: 'Indo-Gangetic Basin',
  },
  current: { pm25: 165, pm10: 250, no2: 48, o3: 32 },
  assessment: {
    naqi: 335,
    category: 'Very Poor',
    dominantPollutant: 'PM2.5',
    subIndices: { pm25: 335, pm10: 200, no2: 60, o3: 32 },
    grapStage: 'GRAP Stage II',
    grapTitle: 'Stage II — Very Poor Alert',
    grapAdvisories: ['Run HEPA'],
    healthMessage: 'Limit exposure.',
  },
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

const SAMPLE_PROFILE: HouseholdProfile = {
  city: 'Delhi',
  householdSize: 4,
  sensitiveMembers: ['Elderly (60+)'],
  commuteMode: 'Metro / Public Transit',
  homeAirSetup: 'HEPA Air Purifier',
  cookingFuel: 'PNG Piped Gas',
};

test('extractReadableError parses nested JSON error messages cleanly', () => {
  assert.equal(
    extractReadableError(new Error('{"error":{"message":"Quota exceeded"}}')),
    'Quota exceeded'
  );
  assert.equal(extractReadableError(new Error('Plain failure')), 'Plain failure');
});

test('buildCleanAirPlanPrompt includes sanitized city and household constraints', () => {
  const prompt = buildCleanAirPlanPrompt(SAMPLE_CONTEXT, SAMPLE_PROFILE);
  assert.match(prompt, /Delhi/);
  assert.match(prompt, /CPCB NAQI 335/);
  assert.match(prompt, /4 members/);
  assert.match(prompt, /EXACTLY 6 recommendations/);
});

test('normalizePlanRecommendations clamps metrics and validates categories', () => {
  const normalized = normalizePlanRecommendations(
    [
      {
        title: 'Use Kitchen Chimney',
        category: 'Indoor Air Quality Hack',
        pm25ReductionPercent: 250,
        weeklyCo2eAvoidedKg: 999,
        rationale: 'Vents cooking fumes.',
        actionStep: 'Turn on exhaust.',
      },
      {
        title: 'Fallback Category Action',
        category: 'Unknown' as never,
        pm25ReductionPercent: -10,
        weeklyCo2eAvoidedKg: 0,
      },
    ],
    1700000000000
  );

  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].id, 'plan_1700000000000_0');
  assert.equal(normalized[0].pm25ReductionPercent, 95);
  assert.equal(normalized[0].weeklyCo2eAvoidedKg, 250);
  assert.equal(normalized[1].category, 'Low-Emission Routine');
  assert.equal(normalized[1].pm25ReductionPercent, 1);
  assert.equal(normalized[1].weeklyCo2eAvoidedKg, 0.2);
});
