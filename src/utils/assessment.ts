import type {
  TimeSlotData,
  ChannelParams,
  PersonnelParams,
  AudienceParams,
  RiskAssessment,
  AssessmentReport,
  RiskDimensionScores,
  RiskLevel,
  Recommendation,
  RestrictedArea,
} from "../types";
import { DIMENSION_WEIGHTS } from "../types";

function calculateHydrologyScore(
  slot: TimeSlotData,
  prevSlot?: TimeSlotData,
): { score: number; factors: string[] } {
  let score = 0;
  const factors: string[] = [];

  const levelScore = Math.min(100, Math.max(0, (slot.waterLevel - 3) * 25));
  score += levelScore * 0.5;

  const flowScore = Math.min(100, slot.flowRate * 20);
  score += flowScore * 0.3;

  if (prevSlot) {
    const levelChange = slot.waterLevel - prevSlot.waterLevel;
    if (levelChange > 0.3) {
      score += 20;
      factors.push(`水位快速上涨 ${levelChange.toFixed(2)} 米/小时`);
    } else if (levelChange < -0.2) {
      score += 10;
      factors.push(`水位下降 ${Math.abs(levelChange).toFixed(2)} 米/小时`);
    }
  }

  if (slot.waterLevel > 5) {
    factors.push("水位超警戒值");
  }
  if (slot.flowRate > 3) {
    factors.push("水流湍急");
  }

  return { score: Math.min(100, score), factors };
}

function calculateWeatherScore(slot: TimeSlotData): {
  score: number;
  factors: string[];
} {
  let score = 0;
  const factors: string[] = [];

  if (slot.rainfall > 10) {
    score += 40;
    factors.push("突发强降雨");
  } else if (slot.rainfall > 5) {
    score += 20;
    factors.push("中度降雨");
  } else if (slot.rainfall > 0) {
    score += 10;
  }

  if (slot.windForce >= 6) {
    score += 40;
    factors.push(`风力达 ${slot.windForce} 级`);
  } else if (slot.windForce >= 4) {
    score += 20;
  }

  return { score: Math.min(100, score), factors };
}

function calculateChannelScore(
  slot: TimeSlotData,
  channelParams: ChannelParams,
): { score: number; factors: string[] } {
  let score = 0;
  const factors: string[] = [];

  const effectiveDraft = channelParams.isOldCedar
    ? channelParams.boatDraft + 0.3
    : channelParams.boatDraft;

  const depthMargin =
    channelParams.channelDepth + slot.waterLevel - effectiveDraft;
  if (depthMargin < 0.5) {
    score += 40;
    factors.push(`吃水深安全余量不足（仅 ${depthMargin.toFixed(2)} 米）`);
  } else if (depthMargin < 1) {
    score += 20;
  }

  const widthMargin = channelParams.channelWidth - channelParams.boatWidth * 2;
  if (widthMargin < 5) {
    score += 30;
    factors.push("航道宽度不足");
  }

  if (channelParams.isOldCedar) {
    score += 10;
    factors.push("老杉木龙舟吃水深，需额外注意");
  }

  return { score: Math.min(100, score), factors };
}

function calculatePersonnelScore(personnelParams: PersonnelParams): {
  score: number;
  factors: string[];
} {
  let score = 0;
  const factors: string[] = [];

  const personsPerBoat =
    personnelParams.totalParticipants / personnelParams.boatCount;
  if (personsPerBoat > 25) {
    score += 30;
    factors.push(`单船载员过多（平均 ${personsPerBoat.toFixed(0)} 人）`);
  }

  const officersPerBoat =
    personnelParams.safetyOfficers / personnelParams.boatCount;
  if (officersPerBoat < 0.5) {
    score += 25;
    factors.push("安全员配置不足");
  }

  return { score: Math.min(100, score), factors };
}

