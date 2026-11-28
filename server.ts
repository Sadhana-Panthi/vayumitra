import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  assessIndianNAQI,
  computeCleanestVentilationWindow,
} from './src/utils/naqi.ts';
import {
  buildSafeAdvisorPrompt,
  detectPromptInjection,
  sanitizeCityQuery,
  sanitizeUserText,
} from './src/utils/security.ts';
import { matchCityAlias } from './src/utils/cities.ts';
import { BoundedTtlCache, SlidingWindowRateLimiter } from './src/utils/cache.ts';
import type {
  AirQualityPayload,
  CityPreset,
  CleanAirRecommendation,
  HourlyAirPoint,
  HouseholdProfile,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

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

function extractReadableError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) return String(parsed.error.message);
    if (parsed?.message) return String(parsed.message);
  } catch {
    // not JSON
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
  const attempts: Array<{ model: string; level: ThinkingLevel; delayMs: number }> = [
    { model: PRIMARY_MODEL, level: ThinkingLevel.LOW, delayMs: 0 },
    { model: PRIMARY_MODEL, level: ThinkingLevel.LOW, delayMs: 600 },
    { model: FALLBACK_MODEL, level: ThinkingLevel.MINIMAL, delayMs: 400 },
  ];

  let lastErr: unknown;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await new Promise((r) => setTimeout(r, attempt.delayMs));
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

async function fetchWithRetry(url: string, retries = 2): Promise<Response> {
  let lastErr: unknown;
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
      if (res.ok) return res;
      if (res.status < 500 && res.status !== 429) return res;
      lastErr = new Error(`Upstream HTTP ${res.status}`);
    } catch (err) {
      lastErr = err;
    }
    if (i < retries) {
      await new Promise((r) => setTimeout(r, 300 * (i + 1)));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Upstream request failed');
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  const geocodeCache = new BoundedTtlCache<CityPreset[]>(150, 15 * 60_000);
  const airQualityCache = new BoundedTtlCache<AirQualityPayload>(150, 5 * 60_000);
  const aiRateLimiter = new SlidingWindowRateLimiter(24, 60_000);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/geocode', async (req, res) => {
    try {
      const rawQuery = typeof req.query.q === 'string' ? req.query.q : '';
      const cleanQuery = matchCityAlias(sanitizeCityQuery(rawQuery));
      if (cleanQuery.length < 2) {
        return res.status(400).json({ error: 'Please enter at least 2 characters for city search.' });
      }

      const cacheKey = cleanQuery.toLowerCase();
      const cached = geocodeCache.get(cacheKey);
      if (cached) {
        return res.json({ results: cached });
      }

      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        cleanQuery
      )}&count=8&language=en&format=json`;
      const upstream = await fetchWithRetry(url);
      if (!upstream.ok) {
        return res.status(502).json({ error: 'Open-Meteo Geocoding API returned an error.' });
      }
      const data = (await upstream.json()) as {
        results?: Array<{
          id: number;
          name: string;
          latitude: number;
          longitude: number;
          country_code?: string;
          admin1?: string;
          country?: string;
        }>;
      };

      const rawResults = data.results || [];
      // Prioritize Indian cities first
      const sorted = [...rawResults].sort((a, b) => {
        const aIn = a.country_code === 'IN' ? 0 : 1;
        const bIn = b.country_code === 'IN' ? 0 : 1;
        return aIn - bIn;
      });

      const results: CityPreset[] = sorted.slice(0, 6).map((item) => ({
        id: `geo_${item.id}`,
        name: item.name,
        state: item.admin1 || item.country || 'India',
        lat: Number(item.latitude.toFixed(4)),
        lon: Number(item.longitude.toFixed(4)),
        regionTag: item.country_code === 'IN' ? 'India' : item.country || 'Global',
      }));

      geocodeCache.set(cacheKey, results);
      res.json({ results });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Geocoding lookup failed.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/air-quality', async (req, res) => {
    try {
      const lat = Number(req.query.lat);
      const lon = Number(req.query.lon);
      const name = sanitizeCityQuery(String(req.query.name || 'Delhi')) || 'Delhi';
      const state = sanitizeCityQuery(String(req.query.state || 'India')) || 'India';
      const id = sanitizeCityQuery(String(req.query.id || name.toLowerCase())).replace(/\s+/g, '_') || 'city';
      const regionTag = sanitizeCityQuery(String(req.query.regionTag || 'India')) || 'India';

      if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        return res.status(400).json({ error: 'Invalid geographic coordinates.' });
      }

      const aqCacheKey = `${lat.toFixed(3)},${lon.toFixed(3)}`;
      const cachedAq = airQualityCache.get(aqCacheKey);
      if (cachedAq) {
        return res.json({
          ...cachedAq,
          city: { id, name, state, lat, lon, regionTag },
        });
      }

      const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm10,pm2_5,nitrogen_dioxide,ozone&hourly=pm10,pm2_5,nitrogen_dioxide,ozone&timezone=Asia%2FKolkata&forecast_days=1`;
      const upstream = await fetchWithRetry(url);
      if (!upstream.ok) {
        return res.status(502).json({ error: 'Open-Meteo Air Quality API returned an error.' });
      }

      const raw = (await upstream.json()) as {
        current?: {
          time?: string;
          pm2_5?: number;
          pm10?: number;
          nitrogen_dioxide?: number;
          ozone?: number;
        };
        hourly?: {
          time?: string[];
          pm2_5?: Array<number | null>;
          pm10?: Array<number | null>;
          nitrogen_dioxide?: Array<number | null>;
          ozone?: Array<number | null>;
        };
      };

      const currentReadings = {
        pm25: Number(raw.current?.pm2_5 ?? 0),
        pm10: Number(raw.current?.pm10 ?? 0),
        no2: Number(raw.current?.nitrogen_dioxide ?? 0),
        o3: Number(raw.current?.ozone ?? 0),
      };

      const times = raw.hourly?.time || [];
      const hourly: HourlyAirPoint[] = times.slice(0, 24).map((t, idx) => {
        const pm25 = Number(raw.hourly?.pm2_5?.[idx] ?? currentReadings.pm25);
        const pm10 = Number(raw.hourly?.pm10?.[idx] ?? currentReadings.pm10);
        const no2 = Number(raw.hourly?.nitrogen_dioxide?.[idx] ?? currentReadings.no2);
        const o3 = Number(raw.hourly?.ozone?.[idx] ?? currentReadings.o3);
        const hour24 = Number(t.slice(11, 13)) || idx;
        const pointAssessment = assessIndianNAQI({ pm25, pm10, no2, o3 });

        return {
          time: t,
          hourLabel: `${String(hour24).padStart(2, '0')}:00`,
          hour24,
          pm25: Math.round(pm25 * 10) / 10,
          pm10: Math.round(pm10 * 10) / 10,
          no2: Math.round(no2 * 10) / 10,
          o3: Math.round(o3 * 10) / 10,
          naqi: pointAssessment.naqi,
        };
      });

      const assessment = assessIndianNAQI(currentReadings);
      const ventilationWindow = computeCleanestVentilationWindow(hourly);

      const payload: AirQualityPayload = {
        city: { id, name, state, lat, lon, regionTag },
        fetchedAt: raw.current?.time || new Date().toISOString(),
        current: currentReadings,
        assessment,
        hourly,
        ventilationWindow,
      };

      airQualityCache.set(aqCacheKey, payload);
      res.json(payload);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch air quality telemetry.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/plan', async (req, res) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!aiRateLimiter.allow(clientIp)) {
        return res.status(429).json({ error: 'Too many requests. Please wait a minute before generating another plan.' });
      }

      const body = req.body as {
        airQuality?: Pick<AirQualityPayload, 'city' | 'current' | 'assessment' | 'ventilationWindow'>;
        profile?: HouseholdProfile;
      };

      if (!body?.airQuality || !body?.profile) {
        return res.status(400).json({ error: 'Missing airQuality telemetry or household profile.' });
      }

      const ai = getGeminiClient();
      const { airQuality, profile } = body;

      const safeCity = sanitizeUserText(airQuality.city.name, 60);
      const safeCommute = sanitizeUserText(profile.commuteMode, 50);
      const safeHomeAir = sanitizeUserText(profile.homeAirSetup, 50);
      const safeCooking = sanitizeUserText(profile.cookingFuel, 50);
      const safeSensitive = (profile.sensitiveMembers || [])
        .map((s) => sanitizeUserText(String(s), 40))
        .slice(0, 5)
        .join(', ');

      const prompt = [
        `Generate a practical, India-specific Clean-Air Action Plan for a family in ${safeCity}.`,
        `Live Telemetry: CPCB NAQI ${airQuality.assessment.naqi} (${airQuality.assessment.category}), GRAP ${airQuality.assessment.grapStage}, PM2.5=${airQuality.current.pm25.toFixed(1)} µg/m³, PM10=${airQuality.current.pm10.toFixed(1)} µg/m³, NO2=${airQuality.current.no2.toFixed(1)} µg/m³.`,
        `Cleanest Daytime Ventilation Window: ${airQuality.ventilationWindow.startLabel}–${airQuality.ventilationWindow.endLabel} (avg PM2.5 ${airQuality.ventilationWindow.avgPm25} µg/m³).`,
        `Household Profile: ${Math.min(20, Math.max(1, Number(profile.householdSize || 4)))} members; Sensitive groups: ${safeSensitive || 'None'}; Primary commute: ${safeCommute}; Home air setup: ${safeHomeAir}; Cooking fuel: ${safeCooking}.`,
        'Return EXACTLY 6 recommendations in JSON: 2 with category "Low-Emission Routine", 2 with category "Indoor Air Quality Hack", and 2 with category "Sustainable Swap".',
        'Each recommendation must explain its realistic PM2.5 exposure reduction (%) and weekly CO2e avoided (kg) grounded in Indian urban realities (e.g., metro/bus/EV pods, HEPA placement or DIY box-fan MERV-13 filter, PNG/induction cooking ventilation, wet-mopping, sealing window gaps).',
      ].join('\n');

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
        recommendations?: Array<Omit<CleanAirRecommendation, 'id'>>;
      };

      const recommendations: CleanAirRecommendation[] = (parsed.recommendations || [])
        .slice(0, 6)
        .map((item, idx) => ({
          id: `plan_${Date.now()}_${idx}`,
          title: String(item.title || 'Clean-air action').slice(0, 120),
          category: item.category,
          pm25ReductionPercent: Math.min(95, Math.max(1, Math.round(Number(item.pm25ReductionPercent || 15)))),
          weeklyCo2eAvoidedKg: Math.min(250, Math.max(0.2, Math.round(Number(item.weeklyCo2eAvoidedKg || 2) * 10) / 10)),
          rationale: String(item.rationale || '').slice(0, 480),
          actionStep: String(item.actionStep || '').slice(0, 240),
        }));

      res.json({
        summary: String(parsed.summary || ''),
        recommendations,
      });
    } catch (err) {
      const message = extractReadableError(err) || 'Failed to generate Clean-Air Plan.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/advisor/stream', async (req, res) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!aiRateLimiter.allow(clientIp)) {
        return res.status(429).json({ error: 'Rate limit reached. Please wait a moment before asking another question.' });
      }

      const body = req.body as {
        question?: string;
        airQuality?: Pick<AirQualityPayload, 'city' | 'current' | 'assessment' | 'ventilationWindow'>;
        profile?: HouseholdProfile;
      };

      const rawQuestion = typeof body?.question === 'string' ? body.question : '';
      if (!rawQuestion.trim()) {
        return res.status(400).json({ error: 'Please enter a question for VayuMitra Advisor.' });
      }

      const injectionCheck = detectPromptInjection(rawQuestion);
      if (injectionCheck.flagged) {
        return res.status(200).json({
          blocked: true,
          error: injectionCheck.reason,
        });
      }

      if (!body?.airQuality || !body?.profile) {
        return res.status(400).json({ error: 'Missing live air quality context or household profile.' });
      }

      const { systemInstruction, userPrompt } = buildSafeAdvisorPrompt({
        question: rawQuestion,
        airQuality: body.airQuality,
        profile: body.profile,
      });

      const ai = getGeminiClient();

      const stream = await withGeminiRetry((model, level) =>
        ai.models.generateContentStream({
          model,
          contents: userPrompt,
          config: {
            thinkingConfig: { thinkingLevel: level },
            systemInstruction,
          },
        })
      );

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');

      for await (const chunk of stream) {
        const text = chunk.text;
        if (text) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err) {
      const message = extractReadableError(err) || 'Streaming advisor failed.';
      if (!res.headersSent) {
        res.status(500).json({ error: message });
      } else {
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        res.end();
      }
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VayuMitra server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
