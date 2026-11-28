import { Router, type Request } from 'express';
import { SlidingWindowRateLimiter } from './cache.ts';
import { detectPromptInjection } from '../src/utils/security.ts';
import { fetchAirQualityByCoordinates, searchCitiesByQuery } from './airQualityService.ts';
import { generateCleanAirPlan, streamAdvisorReply } from './geminiService.ts';
import { HttpServiceError, sendError } from './httpError.ts';
import {
  parseAdvisorQuestion,
  parseAirQualityContext,
  parseHouseholdProfile,
} from './requestValidation.ts';

/** Per-client request budgets (requests per rolling minute). */
const AI_REQUESTS_PER_MINUTE = 24;
const DATA_REQUESTS_PER_MINUTE = 90;
const ONE_MINUTE_MS = 60_000;

function queryString(req: Request, key: string): string | undefined {
  const value = req.query[key];
  return typeof value === 'string' ? value : undefined;
}

function clientKey(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

/**
 * Builds the `/api` router. Limiters are created per router instance so tests
 * (and multiple app instances) never share request budgets.
 */
export function createApiRouter(): Router {
  const router = Router();
  const aiLimiter = new SlidingWindowRateLimiter(AI_REQUESTS_PER_MINUTE, ONE_MINUTE_MS);
  const dataLimiter = new SlidingWindowRateLimiter(DATA_REQUESTS_PER_MINUTE, ONE_MINUTE_MS);

  router.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    const limiter = req.method === 'POST' ? aiLimiter : dataLimiter;
    if (req.path !== '/health' && !limiter.allow(clientKey(req))) {
      res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
      return;
    }
    next();
  });

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  router.get('/geocode', async (req, res) => {
    try {
      const results = await searchCitiesByQuery(queryString(req, 'q') ?? '');
      res.json({ results });
    } catch (err) {
      sendError(res, err, 'Geocoding lookup failed.');
    }
  });

  router.get('/air-quality', async (req, res) => {
    try {
      const payload = await fetchAirQualityByCoordinates({
        lat: Number(queryString(req, 'lat')),
        lon: Number(queryString(req, 'lon')),
        name: queryString(req, 'name'),
        state: queryString(req, 'state'),
        id: queryString(req, 'id'),
        regionTag: queryString(req, 'regionTag'),
      });
      res.json(payload);
    } catch (err) {
      sendError(res, err, 'Failed to fetch air quality telemetry.');
    }
  });

  router.post('/plan', async (req, res) => {
    try {
      const airQuality = parseAirQualityContext(req.body?.airQuality);
      const profile = parseHouseholdProfile(req.body?.profile);
      if (!airQuality || !profile) {
        throw new HttpServiceError(
          400,
          'Missing or invalid air quality telemetry or household profile.'
        );
      }
      res.json(await generateCleanAirPlan(airQuality, profile));
    } catch (err) {
      sendError(res, err, 'Failed to generate Clean-Air Plan.');
    }
  });

  router.post('/advisor/stream', async (req, res) => {
    const abort = new AbortController();
    // Stop paying for Gemini tokens as soon as the browser disconnects.
    res.on('close', () => abort.abort());

    try {
      const question = parseAdvisorQuestion(req.body?.question);
      if (!question) {
        throw new HttpServiceError(400, 'Please enter a question for VayuMitra Advisor.');
      }

      const injectionCheck = detectPromptInjection(question);
      if (injectionCheck.flagged) {
        res.json({ blocked: true, error: injectionCheck.reason });
        return;
      }

      const airQuality = parseAirQualityContext(req.body?.airQuality);
      const profile = parseHouseholdProfile(req.body?.profile);
      if (!airQuality || !profile) {
        throw new HttpServiceError(
          400,
          'Missing or invalid live air quality context or household profile.'
        );
      }

      const stream = await streamAdvisorReply({ question, airQuality, profile }, abort.signal);

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');

      for await (const chunk of stream) {
        if (abort.signal.aborted) return;
        if (chunk.text) {
          res.write(`data: ${JSON.stringify({ text: chunk.text })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err) {
      if (abort.signal.aborted) return;
      if (!res.headersSent) {
        sendError(res, err, 'Streaming advisor failed.');
        return;
      }
      const message = err instanceof HttpServiceError ? err.message : 'Streaming advisor failed.';
      res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
      res.end();
    }
  });

  return router;
}
