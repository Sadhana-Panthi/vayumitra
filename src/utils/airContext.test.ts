import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAirQualityContext } from './airContext';
import { extractApiErrorMessage } from './api';
import type { AirQualityPayload } from '../types';

test('buildAirQualityContext strips hourly array and preserves telemetry summary', () => {
  const sample: AirQualityPayload = {
    city: {
      id: 'delhi',
      name: 'Delhi',
      state: 'NCT Delhi',
      lat: 28.6139,
      lon: 77.209,
      regionTag: 'Indo-Gangetic Basin',
    },
    fetchedAt: '2026-11-28T10:00:00',
    current: { pm25: 140, pm10: 210, no2: 45, o3: 28 },
    assessment: {
      naqi: 315,
      category: 'Very Poor',
      dominantPollutant: 'PM2.5',
      subIndices: { pm25: 315, pm10: 173, no2: 56, o3: 28 },
      grapStage: 'GRAP Stage II',
      grapTitle: 'Stage II — Very Poor Alert',
      grapAdvisories: ['Run HEPA'],
      healthMessage: 'Stay indoors.',
    },
    hourly: [
      {
        time: '2026-11-28T10:00',
        hourLabel: '10:00',
        hour24: 10,
        pm25: 140,
        pm10: 210,
        no2: 45,
        o3: 28,
        naqi: 315,
      },
    ],
    ventilationWindow: {
      startLabel: '13:00',
      endLabel: '16:00',
      avgPm25: 90,
      peakPm25: 180,
      reductionVsPeakPercent: 50,
      actionTier: 'Brief Purge Only',
      guidance: 'Purge briefly.',
    },
  };

  const context = buildAirQualityContext(sample);
  assert.equal(context.city.name, 'Delhi');
  assert.equal(context.assessment.naqi, 315);
  assert.equal('hourly' in context, false);
});

test('extractApiErrorMessage handles valid payloads and fallbacks', () => {
  assert.equal(
    extractApiErrorMessage({ error: 'Rate limit reached.' }, 'Fallback'),
    'Rate limit reached.'
  );
  assert.equal(extractApiErrorMessage({ error: '   ' }, 'Fallback'), 'Fallback');
  assert.equal(extractApiErrorMessage(null, 'Fallback'), 'Fallback');
});
