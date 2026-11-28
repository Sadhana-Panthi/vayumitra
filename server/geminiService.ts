import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { buildSafeAdvisorPrompt, sanitizeUserText } from '../src/utils/security.ts';
import type {
  AirQualityContext,
  CleanAirRecommendation,
  HouseholdProfile,
  RecommendationCategory,
} from '../src/types.ts';

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

const VALID_CATEGORIES = new Set<RecommendationCategory>([
  'Low-Emission Routine',
  'Indoor Air Quality Hack',
  'Sustainable Swap',
]);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function extractReadableError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: unknown }; message?: unknown };
    if (parsed?.error?.message) return String(parsed.error.message);
    if (parsed?.message) return String(parsed.message);
  } catch {
    // Plain error string
  }
  return raw;
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429');
}

async function withGeminiRetry<T>(
  fn: (model: string, thinkingLevel: ThinkingLevel) => Promise<T>
): Promise<T> {
  const attempts: ReadonlyArray<{ model: string; level: ThinkingLevel; delayMs: number }> = [
    { model: PRIMARY_MODEL, level: ThinkingLevel.LOW, delayMs: 0 },
    { model: PRIMARY_MODEL, level: ThinkingLevel.LOW, delayMs: 600 },
    { model: FALLBACK_MODEL, level: ThinkingLevel.MINIMAL, delayMs: 400 },
  ];

  let lastErr: unknown;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, attempt.delayMs));
    }
    try {
      return await fn(attempt.model, attempt.level);
    } catch (err) {
      lastErr = err;
      if (!isTransientError(err)) {
        throw err;
      }
    }
  }
  throw lastErr;
}

export function buildCleanAirPlanPrompt(
  airQuality: AirQualityContext,
  profile: HouseholdProfile
): string {
  const safeCity = sanitizeUserText(airQuality.city.name, 60);
  const safeCommute = sanitizeUserText(profile.commuteMode, 50);
  const safeHomeAir = sanitizeUserText(profile.homeAirSetup, 50);
  const safeCooking = sanitizeUserText(profile.cookingFuel, 50);
  const safeSensitive = (profile.sensitiveMembers || [])
    .map((member) => sanitizeUserText(String(member), 40))
    .slice(0, 5)
    .join(', ');
  const householdCount = Math.min(20, Math.max(1, Number(profile.householdSize || 4)));

  return [
    `Generate a practical, India-specific Clean-Air Action Plan for a family in ${safeCity}.`,
    `Live Telemetry: CPCB NAQI ${airQuality.assessment.naqi} (${airQuality.assessment.category}), GRAP ${airQuality.assessment.grapStage}, PM2.5=${airQuality.current.pm25.toFixed(1)} µg/m³, PM10=${airQuality.current.pm10.toFixed(1)} µg/m³, NO2=${airQuality.current.no2.toFixed(1)} µg/m³.`,
    `Cleanest Daytime Ventilation Window: ${airQuality.ventilationWindow.startLabel}–${airQuality.ventilationWindow.endLabel} (avg PM2.5 ${airQuality.ventilationWindow.avgPm25} µg/m³).`,
    `Household Profile: ${householdCount} members; Sensitive groups: ${safeSensitive || 'None'}; Primary commute: ${safeCommute}; Home air setup: ${safeHomeAir}; Cooking fuel: ${safeCooking}.`,
    'Return EXACTLY 6 recommendations in JSON: 2 with category "Low-Emission Routine", 2 with category "Indoor Air Quality Hack", and 2 with category "Sustainable Swap".',
    'Each recommendation must explain its realistic PM2.5 exposure reduction (%) and weekly CO2e avoided (kg) grounded in Indian urban realities (e.g., metro/bus/EV pods, HEPA placement or DIY box-fan MERV-13 filter, PNG/induction cooking ventilation, wet-mopping, sealing window gaps).',
  ].join('\n');
}

export function normalizePlanRecommendations(
  rawItems: Array<Partial<Omit<CleanAirRecommendation, 'id'>>>,
  timestamp = Date.now()
): CleanAirRecommendation[] {
  return rawItems.slice(0, 6).map((item, idx) => {
    const category = VALID_CATEGORIES.has(item.category as RecommendationCategory)
      ? (item.category as RecommendationCategory)
      : 'Low-Emission Routine';

    const pm25Raw = Number(item.pm25ReductionPercent ?? 15);
    const pm25ReductionPercent = Number.isFinite(pm25Raw)
      ? Math.min(95, Math.max(1, Math.round(pm25Raw)))
      : 15;

    const co2Raw = Number(item.weeklyCo2eAvoidedKg ?? 2);
    const weeklyCo2eAvoidedKg = Number.isFinite(co2Raw)
      ? Math.min(250, Math.max(0.2, Math.round(co2Raw * 10) / 10))
      : 2;

    return {
      id: `plan_${timestamp}_${idx}`,
      title: String(item.title || 'Clean-air action').slice(0, 120),
      category,
      pm25ReductionPercent,
      weeklyCo2eAvoidedKg,
      rationale: String(item.rationale || '').slice(0, 480),
      actionStep: String(item.actionStep || '').slice(0, 240),
    };
  });
}

export async function generateCleanAirPlan(
  airQuality: AirQualityContext,
  profile: HouseholdProfile
): Promise<{ summary: string; recommendations: CleanAirRecommendation[] }> {
  const ai = getGeminiClient();
  const prompt = buildCleanAirPlanPrompt(airQuality, profile);

  const response = await withGeminiRetry((model, level) =>
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: level },
        systemInstruction:
          'You are an Indian environmental engineering advisor. Produce realistic, scientifically grounded recommendations tailored to Indian cities and households. Never invent absurd numbers.',
        responseMimeType: 'application/json',
        responseSchema: {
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
                  category: {
                    type: Type.STRING,
                    enum: [
                      'Low-Emission Routine',
                      'Indoor Air Quality Hack',
                      'Sustainable Swap',
                    ],
                  },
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
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    summary?: string;
    recommendations?: Array<Partial<Omit<CleanAirRecommendation, 'id'>>>;
  };

  return {
    summary: String(parsed.summary || ''),
    recommendations: normalizePlanRecommendations(parsed.recommendations || []),
  };
}

export async function streamAdvisorReply(params: {
  question: string;
  airQuality: AirQualityContext;
  profile: HouseholdProfile;
}) {
  const { systemInstruction, userPrompt } = buildSafeAdvisorPrompt(params);
  const ai = getGeminiClient();

  return withGeminiRetry((model, level) =>
    ai.models.generateContentStream({
      model,
      contents: userPrompt,
      config: {
        thinkingConfig: { thinkingLevel: level },
        systemInstruction,
      },
    })
  );
}
