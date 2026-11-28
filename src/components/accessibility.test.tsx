import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import type { User } from 'firebase/auth';
import { AdvisorWidget } from './AdvisorWidget';
import { AirQualityMonitor } from './AirQualityMonitor';
import { CleanAirPlanSection } from './CleanAirPlanSection';
import { FamilyRoutinesCard } from './FamilyRoutinesCard';
import { Header } from './Header';
import { NeighborhoodPledgesCard } from './NeighborhoodPledgesCard';
import { Pm25TrendChart } from './Pm25TrendChart';
import { INDIAN_CITY_PRESETS } from '../utils/cities';
import { DEFAULT_COMMUNITY_PLEDGES, DEFAULT_LOCAL_ROUTINES } from '../utils/seedData';
import { SAMPLE_AIR_QUALITY, SAMPLE_PROFILE } from '../../test/fixtures';

// Server-render each component and assert the accessibility contract in the markup:
// landmarks, labels, pressed/expanded states, and live regions.
const noop = () => {};
const asyncNoop = async () => {};

/** Every <button> must have visible text or an aria-label. */
function assertButtonsHaveNames(html: string) {
  const buttons = html.match(/<button[^>]*>[\s\S]*?<\/button>/g) ?? [];
  assert.ok(buttons.length > 0);
  for (const button of buttons) {
    const text = button.replace(/<[^>]+>/g, '').trim();
    assert.ok(text.length > 0 || /aria-label="[^"]+"/.test(button), `unnamed button: ${button}`);
  }
}

/** Every form control id must be referenced by a <label for>. */
function assertControlsLabelled(html: string) {
  const ids = [...html.matchAll(/<(?:input|select|textarea)[^>]*\sid="([^"]+)"/g)].map((m) => m[1]);
  for (const id of ids) {
    assert.match(html, new RegExp(`<label[^>]*for="${id}"`), `missing label for #${id}`);
  }
}

test('Header exposes labelled navigation with the current page marked', () => {
  const html = renderToStaticMarkup(
    <Header
      activePage="monitor"
      onNavigate={noop}
      user={null}
      authLoading={false}
      signingIn={false}
      onSignIn={noop}
      onSignOut={noop}
    />
  );
  assert.match(html, /<nav aria-label="Primary navigation"/);
  assert.match(html, /<nav aria-label="Mobile navigation"/);
  assert.equal(html.match(/aria-current="page"/g)?.length, 2);
  assertButtonsHaveNames(html);
});

test('Pm25TrendChart is keyboard focusable with a text summary for screen readers', () => {
  const html = renderToStaticMarkup(
    <Pm25TrendChart
      hourly={SAMPLE_AIR_QUALITY.hourly}
      ventilationStart="13:00"
      ventilationEnd="16:00"
      hoveredIndex={null}
      onHoverIndex={noop}
    />
  );
  assert.match(html, /tabindex="0"/);
  assert.match(html, /aria-describedby="[^"]+"/);
  assert.match(html, /class="sr-only">Lowest 110 µg\/m³ at 13:00, highest 220 µg\/m³/);
  assert.match(html, /<svg[^>]*aria-hidden="true"/);
});

test('Pm25TrendChart renders a readable empty state', () => {
  const html = renderToStaticMarkup(
    <Pm25TrendChart
      hourly={[]}
      ventilationStart=""
      ventilationEnd=""
      hoveredIndex={null}
      onHoverIndex={noop}
    />
  );
  assert.match(html, /No hourly data available\./);
});

test('AirQualityMonitor labels search, groups presets, and announces loading', () => {
  const loading = renderToStaticMarkup(
    <AirQualityMonitor
      airQuality={null}
      selectedCity={INDIAN_CITY_PRESETS[0]}
      loading
      error={null}
      onSelectCity={noop}
      onRetry={noop}
    />
  );
  assert.match(loading, /role="status"/);
  assert.match(loading, /Loading live air quality for Delhi/);
  assert.match(loading, /role="group" aria-label="Indian city presets"/);
  assert.match(loading, /aria-pressed="true"/);
  assertControlsLabelled(loading);

  const loaded = renderToStaticMarkup(
    <AirQualityMonitor
      airQuality={SAMPLE_AIR_QUALITY}
      selectedCity={INDIAN_CITY_PRESETS[0]}
      loading={false}
      error={null}
      onSelectCity={noop}
      onRetry={noop}
    />
  );
  assert.match(loaded, /<h1[^>]*id="monitor-heading"/);
  assert.match(loaded, /aria-live="polite"/);
  assertButtonsHaveNames(loaded);
});

test('CleanAirPlanSection labels every field and groups sensitive-member toggles', () => {
  const html = renderToStaticMarkup(
    <CleanAirPlanSection
      airQuality={SAMPLE_AIR_QUALITY}
      profile={SAMPLE_PROFILE}
      onUpdateProfile={noop}
      plan={{
        summary: 'Two-sentence summary.',
        recommendations: [
          {
            id: 'plan_1_0',
            title: 'Wet-mop floors daily',
            category: 'Indoor Air Quality Hack',
            pm25ReductionPercent: 20,
            weeklyCo2eAvoidedKg: 1.5,
            rationale: 'Traps settled dust.',
            actionStep: 'Mop after sweeping.',
          },
        ],
      }}
      onPlanGenerated={noop}
      adoptedTitles={new Set()}
      onAdoptRecommendation={noop}
    />
  );
  assertControlsLabelled(html);
  assert.match(html, /role="group" aria-labelledby="sensitive-members-label"/);
  assert.match(html, /aria-pressed="true"[^>]*>Elderly \(60\+\)/);
  assert.match(html, /Two-sentence summary\./);
  assert.match(html, /aria-label="Adopt &quot;Wet-mop floors daily&quot; as a routine"/);
  assertButtonsHaveNames(html);
});

test('FamilyRoutinesCard gives each toggle a stable name and pressed state', () => {
  const html = renderToStaticMarkup(
    <FamilyRoutinesCard
      user={null}
      signingIn={false}
      routines={DEFAULT_LOCAL_ROUTINES}
      onSignIn={noop}
      onToggleRoutine={noop}
      onDeleteRoutine={noop}
    />
  );
  assert.match(html, /<section aria-labelledby="family-routines-heading"/);
  assert.match(html, /aria-label="&quot;Cross-ventilate[^"]*done today" aria-pressed="true"/);
  assert.match(html, /aria-label="Remove &quot;/);
  assertButtonsHaveNames(html);
});

test('NeighborhoodPledgesCard labels pledge actions and filter group', () => {
  const html = renderToStaticMarkup(
    <NeighborhoodPledgesCard
      user={{ uid: 'u1' } as User}
      currentCityName="Delhi"
      pledges={DEFAULT_COMMUNITY_PLEDGES}
      onSignIn={noop}
      onCreatePledge={asyncNoop}
      onToggleJoinPledge={asyncNoop}
    />
  );
  assert.match(html, /role="group" aria-label="Filter pledges by category"/);
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /aria-label="Join pledge &quot;/);
  assert.match(html, /<span class="sr-only">supporters<\/span>/);
  assertButtonsHaveNames(html);
});

test('AdvisorWidget launcher reports its expanded state', () => {
  const html = renderToStaticMarkup(
    <AdvisorWidget airQuality={SAMPLE_AIR_QUALITY} profile={SAMPLE_PROFILE} />
  );
  assert.match(html, /aria-label="Open AI Advisor"/);
  assert.match(html, /aria-expanded="false"/);
});