function calculateAudienceScore(
  slot: TimeSlotData,
  audienceParams: AudienceParams,
): { score: number; factors: string[] } {
  let score = 0;
  const factors: string[] = [];

  if (slot.audienceDensity > 0.8) {
    score += 35;
    factors.push(`岸边观众过密（${slot.audienceDensity} 人/㎡）`);
  } else if (slot.audienceDensity > 0.5) {
    score += 20;
  }

  if (audienceParams.childAreaCount > 0) {
    score += 10;
    factors.push(
      `设 ${audienceParams.childAreaCount} 处儿童围观区，需加强看护`,
    );
  }

  if (slot.audienceDensity > 0.8 && audienceParams.dockingPoints > 0) {
    score += 15;
    factors.push("靠岸点存在拥挤风险");
  }

  return { score: Math.min(100, score), factors };
}

function calculateRescueScore(personnelParams: PersonnelParams): {
  score: number;
  factors: string[];
} {
  let score = 0;
  const factors: string[] = [];

  const requiredRescueBoats = Math.ceil(personnelParams.channelLength / 500);
  const deficit = requiredRescueBoats - personnelParams.rescueBoats;

  if (deficit > 0) {
    score += deficit * 15;
    factors.push(`救援船不足，需增配 ${deficit} 艘`);
  }

  if (personnelParams.rescueBoats < 2) {
    score += 20;
  }

  return { score: Math.min(100, score), factors };
}

function determineRiskLevel(score: number): RiskLevel {
  if (score <= 25) return "safe";
  if (score <= 50) return "caution";
  if (score <= 75) return "warning";
  return "danger";
}

export function assessTimeSlot(
  slot: TimeSlotData,
  prevSlot: TimeSlotData | undefined,
  channelParams: ChannelParams,
  personnelParams: PersonnelParams,
  audienceParams: AudienceParams,
): RiskAssessment {
  const hydrologyResult = calculateHydrologyScore(slot, prevSlot);
  const weatherResult = calculateWeatherScore(slot);
  const channelResult = calculateChannelScore(slot, channelParams);
  const personnelResult = calculatePersonnelScore(personnelParams);
  const audienceResult = calculateAudienceScore(slot, audienceParams);
  const rescueResult = calculateRescueScore(personnelParams);

  const dimensions: RiskDimensionScores = {
    hydrology: hydrologyResult.score,
    weather: weatherResult.score,
    channel: channelResult.score,
    personnel: personnelResult.score,
    audience: audienceResult.score,
    rescue: rescueResult.score,
  };

  let overallScore = 0;
  (Object.keys(dimensions) as Array<keyof RiskDimensionScores>).forEach(
    (key) => {
      overallScore += dimensions[key] * DIMENSION_WEIGHTS[key];
    },
  );

  const specialFactors = [
    ...hydrologyResult.factors,
    ...weatherResult.factors,
    ...channelResult.factors,
    ...personnelResult.factors,
    ...audienceResult.factors,
    ...rescueResult.factors,
  ];

  return {
    timeSlot: slot.time,
    overallScore: Math.round(overallScore * 10) / 10,
    riskLevel: determineRiskLevel(overallScore),
    dimensions,
    specialFactors,
  };
}

