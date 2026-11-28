import type {
  COMMUTE_MODE_OPTIONS,
  COOKING_FUEL_OPTIONS,
  DOMINANT_POLLUTANTS,
  GRAP_STAGES,
  HOME_AIR_SETUP_OPTIONS,
  NAQI_CATEGORIES,
  PLEDGE_CATEGORY_OPTIONS,
  RECOMMENDATION_CATEGORIES,
  SENSITIVE_MEMBER_OPTIONS,
  VENTILATION_ACTION_TIERS,
} from './constants';

export type NAQICategory = (typeof NAQI_CATEGORIES)[number];
export type GRAPStage = (typeof GRAP_STAGES)[number];
export type DominantPollutant = (typeof DOMINANT_POLLUTANTS)[number];
export type VentilationActionTier = (typeof VENTILATION_ACTION_TIERS)[number];
export type CommuteMode = (typeof COMMUTE_MODE_OPTIONS)[number];
export type HomeAirSetup = (typeof HOME_AIR_SETUP_OPTIONS)[number];
export type CookingFuel = (typeof COOKING_FUEL_OPTIONS)[number];
export type SensitiveMember = (typeof SENSITIVE_MEMBER_OPTIONS)[number];
export type RecommendationCategory = (typeof RECOMMENDATION_CATEGORIES)[number];
export type PledgeCategory = (typeof PLEDGE_CATEGORY_OPTIONS)[number];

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

/** CPCB sub-index per pollutant; same shape as the raw readings. */
export type PollutantSubIndices = PollutantReadings;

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
  actionTier: VentilationActionTier;
  guidance: string;
}

export interface NAQIAssessment {
  naqi: number;
  category: NAQICategory;
  dominantPollutant: DominantPollutant;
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

export interface HouseholdProfile {
  city: string;
  householdSize: number;
  sensitiveMembers: SensitiveMember[];
  commuteMode: CommuteMode;
  homeAirSetup: HomeAirSetup;
  cookingFuel: CookingFuel;
}

export interface CleanAirRecommendation {
  id: string;
  title: string;
  category: RecommendationCategory;
  pm25ReductionPercent: number;
  weeklyCo2eAvoidedKg: number;
  rationale: string;
  actionStep: string;
}

/** A Gemini-generated household plan as shown on the Clean-Air Plan page. */
export interface GeneratedPlan {
  summary: string;
  recommendations: CleanAirRecommendation[];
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

/** User-entered fields required to publish a new neighborhood pledge. */
export interface NewPledgeInput {
  city: string;
  neighborhood: string;
  category: PledgeCategory;
  title: string;
  description: string;
}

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
