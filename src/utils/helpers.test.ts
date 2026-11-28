import test from 'node:test';
import assert from 'node:assert/strict';
import { postJson, requestJson } from './api';
import { INDIAN_CITY_PRESETS, matchCityAlias } from './cities';
import { getGRAPDetails } from './naqi';
import { validatePledgeDraft } from './pledgeHelpers';
import { toggleSensitiveSelection } from './profile';
import { isOneOf, SENSITIVE_MEMBER_OPTIONS } from '../constants';

test('matchCityAlias maps colonial/legacy names and preserves others', () => {
  assert.equal(matchCityAlias(' Bangalore '), 'Bengaluru');
  assert.equal(matchCityAlias('GURGAON'), 'Gurugram');
  assert.equal(matchCityAlias('bombay'), 'Mumbai');
  assert.equal(matchCityAlias('Calcutta'), 'Kolkata');
  assert.equal(matchCityAlias('  Pune '), 'Pune');
});

test('city presets have unique ids and valid coordinates', () => {
  const ids = new Set(INDIAN_CITY_PRESETS.map((c) => c.id));
  assert.equal(ids.size, INDIAN_CITY_PRESETS.length);
  for (const city of INDIAN_CITY_PRESETS) {
    assert.ok(city.lat > 6 && city.lat < 37 && city.lon > 68 && city.lon < 98, city.name);
  }
});

test('getGRAPDetails escalates stages at CPCB boundaries', () => {
  assert.equal(getGRAPDetails(200).stage, 'Baseline');
  assert.equal(getGRAPDetails(201).stage, 'GRAP Stage I');
  assert.equal(getGRAPDetails(301).stage, 'GRAP Stage II');
  assert.equal(getGRAPDetails(401).stage, 'GRAP Stage III');
  assert.equal(getGRAPDetails(451).stage, 'GRAP Stage IV');
  assert.equal(getGRAPDetails(451).advisories.length, 3);
});

test('toggleSensitiveSelection keeps "None" mutually exclusive', () => {
  assert.deepEqual(toggleSensitiveSelection(['None'], 'Elderly (60+)'), ['Elderly (60+)']);
  assert.deepEqual(toggleSensitiveSelection(['Elderly (60+)'], 'None'), ['None']);
  assert.deepEqual(toggleSensitiveSelection(['Elderly (60+)'], 'Elderly (60+)'), ['None']);
  assert.deepEqual(toggleSensitiveSelection(['Elderly (60+)'], 'Pregnant Member'), [
    'Elderly (60+)',
    'Pregnant Member',
  ]);
});

test('validatePledgeDraft reports the first failing rule', () => {
  const ok = {
    title: 'Zero Leaf Burning',
    neighborhood: 'DLF IV',
    description: 'Compost all leaves.',
  };
  assert.equal(validatePledgeDraft(ok), null);
  assert.match(validatePledgeDraft({ ...ok, title: ' ab ' }) ?? '', /Title/);
  assert.match(validatePledgeDraft({ ...ok, neighborhood: 'x' }) ?? '', /locality/);
  assert.match(validatePledgeDraft({ ...ok, description: 'short' }) ?? '', /10 characters/);
});

test('isOneOf narrows only exact tuple members', () => {
  assert.equal(isOneOf(SENSITIVE_MEMBER_OPTIONS, 'None'), true);
  assert.equal(isOneOf(SENSITIVE_MEMBER_OPTIONS, 'none'), false);
  assert.equal(isOneOf(SENSITIVE_MEMBER_OPTIONS, 5), false);
});

test('requestJson returns data on success and throws the API error message on failure', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ ok: 1 }), { status: 200 });
    assert.deepEqual(await requestJson('/x', 'Fallback'), { ok: 1 });

    globalThis.fetch = async () =>
      new Response(JSON.stringify({ error: 'Rate limit reached.' }), { status: 429 });
    await assert.rejects(postJson('/x', {}, 'Fallback'), /Rate limit reached\./);

    globalThis.fetch = async () => new Response('<html>502</html>', { status: 502 });
    await assert.rejects(requestJson('/x', 'Fallback'), /Fallback/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
