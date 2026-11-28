export type NAQICategory =
  | 'Good'
  | 'Satisfactory'
  | 'Moderate'
  | 'Poor'
  | 'Very Poor'
  | 'Severe';

export type GRAPStage =
  | 'Baseline'
  | 'GRAP Stage I'
  | 'GRAP Stage II'
  | 'GRAP Stage III'
  | 'GRAP Stage IV';

export interface CityPreset {
  id: string;
  name: string;
  state: string;
  lat: number;
  lon: number;
  regionTag: string;
}

export interface PollutantReadings {
  pm25: number;
  pm10: number;
  no2: number;
  o3: number;
}

export interface PollutantSubIndices {
  pm25: number;
  pm10: number;
  no2: number;
  o3: number;
}

export interface HourlyAirPoint {
  time: string;
  hourLabel: string;
  hour24: number;
  pm25: number;
  pm10: number;
  no2: number;
  o3: number;
  naqi: number;
}

export interface VentilationWindow {
  startLabel: string;
  endLabel: string;
  avgPm25: number;
  peakPm25: number;
  reductionVsPeakPercent: number;
  actionTier: 'Open Cross-Ventilate' | 'Brief Purge Only' | 'Keep Sealed & Filter';
  guidance: string;
}

export interface NAQIAssessment {
  naqi: number;
  category: NAQICategory;
  dominantPollutant: 'PM2.5' | 'PM10' | 'NO₂' | 'O₃';
  subIndices: PollutantSubIndices;
  grapStage: GRAPStage;
  grapTitle: string;
  grapAdvisories: string[];
  healthMessage: string;
}

export interface AirQualityPayload {
  city: CityPreset;
  fetchedAt: string;
  current: PollutantReadings;
  assessment: NAQIAssessment;
  hourly: HourlyAirPoint[];
  ventilationWindow: VentilationWindow;
}

export type AirQualityContext = Pick<
  AirQualityPayload,
  'city' | 'current' | 'assessment' | 'ventilationWindow'
>;

export type CommuteMode =
  | 'Metro / Public Transit'
  | 'Two-Wheeler'
  | 'Private Car'
  | 'Walk / Cycle'
  | 'Work From Home';

export type HomeAirSetup =
  | 'Natural Cross-Ventilation'
  | 'HEPA Air Purifier'
  | 'Exhaust + Window Mesh'
  | 'AC Recirculation Only';

export type CookingFuel =
  | 'PNG Piped Gas'
  | 'LPG Cylinder'
  | 'Electric / Induction'
  | 'Solid Biomass';

export type SensitiveMember =
  | 'Infants & Toddlers'
  | 'Elderly (60+)'
  | 'Asthma / Respiratory'
  | 'Pregnant Member'
  | 'None';

export interface HouseholdProfile {
  city: string;
  householdSize: number;
  sensitiveMembers: SensitiveMember[];
  commuteMode: CommuteMode;
  homeAirSetup: HomeAirSetup;
  cookingFuel: CookingFuel;
}

export type RecommendationCategory =
  | 'Low-Emission Routine'
  | 'Indoor Air Quality Hack'
  | 'Sustainable Swap';

export interface CleanAirRecommendation {
  id: string;
  title: string;
  category: RecommendationCategory;
  pm25ReductionPercent: number;
  weeklyCo2eAvoidedKg: number;
  rationale: string;
  actionStep: string;
}

export interface FamilyRoutineItem {
  id: string;
  ownerId: string;
  title: string;
  category: RecommendationCategory;
  pm25ReductionPercent: number;
  weeklyCo2eAvoidedKg: number;
  rationale: string;
  completedToday: boolean;
  lastCompletedDate: string;
  streak: number;
}

export type PledgeCategory =
  | 'Carpool Pod'
  | 'Zero Leaf Burning'
  | 'RWA Dust Control'
  | 'Clean Commute';

export interface CommunityPledgeItem {
  id: string;
  creatorId: string;
  creatorName: string;
  city: string;
  neighborhood: string;
  category: PledgeCategory;
  title: string;
  description: string;
  supportersCount: number;
  joinedByCurrentUser?: boolean;
}

export interface AdvisorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  blocked?: boolean;
}
