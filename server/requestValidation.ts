import {
  ADVISOR_QUESTION_MAX_LENGTH,
  COMMUTE_MODE_OPTIONS,
  COOKING_FUEL_OPTIONS,
  DOMINANT_POLLUTANTS,
  GRAP_STAGES,
  HOME_AIR_SETUP_OPTIONS,
  HOUSEHOLD_SIZE,
  isOneOf,
  NAQI_CATEGORIES,
  SENSITIVE_MEMBER_OPTIONS,
  VENTILATION_ACTION_TIERS,
} from '../src/constants.ts';
import { sanitizeUserText } from '../src/utils/security.ts';
import type {
  AirQualityContext,
  HouseholdProfile,
  PollutantReadings,
  SensitiveMember,
} from '../src/types.ts';

/**
 * Trust-boundary validators for JSON bodies posted to the AI endpoints.
 * Every field that later reaches a Gemini prompt is type-checked, enum-checked,
 * range-clamped, or sanitized here, so a crafted request cannot smuggle
 * instructions through "telemetry" fields or crash the server with bad types.
 * Each parser returns `null` when the payload is unusable.
 */

type UnknownRecord = Record<string, unknown>;

const MAX_CONCENTRATION = 5000;
const HOUR_LABEL = /^([01]\d|2[0-3]):00$/;

function asRecord(value: unknown): UnknownRecord | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null;
}

function finiteInRange(value: unknown, min: number, max: number): number | null {
  const num = typeof value === 'number' ? value : Number.NaN;
  return Number.isFinite(num) && num >= min && num <= max ? num : null;
}

function boundedText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  // Collapse newlines so a field cannot fake new prompt sections.
  const clean = sanitizeUserText(value.replace(/\s+/g, ' '), maxLength);
  return clean.length > 0 ? clean : null;
}

function parseReadings(raw: unknown): PollutantReadings | null {
  const rec = asRecord(raw);
  if (!rec) return null;
  const pm25 = finiteInRange(rec.pm25, 0, MAX_CONCENTRATION);
  const pm10 = finiteInRange(rec.pm10, 0, MAX_CONCENTRATION);
  const no2 = finiteInRange(rec.no2, 0, MAX_CONCENTRATION);
  const o3 = finiteInRange(rec.o3, 0, MAX_CONCENTRATION);
  if (pm25 === null || pm10 === null || no2 === null || o3 === null) return null;
  return { pm25, pm10, no2, o3 };
}

export function parseHouseholdProfile(raw: unknown): HouseholdProfile | null {
  const rec = asRecord(raw);
  if (!rec) return null;
  if (
    !isOneOf(COMMUTE_MODE_OPTIONS, rec.commuteMode) ||
    !isOneOf(HOME_AIR_SETUP_OPTIONS, rec.homeAirSetup) ||
    !isOneOf(COOKING_FUEL_OPTIONS, rec.cookingFuel)
  ) {
    return null;
  }

  const size = finiteInRange(rec.householdSize, HOUSEHOLD_SIZE.min, HOUSEHOLD_SIZE.max);
  const sensitiveMembers: SensitiveMember[] = Array.isArray(rec.sensitiveMembers)
    ? rec.sensitiveMembers.filter((m): m is SensitiveMember => isOneOf(SENSITIVE_MEMBER_OPTIONS, m))
    : [];

  return {
    city: boundedText(rec.city, 80) ?? 'Delhi',
    householdSize: size === null ? 4 : Math.round(size),
    sensitiveMembers: sensitiveMembers.length ? [...new Set(sensitiveMembers)] : ['None'],
    commuteMode: rec.commuteMode,
    homeAirSetup: rec.homeAirSetup,
    cookingFuel: rec.cookingFuel,
  };
}

export function parseAirQualityContext(raw: unknown): AirQualityContext | null {
  const rec = asRecord(raw);
  const city = asRecord(rec?.city);
  const assessment = asRecord(rec?.assessment);
  const windowRec = asRecord(rec?.ventilationWindow);
  const current = parseReadings(rec?.current);
  const subIndices = parseReadings(assessment?.subIndices);
  if (!rec || !city || !assessment || !windowRec || !current || !subIndices) return null;

  const lat = finiteInRange(city.lat, -90, 90);
  const lon = finiteInRange(city.lon, -180, 180);
  const cityName = boundedText(city.name, 60);
  const naqi = finiteInRange(assessment.naqi, 0, 500);
  const avgPm25 = finiteInRange(windowRec.avgPm25, 0, MAX_CONCENTRATION);
  const peakPm25 = finiteInRange(windowRec.peakPm25, 0, MAX_CONCENTRATION);
  const reduction = finiteInRange(windowRec.reductionVsPeakPercent, 0, 100);
  const advisories = Array.isArray(assessment.grapAdvisories)
    ? assessment.grapAdvisories
        .map((item) => boundedText(item, 200))
        .filter((item): item is string => item !== null)
        .slice(0, 5)
    : [];

  if (
    lat === null ||
    lon === null ||
    cityName === null ||
    naqi === null ||
    avgPm25 === null ||
    peakPm25 === null ||
    reduction === null ||
    !isOneOf(NAQI_CATEGORIES, assessment.category) ||
    !isOneOf(DOMINANT_POLLUTANTS, assessment.dominantPollutant) ||
    !isOneOf(GRAP_STAGES, assessment.grapStage) ||
    !isOneOf(VENTILATION_ACTION_TIERS, windowRec.actionTier) ||
    typeof windowRec.startLabel !== 'string' ||
    typeof windowRec.endLabel !== 'string' ||
    !HOUR_LABEL.test(windowRec.startLabel) ||
    !HOUR_LABEL.test(windowRec.endLabel)
  ) {
    return null;
  }

  return {
    city: {
      id: boundedText(city.id, 64) ?? 'city',
      name: cityName,
      state: boundedText(city.state, 60) ?? 'India',
      lat,
      lon,
      regionTag: boundedText(city.regionTag, 60) ?? 'India',
    },
    current,
    assessment: {
      naqi: Math.round(naqi),
      category: assessment.category,
      dominantPollutant: assessment.dominantPollutant,
      subIndices,
      grapStage: assessment.grapStage,
      grapTitle: boundedText(assessment.grapTitle, 120) ?? assessment.grapStage,
      grapAdvisories: advisories,
      healthMessage: boundedText(assessment.healthMessage, 400) ?? '',
    },
    ventilationWindow: {
      startLabel: windowRec.startLabel,
      endLabel: windowRec.endLabel,
      avgPm25: Math.round(avgPm25),
      peakPm25: Math.round(peakPm25),
      reductionVsPeakPercent: Math.round(reduction),
      actionTier: windowRec.actionTier,
      guidance: boundedText(windowRec.guidance, 400) ?? '',
    },
  };
}

/** Returns the trimmed question, or `null` when empty or not a string. */
export function parseAdvisorQuestion(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().slice(0, ADVISOR_QUESTION_MAX_LENGTH);
  return trimmed.length > 0 ? trimmed : null;
}
