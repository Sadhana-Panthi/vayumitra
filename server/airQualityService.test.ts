import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { fetchAirQualityByCoordinates, searchCitiesByQuery } from './airQualityService.ts';
import { HttpServiceError } from './httpError.ts';

// Upstream Open-Meteo calls are replaced with a scripted fetch so these tests
// are deterministic and offline.
const realFetch = globalThis.fetch;
let calls: string[] = [];

function mockFetch(...responses: Array<() => Response>) {
  calls = [];
  let i = 0;
  globalThis.fetch = (async (url: string | URL | Request) => {
    calls.push(String(url));
    const next = responses[Math.min(i++, responses.length - 1)];
    return next();
  }) as typeof fetch;
}

const json =
  (body: unknown, status = 200) =>
  () =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => {
  globalThis.fetch = realFetch;
});

const AIR_RESPONSE = {
  current: { time: '2026-11-28T10:00', pm2_5: 150, pm10: 240, nitrogen_dioxide: 50, ozone: 30 },
  hourly: {
    time: Array.from({ length: 24 }, (_, h) => `2026-11-28T${String(h).padStart(2, '0')}:00`),
    pm2_5: Array.from({ length: 24 }, (_, h) => (h >= 13 && h <= 15 ? 70 : 200)),
    pm10: Array.from({ length: 24 }, () => 240),
    nitrogen_dioxide: Array.from({ length: 24 }, () => 50),
    ozone: Array.from({ length: 24 }, (_, h) => (h === 5 ? null : 30)),
  },
};

test('fetchAirQualityByCoordinates builds NAQI, hourly series, and ventilation window', async () => {
  mockFetch(json(AIR_RESPONSE));
  const payload = await fetchAirQualityByCoordinates({ lat: 11.11, lon: 22.22, name: 'Delhi' });

  assert.equal(payload.city.name, 'Delhi');
  assert.equal(payload.hourly.length, 24);
  assert.equal(payload.hourly[5].o3, 30, 'null hourly values fall back to current reading');
  assert.equal(payload.assessment.category, 'Very Poor');
  assert.equal(payload.ventilationWindow.startLabel, '13:00');
  assert.match(calls[0], /latitude=11\.11&longitude=22\.22/);
});

test('fetchAirQualityByCoordinates serves repeat lookups from cache', async () => {
  mockFetch(json(AIR_RESPONSE));
  await fetchAirQualityByCoordinates({ lat: 12.34, lon: 56.78, name: 'A' });
  const second = await fetchAirQualityByCoordinates({ lat: 12.34, lon: 56.78, name: 'B' });
  assert.equal(calls.length, 1);
  assert.equal(second.city.name, 'B', 'cached telemetry is relabelled for the requested city');
});

test('fetchAirQualityByCoordinates retries transient upstream failures', async () => {
  mockFetch(json({}, 503), json(AIR_RESPONSE));
  const payload = await fetchAirQualityByCoordinates({ lat: 1.5, lon: 2.5 });
  assert.equal(calls.length, 2);
  assert.equal(payload.hourly.length, 24);
});

test('fetchAirQualityByCoordinates maps a 4xx upstream error to 502 without retrying', async () => {
  mockFetch(json({ reason: 'bad' }, 400));
  await assert.rejects(
    fetchAirQualityByCoordinates({ lat: 3.5, lon: 4.5 }),
    (err: unknown) => err instanceof HttpServiceError && err.statusCode === 502
  );
  assert.equal(calls.length, 1);
});

test('searchCitiesByQuery resolves aliases and ranks Indian results first', async () => {
  mockFetch(
    json({
      results: [
        { id: 1, name: 'Bengaluru', latitude: 1, longitude: 2, country_code: 'US', country: 'USA' },
        {
          id: 2,
          name: 'Bengaluru',
          latitude: 12.97194,
          longitude: 77.59369,
          country_code: 'IN',
          admin1: 'Karnataka',
        },
      ],
    })
  );
  const results = await searchCitiesByQuery('Bangalore');
  assert.match(calls[0], /name=Bengaluru/);
  assert.equal(results[0].id, 'geo_2');
  assert.equal(results[0].regionTag, 'India');
  assert.equal(results[0].lat, 12.9719);
  assert.equal(results[1].regionTag, 'USA');
});
