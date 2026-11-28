import { Router } from 'express';
import { SlidingWindowRateLimiter } from '../src/utils/cache.ts';
import { detectPromptInjection } from '../src/utils/security.ts';
import type { AirQualityContext, HouseholdProfile } from '../src/types.ts';
import {
  fetchAirQualityByCoordinates,
  HttpServiceError,
  searchCitiesByQuery,
} from './airQualityService.ts';
import {
  extractReadableError,
  generateCleanAirPlan,
  streamAdvisorReply,
} from './geminiService.ts';

export function createApiRouter(): Router {
  const router = Router();
  const aiRateLimiter = new SlidingWindowRateLimiter(24, 60_000);

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  router.get('/geocode', async (req, res) => {
    try {
      const rawQuery = typeof req.query.q === 'string' ? req.query.q : '';
      const results = await searchCitiesByQuery(rawQuery);
      res.json({ results });
    } catch (err) {
      const status = err instanceof HttpServiceError ? err.statusCode : 500;
      const message = err instanceof Error ? err.message : 'Geocoding lookup failed.';
      res.status(status).json({ error: message });
    }
  });

  router.get('/air-quality', async (req, res) => {
    try {
      const payload = await fetchAirQualityByCoordinates({
        lat: Number(req.query.lat),
        lon: Number(req.query.lon),
        name: typeof req.query.name === 'string' ? req.query.name : undefined,
        state: typeof req.query.state === 'string' ? req.query.state : undefined,
        id: typeof req.query.id === 'string' ? req.query.id : undefined,
        regionTag: typeof req.query.regionTag === 'string' ? req.query.regionTag : undefined,
      });
      res.json(payload);
    } catch (err) {
      const status = err instanceof HttpServiceError ? err.statusCode : 500;
      const message = err instanceof Error ? err.message : 'Failed to fetch air quality telemetry.';
      res.status(status).json({ error: message });
    }
  });

  router.post('/plan', async (req, res) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!aiRateLimiter.allow(clientIp)) {
        return res
          .status(429)
          .json({ error: 'Too many requests. Please wait a minute before generating another plan.' });
      }

      const body = req.body as {
        airQuality?: AirQualityContext;
        profile?: HouseholdProfile;
      };

      if (!body?.airQuality || !body?.profile) {
        return res.status(400).json({ error: 'Missing airQuality telemetry or household profile.' });
      }

      const plan = await generateCleanAirPlan(body.airQuality, body.profile);
      res.json(plan);
    } catch (err) {
      const message = extractReadableError(err) || 'Failed to generate Clean-Air Plan.';
      res.status(500).json({ error: message });
    }
  });

  router.post('/advisor/stream', async (req, res) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!aiRateLimiter.allow(clientIp)) {
        return res
          .status(429)
          .json({ error: 'Rate limit reached. Please wait a moment before asking another question.' });
      }

      const body = req.body as {
        question?: string;
        airQuality?: AirQualityContext;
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

      const stream = await streamAdvisorReply({
        question: rawQuestion,
        airQuality: body.airQuality,
        profile: body.profile,
      });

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

  return router;
}
