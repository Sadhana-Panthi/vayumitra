import { BoundedTtlCache } from './cache.ts';
import { matchCityAlias } from '../src/utils/cities.ts';
import { assessIndianNAQI, computeCleanestVentilationWindow } from '../src/utils/naqi.ts';
import { sanitizeCityQuery } from '../src/utils/security.ts';
import type { AirQualityPayload, CityPreset, HourlyAirPoint } from '../src/types.ts';
import { HttpServiceError } from './httpError.ts';

interface OpenMeteoGeoResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country_code?: string;
  admin1?: string;
  country?: string;
}

interface OpenMeteoAirResponse {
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
}

const UPSTREAM_TIMEOUT_MS = 10_000;
const MAX_GEOCODE_RESULTS = 6;
const HOURS_PER_DAY = 24;

const roundTo = (value: number, decimals: number): number => Number(value.toFixed(decimals));

const geocodeCache = new BoundedTtlCache<CityPreset[]>(150, 15 * 60_000);
const airQualityCache = new BoundedTtlCache<AirQualityPayload>(150, 5 * 60_000);

/** GET with timeout and linear backoff; retries only on network errors, 5xx, and 429. */
async function fetchWithRetry(url: string, retries = 2): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });
      if (res.ok || (res.status < 500 && res.status !== 429)) {
        return res;
      }
      lastErr = new Error(`Upstream HTTP ${res.status}`);
    } catch (err) {
      lastErr = err;
    }
    if (attempt < retries) {
      await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Upstream request failed');
}

export async function searchCitiesByQuery(rawQuery: string): Promise<CityPreset[]> {
  const cleanQuery = matchCityAlias(sanitizeCityQuery(rawQuery));
  if (cleanQuery.length < 2) {
    throw new HttpServiceError(400, 'Please enter at least 2 characters for city search.');
  }

  const cacheKey = cleanQuery.toLowerCase();
  const cached = geocodeCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    cleanQuery
  )}&count=8&language=en&format=json`;
  const upstream = await fetchWithRetry(url);
  if (!upstream.ok) {
    throw new HttpServiceError(502, 'Open-Meteo Geocoding API returned an error.');
  }

  const data = (await upstream.json()) as { results?: OpenMeteoGeoResult[] };
  const rawResults = data.results || [];

  // Prioritize Indian cities first
  const sorted = [...rawResults].sort((a, b) => {
    const aIsIndia = a.country_code === 'IN' ? 0 : 1;
    const bIsIndia = b.country_code === 'IN' ? 0 : 1;
    return aIsIndia - bIsIndia;
  });

  const results: CityPreset[] = sorted.slice(0, MAX_GEOCODE_RESULTS).map((item) => ({
    id: `geo_${item.id}`,
    name: item.name,
    state: item.admin1 || item.country || 'India',
    lat: roundTo(item.latitude, 4),
    lon: roundTo(item.longitude, 4),
    regionTag: item.country_code === 'IN' ? 'India' : item.country || 'Global',
  }));

  geocodeCache.set(cacheKey, results);
  return results;
}

export async function fetchAirQualityByCoordinates(params: {
  lat: number;
  lon: number;
  name?: string;
  state?: string;
  id?: string;
  regionTag?: string;
}): Promise<AirQualityPayload> {
  const { lat, lon } = params;
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    throw new HttpServiceError(400, 'Invalid geographic coordinates.');
  }

  const cityName = sanitizeCityQuery(params.name || 'Delhi') || 'Delhi';
  const cityState = sanitizeCityQuery(params.state || 'India') || 'India';
  const cityId =
    sanitizeCityQuery(params.id || cityName.toLowerCase()).replace(/\s+/g, '_') || 'city';
  const regionTag = sanitizeCityQuery(params.regionTag || 'India') || 'India';
  const city: CityPreset = { id: cityId, name: cityName, state: cityState, lat, lon, regionTag };

  const cacheKey = `${lat.toFixed(3)},${lon.toFixed(3)}`;
  const cached = airQualityCache.get(cacheKey);
  if (cached) {
    return { ...cached, city };
  }

  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm10,pm2_5,nitrogen_dioxide,ozone&hourly=pm10,pm2_5,nitrogen_dioxide,ozone&timezone=Asia%2FKolkata&forecast_days=1`;
  const upstream = await fetchWithRetry(url);
  if (!upstream.ok) {
    throw new HttpServiceError(502, 'Open-Meteo Air Quality API returned an error.');
  }

  const raw = (await upstream.json()) as OpenMeteoAirResponse;
  const current = {
    pm25: Number(raw.current?.pm2_5 ?? 0),
    pm10: Number(raw.current?.pm10 ?? 0),
    no2: Number(raw.current?.nitrogen_dioxide ?? 0),
    o3: Number(raw.current?.ozone ?? 0),
  };

  const times = raw.hourly?.time || [];
  const hourly: HourlyAirPoint[] = times.slice(0, HOURS_PER_DAY).map((time, idx) => {
    const pm25 = Number(raw.hourly?.pm2_5?.[idx] ?? current.pm25);
    const pm10 = Number(raw.hourly?.pm10?.[idx] ?? current.pm10);
    const no2 = Number(raw.hourly?.nitrogen_dioxide?.[idx] ?? current.no2);
    const o3 = Number(raw.hourly?.ozone?.[idx] ?? current.o3);
    const hour24 = Number(time.slice(11, 13)) || idx;
    const pointAssessment = assessIndianNAQI({ pm25, pm10, no2, o3 });

    return {
      time,
      hourLabel: `${String(hour24).padStart(2, '0')}:00`,
      hour24,
      pm25: roundTo(pm25, 1),
      pm10: roundTo(pm10, 1),
      no2: roundTo(no2, 1),
      o3: roundTo(o3, 1),
      naqi: pointAssessment.naqi,
    };
  });

  const payload: AirQualityPayload = {
    city,
    fetchedAt: raw.current?.time || new Date().toISOString(),
    current,
    assessment: assessIndianNAQI(current),
    hourly,
    ventilationWindow: computeCleanestVentilationWindow(hourly),
  };

  airQualityCache.set(cacheKey, payload);
  return payload;
}
