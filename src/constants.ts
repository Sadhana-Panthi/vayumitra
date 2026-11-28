/**
 * Single source of truth for every enumerated value shared by the UI, the
 * Express API validators, Gemini prompts, and Firestore writes. The union types
 * in `types.ts` are derived from these tuples so they can never drift apart.
 */

export const SENSITIVE_MEMBER_OPTIONS = [
  'Infants & Toddlers',
  'Elderly (60+)',
  'Asthma / Respiratory',
  'Pregnant Member',
  'None',
] as const;

export const COMMUTE_MODE_OPTIONS = [
  'Metro / Public Transit',
  'Two-Wheeler',
  'Private Car',
  'Walk / Cycle',
  'Work From Home',
] as const;

export const HOME_AIR_SETUP_OPTIONS = [
  'Natural Cross-Ventilation',
  'HEPA Air Purifier',
  'Exhaust + Window Mesh',
  'AC Recirculation Only',
] as const;

export const COOKING_FUEL_OPTIONS = [
  'PNG Piped Gas',
  'LPG Cylinder',
  'Electric / Induction',
  'Solid Biomass',
] as const;

export const RECOMMENDATION_CATEGORIES = [
  'Low-Emission Routine',
  'Indoor Air Quality Hack',
  'Sustainable Swap',
] as const;

export const PLEDGE_CATEGORY_OPTIONS = [
  'Carpool Pod',
  'Zero Leaf Burning',
  'RWA Dust Control',
  'Clean Commute',
] as const;

export const NAQI_CATEGORIES = [
  'Good',
  'Satisfactory',
  'Moderate',
  'Poor',
  'Very Poor',
  'Severe',
] as const;

export const GRAP_STAGES = [
  'Baseline',
  'GRAP Stage I',
  'GRAP Stage II',
  'GRAP Stage III',
  'GRAP Stage IV',
] as const;

export const DOMINANT_POLLUTANTS = ['PM2.5', 'PM10', 'NO₂', 'O₃'] as const;

export const VENTILATION_ACTION_TIERS = [
  'Open Cross-Ventilate',
  'Brief Purge Only',
  'Keep Sealed & Filter',
] as const;

/** Household size bounds enforced by the form, API validator, and Firestore rules. */
export const HOUSEHOLD_SIZE = { min: 1, max: 20 } as const;

/** Rounds and clamps any input to a valid household size (non-numbers become the minimum). */
export function clampHouseholdSize(value: unknown): number {
  const num = Math.round(Number(value));
  if (!Number.isFinite(num)) return HOUSEHOLD_SIZE.min;
  return Math.min(HOUSEHOLD_SIZE.max, Math.max(HOUSEHOLD_SIZE.min, num));
}

/** CPCB 24-hour PM2.5 national ambient standard (µg/m³). */
export const CPCB_PM25_SAFE_LIMIT = 60;

/** Max characters accepted for an advisor question (UI, API, and prompt builder). */
export const ADVISOR_QUESTION_MAX_LENGTH = 600;

/** Default household profile used before a signed-in profile is loaded. */
export const DEFAULT_HOUSEHOLD_PROFILE = {
  city: 'Delhi',
  householdSize: 4,
  sensitiveMembers: ['Elderly (60+)'],
  commuteMode: 'Metro / Public Transit',
  homeAirSetup: 'HEPA Air Purifier',
  cookingFuel: 'PNG Piped Gas',
} as const;

/** Type guard: narrows an unknown value to a member of a readonly string tuple. */
export function isOneOf<T extends string>(options: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (options as readonly string[]).includes(value);
}
