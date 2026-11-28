import type { AirQualityContext, AirQualityPayload } from '../types';

/**
 * Extracts the compact telemetry subset required by Gemini plan and advisor endpoints.
 */
export function buildAirQualityContext(airQuality: AirQualityPayload): AirQualityContext {
  return {
    city: airQuality.city,
    current: airQuality.current,
    assessment: airQuality.assessment,
    ventilationWindow: airQuality.ventilationWindow,
  };
}

/**
 * Normalizes API error payloads into a clean user-facing message.
 */
export function extractApiErrorMessage(payload: unknown, fallback: string): string {
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'error' in payload &&
    typeof (payload as { error?: unknown }).error === 'string' &&
    (payload as { error: string }).error.trim()
  ) {
    return (payload as { error: string }).error.trim();
  }
  return fallback;
}
