export interface TimeSlotData {
  id: string;
  time: string;
  waterLevel: number;
  flowRate: number;
  rainfall: number;
  windForce: number;
  audienceDensity: number;
}

export interface RiverSection {
  id: string;
  name: string;
  startMeter: number;
  endMeter: number;
  widthMultiplier: number;
  depthMultiplier: number;
  flowMultiplier: number;
  notes?: string;
}

export interface ChannelParams {
  channelWidth: number;
  channelDepth: number;
  boatLength: number;
  boatWidth: number;
  boatDraft: number;
  isOldCedar: boolean;
  sections?: RiverSection[];
}

export interface PersonnelParams {
  totalParticipants: number;
  boatCount: number;
  rescueBoats: number;
  channelLength: number;
  safetyOfficers: number;
}

export interface RestrictedArea {
  id: string;
  name: string;
  location: string;
  reason: string;
}

export interface AudienceParams {
  childAreaCount: number;
  childAreaLocations: string[];
  childAreaDensityMultipliers?: number[];
  elderlyPassageCount: number;
  elderlyPassageLocations: string[];
  elderlyPassageWidths?: number[];
  dockingPoints: number;
  maxDensity: number;
}

export type CrowdLevel =
  | "spacious"
  | "comfortable"
  | "moderate"
  | "crowded"
  | "dangerous";

export interface AreaCrowdAssessment {
  areaId: string;
  areaName: string;
  areaType: "child" | "elderly" | "general";
  densityScore: number;
  crowdLevel: CrowdLevel;
  recommendedAction: string;
}

export interface RescueGap {
  required: number;
  available: number;
  deficit: number;
  perSectionGaps: Array<{
    sectionName: string;
    required: number;
    available: number;
    deficit: number;
  }>;
}

export interface TimeWindow {
  sectionId: string;
  sectionName: string;
  startTime: string;
  endTime: string;
  riskLevel: RiskLevel;
  overallScore: number;
  conditions: string[];
}

export type RecommendationCategory =
  | "postpone"
  | "shorten_channel"
  | "add_fence"
  | "cancel"
  | "rescue"
  | "personnel"
  | "other";

export interface RiskDimensionScores {
  hydrology: number;
  weather: number;
  channel: number;
  personnel: number;
  audience: number;
  rescue: number;
}

export type RiskLevel = "safe" | "caution" | "warning" | "danger";

export interface RiskAssessment {
  timeSlot: string;
  overallScore: number;
  riskLevel: RiskLevel;
  dimensions: RiskDimensionScores;
  specialFactors: string[];
}

export interface Recommendation {
  priority: "high" | "medium" | "low";
  content: string;
  category: RecommendationCategory;
}

export interface SectionAssessment {
  section: RiverSection;
  timeSlotAssessments: RiskAssessment[];
  availableTimeWindows: TimeWindow[];
}

export interface AssessmentReport {
  timeSlotAssessments: RiskAssessment[];
  suggestedStartTime: string;
  additionalSafetyOfficers: number;
  restrictedAreas: string[];
  dataAnomalies: string[];
  recommendations: Recommendation[];
  sectionAssessments?: SectionAssessment[];
  areaCrowdAssessments: AreaCrowdAssessment[];
  rescueGap: RescueGap;
  categorizedRecommendations: {
    postpone: Recommendation[];
    shorten_channel: Recommendation[];
    add_fence: Recommendation[];
    cancel: Recommendation[];
    rescue: Recommendation[];
    personnel: Recommendation[];
    other: Recommendation[];
  };
}

export type ScenarioType = "stable" | "rising" | "crowded";

export interface ScenarioData {
  name: string;
  description: string;
  timeSlots: TimeSlotData[];
  channelParams: ChannelParams;
  personnelParams: PersonnelParams;
  audienceParams: AudienceParams;
  restrictedAreas: RestrictedArea[];
}

export const CROWD_LEVEL_CONFIG: Record<
  CrowdLevel,
  { color: string; label: string; min: number; max: number }
> = {
  spacious: { color: "#27AE60", label: "宽松", min: 0, max: 20 },
  comfortable: { color: "#2ECC71", label: "舒适", min: 21, max: 40 },
  moderate: { color: "#F39C12", label: "适中", min: 41, max: 60 },
  crowded: { color: "#E67E22", label: "拥挤", min: 61, max: 80 },
  dangerous: { color: "#E74C3C", label: "危险", min: 81, max: 100 },
};

export const RECOMMENDATION_CATEGORY_LABELS: Record<
  RecommendationCategory,
  { label: string; icon: string }
> = {
  postpone: { label: "延期建议", icon: "⏰" },
  shorten_channel: { label: "缩短航道", icon: "📏" },
  add_fence: { label: "增加围栏", icon: "🚧" },
  cancel: { label: "取消比赛", icon: "❌" },
  rescue: { label: "救援补充", icon: "🚤" },
  personnel: { label: "人员配置", icon: "👥" },
  other: { label: "其他建议", icon: "📋" },
};

export const RISK_LEVEL_CONFIG: Record<
  RiskLevel,
  { color: string; bgColor: string; label: string; min: number; max: number }
> = {
  safe: {
    color: "#27AE60",
    bgColor: "rgba(39, 174, 96, 0.1)",
    label: "安全",
    min: 0,
    max: 25,
  },
  caution: {
    color: "#F39C12",
    bgColor: "rgba(243, 156, 18, 0.1)",
    label: "注意",
    min: 26,
    max: 50,
  },
  warning: {
    color: "#E67E22",
    bgColor: "rgba(230, 126, 34, 0.1)",
    label: "警示",
    min: 51,
    max: 75,
  },
  danger: {
    color: "#E74C3C",
    bgColor: "rgba(231, 76, 60, 0.1)",
    label: "危险",
    min: 76,
    max: 100,
  },
};

export const DIMENSION_WEIGHTS: Record<keyof RiskDimensionScores, number> = {
  hydrology: 0.25,
  weather: 0.2,
  channel: 0.15,
  personnel: 0.15,
  audience: 0.15,
  rescue: 0.1,
};

export const DIMENSION_LABELS: Record<keyof RiskDimensionScores, string> = {
  hydrology: "水文风险",
  weather: "气象风险",
  channel: "航道适配",
  personnel: "人员安全",
  audience: "观众安全",
  rescue: "救援能力",
};
