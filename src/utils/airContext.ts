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
