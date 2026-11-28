import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { isOneOf, RECOMMENDATION_CATEGORIES } from '../src/constants.ts';
import { buildSafeAdvisorPrompt } from '../src/utils/security.ts';
import { BoundedTtlCache } from './cache.ts';
import type { AirQualityContext, CleanAirRecommendation, HouseholdProfile } from '../src/types.ts';
import { HttpServiceError } from './httpError.ts';

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';
const PLAN_SIZE = 6;

/** Clamp ranges for model-estimated impact metrics (guards against absurd outputs). */
const PM25_REDUCTION_RANGE = { min: 1, max: 95, fallback: 15 } as const;
const WEEKLY_CO2E_RANGE = { min: 0.2, max: 250, fallback: 2 } as const;

const PLAN_SYSTEM_INSTRUCTION =
  'You are an Indian environmental engineering advisor. Produce realistic, scientifically grounded recommendations tailored to Indian cities and households. Never invent absurd numbers.';

const PLAN_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.STRING,
      description: 'A 2-sentence overview tailored to the city NAQI and household.',
    },
    recommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          category: { type: Type.STRING, enum: [...RECOMMENDATION_CATEGORIES] },
          pm25ReductionPercent: { type: Type.NUMBER },
          weeklyCo2eAvoidedKg: { type: Type.NUMBER },
          rationale: { type: Type.STRING },
          actionStep: { type: Type.STRING },
        },
        required: [
          'title',
          'category',
          'pm25ReductionPercent',
          'weeklyCo2eAvoidedKg',
          'rationale',
          'actionStep',
        ],
      },
    },
  },
  required: ['summary', 'recommendations'],
};

/** Retry ladder: two attempts on the primary model, then a lighter fallback model. */
const RETRY_ATTEMPTS: ReadonlyArray<{ model: string; level: ThinkingLevel; delayMs: number }> = [
  { model: PRIMARY_MODEL, level: ThinkingLevel.LOW, delayMs: 0 },
  { model: PRIMARY_MODEL, level: ThinkingLevel.LOW, delayMs: 600 },
  { model: FALLBACK_MODEL, level: ThinkingLevel.MINIMAL, delayMs: 400 },
];

type RawRecommendation = Partial<Omit<CleanAirRecommendation, 'id'>>;

export interface CleanAirPlan {
  summary: string;
  recommendations: CleanAirRecommendation[];
}

const planCache = new BoundedTtlCache<CleanAirPlan>(100, 10 * 60_000);
let cachedClient: GoogleGenAI | null = null;

/** Lazily creates one shared client so HTTP connections are reused across requests. */
function getGeminiClient(): GoogleGenAI {
  if (cachedClient) return cachedClient;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new HttpServiceError(503, 'AI service is not configured on the server.');
  }
  cachedClient = new GoogleGenAI({ apiKey });
  return cachedClient;
}

/** Unwraps Google API JSON error envelopes into a plain message (used for server logs). */
export function extractReadableError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: unknown }; message?: unknown };
    if (parsed?.error?.message) return String(parsed.error.message);
    if (parsed?.message) return String(parsed.message);
  } catch {
    // Not JSON: the raw message is already readable.
  }
  return raw;
}

export function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429');
}

/**
 * Maps any Gemini/SDK failure to a client-safe `HttpServiceError`. The raw
 * upstream message is logged server-side only and never sent to the browser.
 */
export function toAiServiceError(err: unknown): HttpServiceError {
  if (err instanceof HttpServiceError) return err;
  console.error('[gemini]', extractReadableError(err));
  if (isTransientError(err)) {
    return new HttpServiceError(503, 'AI service is busy right now. Please try again in a moment.');
  }
  return new HttpServiceError(502, 'AI service could not complete the request.');
}

/**
 * Runs `fn` through the retry ladder. Transient failures (429/503) move to the
 * next attempt; anything else, or exhausting the ladder, surfaces as a
 * client-safe `HttpServiceError`.
 */
async function withGeminiRetry<T>(
  fn: (model: string, thinkingLevel: ThinkingLevel) => Promise<T>
): Promise<T> {
  let lastErr: unknown;
  for (const attempt of RETRY_ATTEMPTS) {
    if (attempt.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, attempt.delayMs));
    }
    try {
      return await fn(attempt.model, attempt.level);
    } catch (err) {
      lastErr = err;
      if (!isTransientError(err)) {
        throw toAiServiceError(err);
      }
    }
  }
  throw toAiServiceError(lastErr);
}

function clampOrFallback(
  value: unknown,
  range: { min: number; max: number; fallback: number },
  round: (n: number) => number
): number {
  const num = Number(value ?? range.fallback);
  return Number.isFinite(num)
    ? Math.min(range.max, Math.max(range.min, round(num)))
    : range.fallback;
}

/**
 * Builds the plan prompt. Inputs must come from `requestValidation.ts`, which
 * has already enum-checked, clamped, and sanitized every field.
 */
