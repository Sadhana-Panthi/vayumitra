import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assessIndianNAQI,
  classifyNAQI,
  computeCleanestVentilationWindow,
  computeSubIndex,
} from './naqi';
import type { HourlyAirPoint } from '../types';

test('computeSubIndex follows official CPCB PM2.5 breakpoints', () => {
  const pm25Table = [
    { bLo: 0, bHi: 30, iLo: 0, iHi: 50 },
    { bLo: 30, bHi: 60, iLo: 51, iHi: 100 },
    { bLo: 60, bHi: 90, iLo: 101, iHi: 200 },
    { bLo: 90, bHi: 120, iLo: 201, iHi: 300 },
    { bLo: 120, bHi: 250, iLo: 301, iHi: 400 },
    { bLo: 250, bHi: 380, iLo: 401, iHi: 500 },
  ];
  assert.equal(computeSubIndex(0, pm25Table), 0);
  assert.equal(computeSubIndex(30, pm25Table), 50);
  assert.equal(computeSubIndex(60, pm25Table), 100);
  assert.equal(computeSubIndex(90, pm25Table), 200);
  assert.equal(computeSubIndex(120, pm25Table), 300);
  assert.equal(computeSubIndex(250, pm25Table), 400);
  assert.equal(computeSubIndex(450, pm25Table), 500);
});

test('assessIndianNAQI computes dominant pollutant, category, and GRAP stage', () => {
  const severeDelhi = assessIndianNAQI({
    pm25: 290,
    pm10: 360,
    no2: 95,
    o3: 48,
  });
  assert.equal(severeDelhi.dominantPollutant, 'PM2.5');
  assert.equal(severeDelhi.category, 'Severe');
  assert.equal(severeDelhi.grapStage, 'GRAP Stage III');
  assert.ok(severeDelhi.naqi > 400 && severeDelhi.naqi <= 450);

  const moderateBengaluru = assessIndianNAQI({
    pm25: 28,
    pm10: 115,
    no2: 32,
    o3: 55,
  });
  assert.equal(moderateBengaluru.dominantPollutant, 'PM10');
  assert.equal(moderateBengaluru.category, 'Moderate');
  assert.equal(moderateBengaluru.grapStage, 'Baseline');
});

test('classifyNAQI maps boundaries accurately', () => {
  assert.equal(classifyNAQI(50), 'Good');
  assert.equal(classifyNAQI(100), 'Satisfactory');
  assert.equal(classifyNAQI(200), 'Moderate');
  assert.equal(classifyNAQI(300), 'Poor');
  assert.equal(classifyNAQI(400), 'Very Poor');
  assert.equal(classifyNAQI(401), 'Severe');
});

test('computeCleanestVentilationWindow identifies lowest daytime 3-hour PM2.5 slot', () => {
  const hourly: HourlyAirPoint[] = Array.from({ length: 24 }, (_, hour24) => {
    const pm25 = hour24 >= 13 && hour24 <= 15 ? 72 : hour24 < 9 || hour24 > 19 ? 240 : 140;
    return {
      time: `2026-11-25T${String(hour24).padStart(2, '0')}:00`,
      hourLabel: `${String(hour24).padStart(2, '0')}:00`,
      hour24,
      pm25,
      pm10: pm25 * 1.4,
      no2: 40,
      o3: 35,
      naqi: 150,
    };
  });

  const win = computeCleanestVentilationWindow(hourly);
  assert.equal(win.startLabel, '13:00');
  assert.equal(win.endLabel, '16:00');
  assert.equal(win.avgPm25, 72);
  assert.equal(win.peakPm25, 240);
  assert.equal(win.actionTier, 'Brief Purge Only');
  assert.equal(win.reductionVsPeakPercent, 70);
});
