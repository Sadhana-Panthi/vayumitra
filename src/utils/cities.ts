import type { CityPreset } from '../types';

export const INDIAN_CITY_PRESETS: CityPreset[] = [
  {
    id: 'delhi',
    name: 'Delhi',
    state: 'NCT Delhi',
    lat: 28.6139,
    lon: 77.209,
    regionTag: 'Indo-Gangetic Basin',
  },
  {
    id: 'gurugram',
    name: 'Gurugram',
    state: 'Haryana',
    lat: 28.4595,
    lon: 77.0266,
    regionTag: 'NCR South',
  },
  {
    id: 'noida',
    name: 'Noida',
    state: 'Uttar Pradesh',
    lat: 28.5355,
    lon: 77.391,
    regionTag: 'NCR East',
  },
  {
    id: 'lucknow',
    name: 'Lucknow',
    state: 'Uttar Pradesh',
    lat: 26.8467,
    lon: 80.9462,
    regionTag: 'Central Ganga Plain',
  },
  {
    id: 'kanpur',
    name: 'Kanpur',
    state: 'Uttar Pradesh',
    lat: 26.4499,
    lon: 80.3319,
    regionTag: 'Industrial Belt',
  },
  {
    id: 'patna',
    name: 'Patna',
    state: 'Bihar',
    lat: 25.5941,
    lon: 85.1376,
    regionTag: 'Lower Ganga Basin',
  },
  {
    id: 'bengaluru',
    name: 'Bengaluru',
    state: 'Karnataka',
    lat: 12.9716,
    lon: 77.5946,
    regionTag: 'Deccan Plateau',
  },
  {
    id: 'mumbai',
    name: 'Mumbai',
    state: 'Maharashtra',
    lat: 19.076,
    lon: 72.8777,
    regionTag: 'Konkan Coast',
  },
  {
    id: 'kolkata',
    name: 'Kolkata',
    state: 'West Bengal',
    lat: 22.5726,
    lon: 88.3639,
    regionTag: 'Deltaic Plain',
  },
];

export function matchCityAlias(query: string): string {
  const normalized = query.trim().toLowerCase();
  if (normalized === 'bangalore') return 'Bengaluru';
  if (normalized === 'gurgaon') return 'Gurugram';
  if (normalized === 'bombay') return 'Mumbai';
  if (normalized === 'calcutta') return 'Kolkata';
  return query.trim();
}
