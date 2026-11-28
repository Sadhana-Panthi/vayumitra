import type { CommunityPledgeItem, FamilyRoutineItem } from '../types';

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DEFAULT_LOCAL_ROUTINES: FamilyRoutineItem[] = [
  {
    id: 'rt_seed_1',
    ownerId: 'local_preview',
    title: 'Cross-ventilate strictly during midday PM2.5 trough',
    category: 'Indoor Air Quality Hack',
    pm25ReductionPercent: 28,
    weeklyCo2eAvoidedKg: 2.4,
    rationale:
      'Opening opposite windows for 15 minutes during peak afternoon dispersion clears indoor CO₂ without trapping morning inversion smog.',
    completedToday: true,
    lastCompletedDate: getTodayIsoDate(),
    streak: 4,
  },
  {
    id: 'rt_seed_2',
    ownerId: 'local_preview',
    title: 'Switch evening neighborhood errands to walking or e-rickshaw',
    category: 'Low-Emission Routine',
    pm25ReductionPercent: 18,
    weeklyCo2eAvoidedKg: 7.8,
    rationale:
      'Eliminating cold-start short car/two-wheeler trips under 3 km cuts tailpipe NOx and local PM2.5 spikes.',
    completedToday: false,
    lastCompletedDate: '',
    streak: 2,
  },
];

export const DEFAULT_COMMUNITY_PLEDGES: CommunityPledgeItem[] = [
  {
    id: 'plg_delhi_vasant',
    creatorId: 'seed_organizer_1',
    creatorName: 'Ananya Sharma',
    city: 'Delhi',
    neighborhood: 'Vasant Kunj Sector B',
    category: 'Zero Leaf Burning',
    title: 'Zero Dry-Leaf Burning & Composting Pit Drive',
    description:
      'RWA horticulture staff and morning walkers monitor park corners and convert fallen winter leaves into garden compost instead of burning.',
    supportersCount: 0,
    joinedByCurrentUser: false,
  },
  {
    id: 'plg_bengaluru_indiranagar',
    creatorId: 'seed_organizer_2',
    creatorName: 'Karthik Rao',
    city: 'Bengaluru',
    neighborhood: 'Indiranagar 100ft Rd & HAL',
    category: 'Carpool Pod',
    title: 'Outer Ring Road Morning Tech Carpool Pod',
    description:
      '4-seat shared EV and CNG sedan pods departing 08:30 AM from Indiranagar Metro toward Bellandur & Ecospace.',
    supportersCount: 0,
    joinedByCurrentUser: false,
  },
  {
    id: 'plg_gurugram_dlf',
    creatorId: 'seed_organizer_3',
    creatorName: 'Rohan Malhotra',
    city: 'Gurugram',
    neighborhood: 'DLF Phase IV',
    category: 'RWA Dust Control',
    title: 'Treated-Water Sprinkling & Covered Construction Mesh',
    description:
      'Coordinating STP-treated water misting on internal lanes twice daily and enforcing green tarpaulin covers on active home renovations.',
    supportersCount: 0,
    joinedByCurrentUser: false,
  },
  {
    id: 'plg_lucknow_gomti',
    creatorId: 'seed_organizer_4',
    creatorName: 'Meera Tiwari',
    city: 'Lucknow',
    neighborhood: 'Gomti Nagar Vibhuti Khand',
    category: 'Clean Commute',
    title: 'No-Idling School Gate Drop-Off Zone',
    description:
      'Parents pledge to switch off car engines while waiting outside school gates and pool rides within 2 km.',
    supportersCount: 0,
    joinedByCurrentUser: false,
  },
];