export function buildCleanAirPlanPrompt(
  airQuality: AirQualityContext,
  profile: HouseholdProfile
): string {
  const { city, assessment, current, ventilationWindow } = airQuality;
  const sensitive = profile.sensitiveMembers.join(', ') || 'None';

  return [
    `Generate a practical, India-specific Clean-Air Action Plan for a family in ${city.name}.`,
    `Live Telemetry: CPCB NAQI ${assessment.naqi} (${assessment.category}), GRAP ${assessment.grapStage}, PM2.5=${current.pm25.toFixed(1)} µg/m³, PM10=${current.pm10.toFixed(1)} µg/m³, NO2=${current.no2.toFixed(1)} µg/m³.`,
    `Cleanest Daytime Ventilation Window: ${ventilationWindow.startLabel}–${ventilationWindow.endLabel} (avg PM2.5 ${ventilationWindow.avgPm25} µg/m³).`,
    `Household Profile: ${profile.householdSize} members; Sensitive groups: ${sensitive}; Primary commute: ${profile.commuteMode}; Home air setup: ${profile.homeAirSetup}; Cooking fuel: ${profile.cookingFuel}.`,
    `Return EXACTLY ${PLAN_SIZE} recommendations in JSON: 2 with category "Low-Emission Routine", 2 with category "Indoor Air Quality Hack", and 2 with category "Sustainable Swap".`,
    'Each recommendation must explain its realistic PM2.5 exposure reduction (%) and weekly CO2e avoided (kg) grounded in Indian urban realities (e.g., metro/bus/EV pods, HEPA placement or DIY box-fan MERV-13 filter, PNG/induction cooking ventilation, wet-mopping, sealing window gaps).',
  ].join('\n');
}

/** Validates and clamps raw model output into at most six well-formed recommendations. */
export function normalizePlanRecommendations(
  rawItems: RawRecommendation[],
  timestamp = Date.now()
): CleanAirRecommendation[] {
  return rawItems.slice(0, PLAN_SIZE).map((item, idx) => ({
    id: `plan_${timestamp}_${idx}`,
    title: String(item.title || 'Clean-air action').slice(0, 120),
    category: isOneOf(RECOMMENDATION_CATEGORIES, item.category)
      ? item.category
      : RECOMMENDATION_CATEGORIES[0],
    pm25ReductionPercent: clampOrFallback(
      item.pm25ReductionPercent,
      PM25_REDUCTION_RANGE,
      Math.round
    ),
    weeklyCo2eAvoidedKg: clampOrFallback(
      item.weeklyCo2eAvoidedKg,
      WEEKLY_CO2E_RANGE,
      (n) => Math.round(n * 10) / 10
    ),
    rationale: String(item.rationale || '').slice(0, 480),
    actionStep: String(item.actionStep || '').slice(0, 240),
  }));
}

/**
 * Parses Gemini's JSON text. Missing or mistyped fields degrade to defaults;
 * unparseable JSON throws a 502 `HttpServiceError`.
 */
export function parsePlanResponse(text: string | undefined): CleanAirPlan {
  let parsed: { summary?: unknown; recommendations?: unknown } = {};
  try {
    parsed = JSON.parse((text ?? '{}').trim());
  } catch {
    throw new HttpServiceError(502, 'AI service returned an unreadable plan. Please try again.');
  }
  return {
    summary: typeof parsed.summary === 'string' ? parsed.summary.slice(0, 600) : '',
    recommendations: normalizePlanRecommendations(
      Array.isArray(parsed.recommendations) ? (parsed.recommendations as RawRecommendation[]) : []
    ),
  };
}

export async function generateCleanAirPlan(
  airQuality: AirQualityContext,
  profile: HouseholdProfile
): Promise<CleanAirPlan> {
  const prompt = buildCleanAirPlanPrompt(airQuality, profile);
  // Identical city telemetry + household inputs reuse a recent plan instead of a new Gemini call.
  const cached = planCache.get(prompt);
  if (cached) return cached;

  const ai = getGeminiClient();

  const response = await withGeminiRetry((model, level) =>
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: level },
        systemInstruction: PLAN_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: PLAN_RESPONSE_SCHEMA,
      },
    })
  );

  const plan = parsePlanResponse(response.text);
  if (plan.recommendations.length > 0) planCache.set(prompt, plan);
  return plan;
}

export async function streamAdvisorReply(
  params: { question: string; airQuality: AirQualityContext; profile: HouseholdProfile },
  abortSignal?: AbortSignal
) {
  const { systemInstruction, userPrompt } = buildSafeAdvisorPrompt(params);
  const ai = getGeminiClient();

  return withGeminiRetry((model, level) =>
    ai.models.generateContentStream({
      model,
      contents: userPrompt,
      config: {
        thinkingConfig: { thinkingLevel: level },
        systemInstruction,
        abortSignal,
      },
    })
  );
}
