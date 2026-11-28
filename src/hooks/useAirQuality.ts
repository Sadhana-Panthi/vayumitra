import { useCallback, useEffect, useRef, useState } from 'react';
import type { AirQualityPayload, CityPreset } from '../types';
import { requestJson } from '../utils/api';

export interface AirQualityState {
  airQuality: AirQualityPayload | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

function airQualityUrl(city: CityPreset): string {
  const params = new URLSearchParams({
    lat: String(city.lat),
    lon: String(city.lon),
    name: city.name,
    state: city.state,
    id: city.id,
    regionTag: city.regionTag,
  });
  return `/api/air-quality?${params.toString()}`;
}

/**
 * Loads live NAQI telemetry for `city` and reloads whenever it changes.
 * Starting a new load aborts the previous request, and late responses are
 * ignored, so quickly switching cities never shows a previous city's data.
 */
export function useAirQuality(city: CityPreset): AirQualityState {
  const [airQuality, setAirQuality] = useState<AirQualityPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef<AbortController | null>(null);

  const load = useCallback(async (target: CityPreset) => {
    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    setLoading(true);
    setError(null);
    try {
      const data = await requestJson<AirQualityPayload>(
        airQualityUrl(target),
        'Could not load air quality data.',
        { signal: controller.signal }
      );
      if (!controller.signal.aborted) setAirQuality(data);
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : 'Air quality unavailable.');
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(city);
  }, [city, load]);

  useEffect(() => () => inFlight.current?.abort(), []);

  const refresh = useCallback(() => void load(city), [city, load]);

  return { airQuality, loading, error, refresh };
}
