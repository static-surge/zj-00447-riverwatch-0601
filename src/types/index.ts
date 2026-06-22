export interface TimeSlotData {
  id: string;
  time: string;
  waterLevel: number;
  flowRate: number;
  rainfall: number;
  windForce: number;
  audienceDensity: number;
}

export interface ChannelParams {
  channelWidth: number;
  channelDepth: number;
  boatLength: number;
  boatWidth: number;
  boatDraft: number;
  isOldCedar: boolean;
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
  dockingPoints: number;
  maxDensity: number;
}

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
}

export interface AssessmentReport {
  timeSlotAssessments: RiskAssessment[];
  suggestedStartTime: string;
  additionalSafetyOfficers: number;
  restrictedAreas: string[];
  dataAnomalies: string[];
  recommendations: Recommendation[];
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