export function detectDataAnomalies(
  slots: TimeSlotData[],
  channelParams: ChannelParams,
  personnelParams: PersonnelParams,
  audienceParams: AudienceParams,
): string[] {
  const anomalies: string[] = [];

  slots.forEach((slot, index) => {
    if (slot.waterLevel < 0 || slot.waterLevel > 10) {
      anomalies.push(
        `时段 ${slot.time}：水位数据异常（${slot.waterLevel} 米）`,
      );
    }
    if (slot.flowRate < 0 || slot.flowRate > 10) {
      anomalies.push(
        `时段 ${slot.time}：流速数据异常（${slot.flowRate} 米/秒）`,
      );
    }
    if (slot.rainfall < 0 || slot.rainfall > 100) {
      anomalies.push(
        `时段 ${slot.time}：降雨数据异常（${slot.rainfall} 毫米）`,
      );
    }
    if (slot.windForce < 0 || slot.windForce > 12) {
      anomalies.push(`时段 ${slot.time}：风力数据异常（${slot.windForce} 级）`);
    }
    if (slot.audienceDensity < 0 || slot.audienceDensity > 5) {
      anomalies.push(
        `时段 ${slot.time}：观众密度数据异常（${slot.audienceDensity} 人/㎡）`,
      );
    }

    if (index > 0) {
      const prev = slots[index - 1];
      const levelDiff = Math.abs(slot.waterLevel - prev.waterLevel);
      if (levelDiff > 1) {
        anomalies.push(
          `时段 ${slot.time}：水位突变 ${levelDiff.toFixed(2)} 米，需人工复核`,
        );
      }
    }
  });

  if (channelParams.channelWidth < channelParams.boatWidth) {
    anomalies.push("航道宽度小于龙舟宽度，数据异常");
  }
  if (personnelParams.boatCount <= 0) {
    anomalies.push("龙舟数量不能为0");
  }
  if (personnelParams.totalParticipants < personnelParams.boatCount) {
    anomalies.push("参赛人数少于龙舟数量，数据异常");
  }

  if (audienceParams.childAreaCount < 0) {
    anomalies.push("儿童围观区数量不能为负数");
  }
  if (audienceParams.dockingPoints < 0) {
    anomalies.push("靠岸点数量不能为负数");
  }
  if (audienceParams.maxDensity <= 0) {
    anomalies.push("最大观众密度必须大于0");
  }
  if (
    audienceParams.childAreaCount > 0 &&
    audienceParams.childAreaLocations.length !== audienceParams.childAreaCount
  ) {
    anomalies.push("儿童围观区位置信息不完整");
  }

  return anomalies;
}

export function generateRecommendations(
  assessments: RiskAssessment[],
  personnelParams: PersonnelParams,
  audienceParams: AudienceParams,
  restrictedAreas: RestrictedArea[] = [],
): Recommendation[] {
  const recommendations: Recommendation[] = [];

  const maxDanger = assessments.find((a) => a.riskLevel === "danger");
  if (maxDanger) {
    recommendations.push({
      priority: "high",
      content: `${maxDanger.timeSlot} 时段风险等级为危险，禁止下水`,
    });
  }

  const warningSlots = assessments.filter((a) => a.riskLevel === "warning");
  if (warningSlots.length > 0) {
    recommendations.push({
      priority: "high",
      content: `${warningSlots.map((a) => a.timeSlot).join("、")} 时段风险较高，建议调整开赛时间`,
    });
  }

  const safeSlots = assessments.filter((a) => a.riskLevel === "safe");
  if (safeSlots.length > 0) {
    recommendations.push({
      priority: "medium",
      content: `建议优先选择 ${safeSlots[0].timeSlot} 作为开赛时间`,
    });
  }

  const requiredOfficers =
    Math.ceil(personnelParams.boatCount * 0.5) + audienceParams.childAreaCount;
  const officerDeficit = Math.max(
    0,
    requiredOfficers - personnelParams.safetyOfficers,
  );
  if (officerDeficit > 0) {
    recommendations.push({
      priority: "high",
      content: `需增派 ${officerDeficit} 名安全员，重点覆盖儿童围观区和靠岸点`,
    });
  }

  const requiredRescueBoats = Math.ceil(personnelParams.channelLength / 500);
  const rescueDeficit = Math.max(
    0,
    requiredRescueBoats - personnelParams.rescueBoats,
  );
  if (rescueDeficit > 0) {
    recommendations.push({
      priority: "high",
      content: `需增配 ${rescueDeficit} 艘救援船，确保每500米航道至少1艘`,
    });
  }

  const highDensitySlots = assessments.filter(
    (_, index) => assessments[index]?.dimensions.audience > 50,
  );
  if (highDensitySlots.length > 0) {
    recommendations.push({
      priority: "medium",
      content: `${highDensitySlots.map((a) => a.timeSlot).join("、")} 时段岸边观众密度高，建议设置临时隔离栏`,
    });
  }

  const highRainSlots = assessments.filter(
    (_, index) => assessments[index]?.dimensions.weather > 50,
  );
  if (highRainSlots.length > 0) {
    recommendations.push({
      priority: "medium",
      content: `${highRainSlots.map((a) => a.timeSlot).join("、")} 时段有降雨，需准备防滑和防雨装备`,
    });
  }

  const hasOldCedarFactor = assessments.some((a) =>
    a.specialFactors.some((f) => f.includes("老杉木")),
  );
  if (hasOldCedarFactor) {
    recommendations.push({
      priority: "low",
      content: "老杉木龙舟吃水深，建议在浅水区设置警示浮标",
    });
  }

  const hasChildAreaFactor = assessments.some((a) =>
    a.specialFactors.some((f) => f.includes("儿童")),
  );
  if (hasChildAreaFactor) {
    recommendations.push({
      priority: "medium",
      content: "儿童围观区需安排专人看护，设置防护隔离带",
    });
  }

  if (restrictedAreas.length > 0) {
    recommendations.push({
      priority: "high",
      content: `预置 ${restrictedAreas.length} 处禁入区（${restrictedAreas.map((a) => a.name).join("、")}），需设置明显警示标识`,
    });
    restrictedAreas.forEach((area) => {
      recommendations.push({
        priority: "medium",
        content: `禁入区「${area.name}」${area.location}：${area.reason}`,
      });
    });
  }

  return recommendations;
}

export function generateReport(
  timeSlots: TimeSlotData[],
  channelParams: ChannelParams,
  personnelParams: PersonnelParams,
  audienceParams: AudienceParams,
  restrictedAreas: RestrictedArea[] = [],
): AssessmentReport {
  const timeSlotAssessments: RiskAssessment[] = timeSlots.map((slot, index) =>
    assessTimeSlot(
      slot,
      index > 0 ? timeSlots[index - 1] : undefined,
      channelParams,
      personnelParams,
      audienceParams,
    ),
  );

  const dataAnomalies = detectDataAnomalies(
    timeSlots,
    channelParams,
    personnelParams,
    audienceParams,
  );

  const sortedAssessments = [...timeSlotAssessments].sort(
    (a, b) => a.overallScore - b.overallScore,
  );
  const suggestedStartTime =
    sortedAssessments.length > 0 && sortedAssessments[0].overallScore <= 50
      ? sortedAssessments[0].timeSlot
      : "无安全时段，建议改期";

  const requiredOfficers =
    Math.ceil(personnelParams.boatCount * 0.5) + audienceParams.childAreaCount;
  const additionalSafetyOfficers = Math.max(
    0,
    requiredOfficers - personnelParams.safetyOfficers,
  );

  const dynamicRestrictedAreas: string[] = [];
  timeSlotAssessments.forEach((assessment) => {
    if (assessment.riskLevel === "danger") {
      dynamicRestrictedAreas.push(`${assessment.timeSlot} 全时段禁航`);
    }
    if (assessment.dimensions.channel > 60) {
      dynamicRestrictedAreas.push("航道狭窄区域禁止并行");
    }
    if (assessment.dimensions.audience > 70) {
      dynamicRestrictedAreas.push("岸边拥挤区域设置临时禁入带");
    }
  });

  const presetRestrictedAreas = restrictedAreas.map(
    (area) => `${area.name}（${area.location}）- ${area.reason}`,
  );

  const uniqueRestrictedAreas = [
    ...new Set([...dynamicRestrictedAreas, ...presetRestrictedAreas]),
  ];

  const recommendations = generateRecommendations(
    timeSlotAssessments,
    personnelParams,
    audienceParams,
    restrictedAreas,
  );

  return {
    timeSlotAssessments,
    suggestedStartTime,
    additionalSafetyOfficers,
    restrictedAreas: uniqueRestrictedAreas,
    dataAnomalies,
    recommendations,
  };
}
