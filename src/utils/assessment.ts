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
  RiverSection,
  CrowdLevel,
  AreaCrowdAssessment,
  RescueGap,
  TimeWindow,
  SectionAssessment,
  RecommendationCategory,
  DetailedAnomaly,
  DataQualitySummary,
  RiskDimensionKey,
  TimeSlotQuality,
} from "../types";
import { DIMENSION_WEIGHTS, BOAT_THRESHOLD_CONFIGS } from "../types";

function getBoatConfig(params: ChannelParams) {
  return params.isOldCedar
    ? BOAT_THRESHOLD_CONFIGS.old_cedar
    : BOAT_THRESHOLD_CONFIGS.modern;
}

function fieldIsUsable(
  quality: TimeSlotQuality | undefined,
  field: keyof TimeSlotQuality,
): boolean {
  if (!quality) return true;
  const status = quality[field]?.status;
  return status !== "missing" && status !== "invalid";
}

function collectSlotAnomalies(slot: TimeSlotData): {
  details: DetailedAnomaly[];
  hasMissing: boolean;
  hasAnomaly: boolean;
} {
  const details: DetailedAnomaly[] = [];
  let hasMissing = false;
  let hasAnomaly = false;
  const q = slot._quality;
  const slotTime = slot.time || `时段 ${slot.id}`;

  const fields: Array<{
    key: keyof TimeSlotQuality;
    label: string;
    value: number;
  }> = [
    { key: "waterLevel", label: "水位", value: slot.waterLevel },
    { key: "flowRate", label: "流速", value: slot.flowRate },
    { key: "rainfall", label: "降雨", value: slot.rainfall },
    { key: "windForce", label: "风力", value: slot.windForce },
    { key: "audienceDensity", label: "观众密度", value: slot.audienceDensity },
  ];

  fields.forEach(({ key, label, value }) => {
    if (!q) return;
    const fq = q[key];
    if (!fq) return;
    if (fq.status === "missing") {
      hasMissing = true;
      details.push({
        field: key,
        slotTime,
        status: "missing",
        message:
          fq.message || `${slotTime}：${label}数据缺失，评估结果可能不可靠`,
        rawValue: value ?? null,
      });
    } else if (fq.status === "invalid") {
      hasAnomaly = true;
      details.push({
        field: key,
        slotTime,
        status: "invalid",
        message: fq.message || `${slotTime}：${label}数据非法，已按保守值估算`,
        rawValue: value ?? null,
      });
    } else if (fq.status === "anomaly") {
      hasAnomaly = true;
      details.push({
        field: key,
        slotTime,
        status: "anomaly",
        message: fq.message || `${slotTime}：${label}数据异常，建议人工复核`,
        rawValue: value ?? null,
      });
    }
  });

  return { details, hasMissing, hasAnomaly };
}

function calculateHydrologyScore(
  slot: TimeSlotData,
  prevSlot?: TimeSlotData,
  flowMultiplier: number = 1.0,
): { score: number; factors: string[]; conservativeApplied: boolean } {
  let score = 0;
  const factors: string[] = [];
  let conservativeApplied = false;
  const q = slot._quality;

  const waterLevelUsable = fieldIsUsable(q, "waterLevel");
  const flowRateUsable = fieldIsUsable(q, "flowRate");

  if (!waterLevelUsable) {
    score += 50;
    factors.push("[数据异常] 水位数据缺失/非法，按保守高风险（警戒水位）估算");
    conservativeApplied = true;
  } else {
    const levelScore = Math.min(100, Math.max(0, (slot.waterLevel - 3) * 25));
    score += levelScore * 0.5;

    if (slot.waterLevel > 5) {
      factors.push("水位超警戒值");
    }
  }

  if (!flowRateUsable) {
    score += 30;
    factors.push("[数据异常] 流速数据缺失/非法，按保守高风险（3 m/s）估算");
    conservativeApplied = true;
  } else {
    const adjustedFlowRate = slot.flowRate * flowMultiplier;
    const flowScore = Math.min(100, adjustedFlowRate * 20);
    score += flowScore * 0.3;

    if (adjustedFlowRate > 3) {
      factors.push(`水流湍急（${adjustedFlowRate.toFixed(2)} m/s）`);
    }
  }

  if (
    waterLevelUsable &&
    prevSlot &&
    fieldIsUsable(prevSlot._quality, "waterLevel")
  ) {
    const levelChange = slot.waterLevel - prevSlot.waterLevel;
    if (levelChange > 0.3) {
      score += 20;
      factors.push(`水位快速上涨 ${levelChange.toFixed(2)} 米/小时`);
    } else if (levelChange < -0.2) {
      score += 10;
      factors.push(`水位下降 ${Math.abs(levelChange).toFixed(2)} 米/小时`);
    }
  }

  return { score: Math.min(100, score), factors, conservativeApplied };
}

function calculateWeatherScore(slot: TimeSlotData): {
  score: number;
  factors: string[];
  conservativeApplied: boolean;
} {
  let score = 0;
  const factors: string[] = [];
  let conservativeApplied = false;
  const q = slot._quality;

  const rainfallUsable = fieldIsUsable(q, "rainfall");
  const windForceUsable = fieldIsUsable(q, "windForce");

  if (!rainfallUsable) {
    score += 20;
    factors.push("[数据异常] 降雨数据缺失/非法，按中雨保守估算");
    conservativeApplied = true;
  } else {
    if (slot.rainfall > 10) {
      score += 40;
      factors.push("突发强降雨");
    } else if (slot.rainfall > 5) {
      score += 20;
      factors.push("中度降雨");
    } else if (slot.rainfall > 0) {
      score += 10;
    }
  }

  if (!windForceUsable) {
    score += 20;
    factors.push("[数据异常] 风力数据缺失/非法，按5级风保守估算");
    conservativeApplied = true;
  } else {
    if (slot.windForce >= 6) {
      score += 40;
      factors.push(`风力达 ${slot.windForce} 级`);
    } else if (slot.windForce >= 4) {
      score += 20;
    }
  }

  return { score: Math.min(100, score), factors, conservativeApplied };
}

function calculateChannelScore(
  slot: TimeSlotData,
  channelParams: ChannelParams,
  section?: RiverSection,
): { score: number; factors: string[] } {
  let score = 0;
  const factors: string[] = [];
  const boatConfig = getBoatConfig(channelParams);

  const effectiveDraft = channelParams.boatDraft + boatConfig.draftDelta;

  const widthMult = section?.widthMultiplier ?? 1.0;
  const depthMult = section?.depthMultiplier ?? 1.0;
  const effectiveWidth = channelParams.channelWidth * widthMult;
  const effectiveDepth = channelParams.channelDepth * depthMult;

  const waterLevelUsable = fieldIsUsable(slot._quality, "waterLevel");

  let usedWaterLevel = slot.waterLevel;
  if (!waterLevelUsable) {
    usedWaterLevel = 5;
    factors.push("[数据异常] 水位缺失/非法，航道适配按警戒水位保守评估");
  }

  const depthMargin = effectiveDepth + usedWaterLevel - effectiveDraft;
  if (depthMargin < boatConfig.minDepthMargin) {
    score += 50;
    factors.push(
      `【${boatConfig.label}】吃水深安全余量严重不足（仅 ${depthMargin.toFixed(2)} 米，需≥${boatConfig.minDepthMargin}米）`,
    );
  } else if (depthMargin < boatConfig.warnDepthMargin) {
    score += 25;
    factors.push(
      `【${boatConfig.label}】吃水深安全余量偏紧（${depthMargin.toFixed(2)} 米，建议≥${boatConfig.warnDepthMargin}米）`,
    );
  }

  const widthMargin = effectiveWidth - channelParams.boatWidth * 2;
  const minWidth = boatConfig.minWidthPerBoat * 2;
  const warnWidth = boatConfig.warnWidthPerBoat * 2;
  if (widthMargin < minWidth) {
    score += 35;
    factors.push(
      `航道宽度严重不足（净宽 ${widthMargin.toFixed(1)} 米，按${boatConfig.label}要求需≥${minWidth.toFixed(1)}米）`,
    );
  } else if (widthMargin < warnWidth) {
    score += 15;
  }

  if (channelParams.isOldCedar) {
    score += boatConfig.additionalSafetyScore;
    factors.push(`使用${boatConfig.label}，吃水较深需额外关注`);
  }

  if (section?.notes) {
    factors.push(`[${section.name}] ${section.notes}`);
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

function determineCrowdLevel(score: number): CrowdLevel {
  if (score <= 20) return "spacious";
  if (score <= 40) return "comfortable";
  if (score <= 60) return "moderate";
  if (score <= 80) return "crowded";
  return "dangerous";
}

function getCrowdAction(
  areaType: "child" | "elderly" | "general",
  level: CrowdLevel,
): string {
  if (areaType === "child") {
    switch (level) {
      case "spacious":
      case "comfortable":
        return "可正常开放，安排1名安全员巡查";
      case "moderate":
        return "需增派1名专人看护，设置警示标识";
      case "crowded":
        return "建议限流，安排2名以上看护人员，设置临时隔离栏";
      case "dangerous":
        return "立即暂停开放，疏散儿童人群，启动应急预案";
    }
  }
  if (areaType === "elderly") {
    switch (level) {
      case "spacious":
      case "comfortable":
        return "通道畅通，安排志愿者协助";
      case "moderate":
        return "需专人疏导，增设休息座椅";
      case "crowded":
        return "建议单向通行，安排2名以上疏导人员，扩宽临时通道";
      case "dangerous":
        return "立即关闭通道，启动疏散预案，设置紧急分流带";
    }
  }
  switch (level) {
    case "spacious":
    case "comfortable":
      return "观众秩序良好，正常管理即可";
    case "moderate":
      return "需加强巡逻，设置临时引导标识";
    case "crowded":
      return "建议限流疏导，增设隔离栏";
    case "dangerous":
      return "立即启动人群管控，疏散密集区域";
  }
}

function calculateAudienceScore(
  slot: TimeSlotData,
  audienceParams: AudienceParams,
): { score: number; factors: string[]; conservativeApplied: boolean } {
  let score = 0;
  const factors: string[] = [];
  let conservativeApplied = false;

  const densityUsable = fieldIsUsable(slot._quality, "audienceDensity");

  let usedDensity = slot.audienceDensity;
  if (!densityUsable) {
    usedDensity = 0.9;
    score += 35;
    factors.push("[数据异常] 观众密度缺失/非法，按高密度保守估算");
    conservativeApplied = true;
  } else {
    if (slot.audienceDensity > 0.8) {
      score += 35;
      factors.push(`岸边观众过密（${slot.audienceDensity} 人/㎡）`);
    } else if (slot.audienceDensity > 0.5) {
      score += 20;
    }
  }

  if (audienceParams.childAreaCount > 0) {
    score += 10;
    factors.push(
      `设 ${audienceParams.childAreaCount} 处儿童围观区，需加强看护`,
    );
  }

  if (audienceParams.elderlyPassageCount > 0) {
    score += 8;
    factors.push(
      `设 ${audienceParams.elderlyPassageCount} 条老人绿色通道，需保障畅通`,
    );
  }

  if (usedDensity > 0.8 && audienceParams.dockingPoints > 0) {
    score += 15;
    factors.push("靠岸点存在拥挤风险");
  }

  return { score: Math.min(100, score), factors, conservativeApplied };
}

function calculateAreaCrowdAssessments(
  timeSlots: TimeSlotData[],
  audienceParams: AudienceParams,
): AreaCrowdAssessment[] {
  const assessments: AreaCrowdAssessment[] = [];

  const densities = timeSlots
    .filter((s) => fieldIsUsable(s._quality, "audienceDensity"))
    .map((s) => s.audienceDensity);
  const maxDensity = densities.length > 0 ? Math.max(...densities) : 0.9;
  const refMax = 0.85;

  for (let i = 0; i < audienceParams.childAreaCount; i++) {
    const multiplier = audienceParams.childAreaDensityMultipliers?.[i] ?? 1.3;
    const areaDensity = maxDensity * multiplier;
    const normalized = Math.min(1.0, areaDensity / refMax);
    const densityScore = Math.round(normalized * 100);
    const crowdLevel = determineCrowdLevel(densityScore);

    assessments.push({
      areaId: `child-${i + 1}`,
      areaName: audienceParams.childAreaLocations[i] || `儿童围观区 ${i + 1}`,
      areaType: "child",
      densityScore,
      crowdLevel,
      recommendedAction: getCrowdAction("child", crowdLevel),
    });
  }

  for (let i = 0; i < audienceParams.elderlyPassageCount; i++) {
    const passageWidth = audienceParams.elderlyPassageWidths?.[i] ?? 2.0;
    const widthFactor = Math.max(0.8, 3.0 / passageWidth);
    const areaDensity = maxDensity * 0.85 * widthFactor;
    const normalized = Math.min(1.0, areaDensity / refMax);
    const densityScore = Math.round(normalized * 100);
    const crowdLevel = determineCrowdLevel(densityScore);

    assessments.push({
      areaId: `elderly-${i + 1}`,
      areaName:
        audienceParams.elderlyPassageLocations[i] || `老人通道 ${i + 1}`,
      areaType: "elderly",
      densityScore,
      crowdLevel,
      recommendedAction: getCrowdAction("elderly", crowdLevel),
    });
  }

  return assessments;
}

function calculateRescueScore(
  personnelParams: PersonnelParams,
  sections?: RiverSection[],
): { score: number; factors: string[]; rescueGap: RescueGap } {
  let score = 0;
  const factors: string[] = [];

  const requiredRescueBoats = Math.ceil(personnelParams.channelLength / 500);
  const deficit = requiredRescueBoats - personnelParams.rescueBoats;

  const perSectionGaps: RescueGap["perSectionGaps"] = [];
  if (sections && sections.length > 0) {
    const totalLength = sections.reduce(
      (sum, s) => sum + (s.endMeter - s.startMeter),
      0,
    );
    let allocatedBoats = personnelParams.rescueBoats;

    sections.forEach((section) => {
      const sectionLength = section.endMeter - section.startMeter;
      const sectionRequired = Math.max(
        1,
        Math.ceil((sectionLength / totalLength) * requiredRescueBoats),
      );
      const fairShare = Math.round(
        (sectionLength / personnelParams.channelLength) *
          personnelParams.rescueBoats,
      );
      const sectionAvailable = Math.min(fairShare, allocatedBoats);
      allocatedBoats = Math.max(0, allocatedBoats - sectionAvailable);
      const sectionDeficit = Math.max(0, sectionRequired - sectionAvailable);

      perSectionGaps.push({
        sectionName: section.name,
        required: sectionRequired,
        available: sectionAvailable,
        deficit: sectionDeficit,
      });

      if (sectionDeficit > 0) {
        factors.push(
          `${section.name}救援船缺口 ${sectionDeficit} 艘（需${sectionRequired}，配置${sectionAvailable}）`,
        );
      }
    });
  }

  if (deficit > 0) {
    score += deficit * 15;
    factors.push(`救援船总量不足，需增配 ${deficit} 艘`);
  }

  if (personnelParams.rescueBoats < 2) {
    score += 20;
  }

  const rescueGap: RescueGap = {
    required: requiredRescueBoats,
    available: personnelParams.rescueBoats,
    deficit: Math.max(0, deficit),
    perSectionGaps,
  };

  return { score: Math.min(100, score), factors, rescueGap };
}

function determineRiskLevel(score: number): RiskLevel {
  if (score <= 25) return "safe";
  if (score <= 50) return "caution";
  if (score <= 75) return "warning";
  return "danger";
}

function dimensionScoreToLevel(score: number): RiskLevel {
  return determineRiskLevel(score);
}

export function assessTimeSlot(
  slot: TimeSlotData,
  prevSlot: TimeSlotData | undefined,
  channelParams: ChannelParams,
  personnelParams: PersonnelParams,
  audienceParams: AudienceParams,
  section?: RiverSection,
): RiskAssessment {
  const hydrologyResult = calculateHydrologyScore(
    slot,
    prevSlot,
    section?.flowMultiplier ?? 1.0,
  );
  const weatherResult = calculateWeatherScore(slot);
  const channelResult = calculateChannelScore(slot, channelParams, section);
  const personnelResult = calculatePersonnelScore(personnelParams);
  const audienceResult = calculateAudienceScore(slot, audienceParams);
  const rescueResult = calculateRescueScore(
    personnelParams,
    channelParams.sections,
  );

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

  const anomalyInfo = collectSlotAnomalies(slot);

  let scoreAdjustment = 0;
  if (anomalyInfo.hasMissing) scoreAdjustment += 10;
  if (anomalyInfo.hasAnomaly) scoreAdjustment += 8;
  if (
    hydrologyResult.conservativeApplied ||
    weatherResult.conservativeApplied ||
    audienceResult.conservativeApplied
  ) {
    scoreAdjustment += 5;
  }
  scoreAdjustment = Math.min(scoreAdjustment, 20);

  if (scoreAdjustment > 0) {
    overallScore = Math.min(100, overallScore + scoreAdjustment);
  }

  const specialFactors: string[] = [];
  if (scoreAdjustment > 0) {
    specialFactors.push(
      `⚠️ 本时段存在数据异常（${anomalyInfo.details.length}项），整体风险分上调 ${scoreAdjustment} 分，请人工复核`,
    );
  }
  specialFactors.push(...hydrologyResult.factors);
  specialFactors.push(...weatherResult.factors);
  specialFactors.push(...channelResult.factors);
  specialFactors.push(...personnelResult.factors);
  specialFactors.push(...audienceResult.factors);
  specialFactors.push(...rescueResult.factors);

  return {
    timeSlot: slot.time,
    overallScore: Math.round(overallScore * 10) / 10,
    riskLevel: determineRiskLevel(overallScore),
    dimensions,
    specialFactors,
    dataQuality: {
      hasAnomaly: anomalyInfo.hasAnomaly,
      hasMissing: anomalyInfo.hasMissing,
      scoreAdjustment,
      details: anomalyInfo.details,
    },
  };
}

export function detectDataAnomalies(
  slots: TimeSlotData[],
  channelParams: ChannelParams,
  personnelParams: PersonnelParams,
  audienceParams: AudienceParams,
): string[] {
  const anomalies: string[] = [];

  slots.forEach((slot) => {
    const info = collectSlotAnomalies(slot);
    info.details.forEach((d) => anomalies.push(d.message));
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
  if (audienceParams.elderlyPassageCount < 0) {
    anomalies.push("老人通道数量不能为负数");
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
  if (
    audienceParams.elderlyPassageCount > 0 &&
    audienceParams.elderlyPassageLocations.length !==
      audienceParams.elderlyPassageCount
  ) {
    anomalies.push("老人通道位置信息不完整");
  }

  return anomalies;
}

function buildDataQualitySummary(
  assessments: RiskAssessment[],
  globalAnomalies: DetailedAnomaly[],
): DataQualitySummary {
  const details: DetailedAnomaly[] = [...globalAnomalies];
  const affectedSlotsSet = new Set<string>();

  let normalCount = 0;
  let missingCount = 0;
  let invalidCount = 0;
  let anomalyCount = 0;

  assessments.forEach((a) => {
    if (a.dataQuality.details.length > 0) {
      affectedSlotsSet.add(a.timeSlot);
    }
    a.dataQuality.details.forEach((d) => {
      details.push(d);
      switch (d.status) {
        case "missing":
          missingCount++;
          break;
        case "invalid":
          invalidCount++;
          break;
        case "anomaly":
          anomalyCount++;
          break;
      }
    });
  });

  const totalFields = assessments.length * 5;
  normalCount = Math.max(
    0,
    totalFields - missingCount - invalidCount - anomalyCount,
  );

  globalAnomalies.forEach((d) => {
    switch (d.status) {
      case "missing":
        missingCount++;
        break;
      case "invalid":
        invalidCount++;
        break;
      case "anomaly":
        anomalyCount++;
        break;
    }
  });

  let overallRating: DataQualitySummary["overallRating"] = "excellent";
  if (missingCount > 0 || invalidCount >= 3) overallRating = "critical";
  else if (invalidCount > 0 || anomalyCount >= 5) overallRating = "poor";
  else if (anomalyCount > 0) overallRating = "good";

  return {
    totalFields,
    normalCount,
    missingCount,
    invalidCount,
    anomalyCount,
    affectedSlots: Array.from(affectedSlotsSet),
    details,
    overallRating,
  };
}

function makeRecommendation(
  priority: "high" | "medium" | "low",
  category: RecommendationCategory,
  content: string,
  relatedDimension?: RiskDimensionKey,
  relatedRiskLevel?: RiskLevel,
): Recommendation {
  return { priority, category, content, relatedDimension, relatedRiskLevel };
}

export function generateRecommendations(
  assessments: RiskAssessment[],
  personnelParams: PersonnelParams,
  audienceParams: AudienceParams,
  restrictedAreas: RestrictedArea[] = [],
  channelParams?: ChannelParams,
  areaCrowdAssessments?: AreaCrowdAssessment[],
  rescueGap?: RescueGap,
  sectionAssessments?: SectionAssessment[],
  dataQualitySummary?: DataQualitySummary,
): Recommendation[] {
  const recommendations: Recommendation[] = [];

  if (dataQualitySummary) {
    if (dataQualitySummary.overallRating === "critical") {
      recommendations.push(
        makeRecommendation(
          "high",
          "other",
          `🔴 数据质量极差：存在 ${dataQualitySummary.missingCount} 项缺失、${dataQualitySummary.invalidCount} 项非法数据，涉及时段 ${dataQualitySummary.affectedSlots.join("、") || "无"}，所有评估结果仅供参考，请优先补全/修正数据后重新评估`,
          "data_quality",
          "danger",
        ),
      );
    } else if (dataQualitySummary.overallRating === "poor") {
      recommendations.push(
        makeRecommendation(
          "high",
          "other",
          `🟠 数据质量较差：存在 ${dataQualitySummary.invalidCount} 项非法、${dataQualitySummary.anomalyCount} 项异常，涉及时段 ${dataQualitySummary.affectedSlots.join("、")}，已按保守值估算，建议人工复核`,
          "data_quality",
          "warning",
        ),
      );
    } else if (dataQualitySummary.overallRating === "good") {
      recommendations.push(
        makeRecommendation(
          "medium",
          "other",
          `🟡 数据质量一般：存在 ${dataQualitySummary.anomalyCount} 项异常数据，建议对异常项进行人工确认`,
          "data_quality",
          "caution",
        ),
      );
    }
  }

  const dangerSlots = assessments.filter((a) => a.riskLevel === "danger");
  if (dangerSlots.length > 0) {
    const dangerRatio = dangerSlots.length / assessments.length;
    const hydroDanger = dangerSlots.some((a) => a.dimensions.hydrology >= 75);
    const weatherDanger = dangerSlots.some((a) => a.dimensions.weather >= 75);

    if (dangerRatio >= 0.5) {
      recommendations.push(
        makeRecommendation(
          "high",
          "cancel",
          `${dangerSlots.length} 个时段风险等级为危险（占比 ${(dangerRatio * 100).toFixed(0)}%）${hydroDanger ? "，主要由水文条件驱动" : ""}${weatherDanger ? "，叠加恶劣气象" : ""}，强烈建议取消当日比赛`,
          hydroDanger ? "hydrology" : weatherDanger ? "weather" : undefined,
          "danger",
        ),
      );
    } else {
      recommendations.push(
        makeRecommendation(
          "high",
          "cancel",
          `${dangerSlots.map((a) => a.timeSlot).join("、")} 时段风险等级为危险${hydroDanger ? "（水文/气象风险极高）" : ""}，禁止下水`,
          hydroDanger ? "hydrology" : undefined,
          "danger",
        ),
      );
    }
  }

  const warningSlots = assessments.filter((a) => a.riskLevel === "warning");
  if (warningSlots.length > 0) {
    const hydroWarn = warningSlots.filter(
      (a) =>
        dimensionScoreToLevel(a.dimensions.hydrology) === "warning" ||
        dimensionScoreToLevel(a.dimensions.hydrology) === "danger",
    );
    const weatherWarn = warningSlots.filter(
      (a) =>
        dimensionScoreToLevel(a.dimensions.weather) === "warning" ||
        dimensionScoreToLevel(a.dimensions.weather) === "danger",
    );

    let reason = "";
    if (hydroWarn.length > 0) reason += "，水文条件趋紧";
    if (weatherWarn.length > 0) reason += "，气象条件不利";

    recommendations.push(
      makeRecommendation(
        "high",
        "postpone",
        `${warningSlots.map((a) => a.timeSlot).join("、")} 时段风险较高${reason}，建议延期或调整开赛时间`,
        hydroWarn.length > 0
          ? "hydrology"
          : weatherWarn.length > 0
            ? "weather"
            : undefined,
        "warning",
      ),
    );
  }

  const safeSlots = assessments.filter((a) => a.riskLevel === "safe");
  if (safeSlots.length > 0) {
    const safeTimeRange =
      safeSlots.length >= 2
        ? `${safeSlots[0].timeSlot.split("-")[0]}-${safeSlots[safeSlots.length - 1].timeSlot.split("-")[1]}`
        : safeSlots[0].timeSlot;
    recommendations.push(
      makeRecommendation(
        "medium",
        "postpone",
        `建议优先选择 ${safeTimeRange} 作为开赛时间窗口（各维度风险可控）`,
        undefined,
        "safe",
      ),
    );
  }

  if (sectionAssessments && sectionAssessments.length > 0) {
    const sectionsWithNoSafeWindow = sectionAssessments.filter(
      (s) => s.availableTimeWindows.length === 0,
    );
    if (sectionsWithNoSafeWindow.length > 0) {
      const unsafeSectionNames = sectionsWithNoSafeWindow
        .map((s) => s.section.name)
        .join("、");
      recommendations.push(
        makeRecommendation(
          "high",
          "shorten_channel",
          `${unsafeSectionNames} 无安全时段（航道条件不匹配），建议缩短航道或取消该河段比赛`,
          "channel",
          "warning",
        ),
      );
    }

    const allSections = sectionAssessments.map((s) => s.section);
    const narrowSections = allSections.filter((s) => s.widthMultiplier < 0.95);
    if (narrowSections.length > 0) {
      recommendations.push(
        makeRecommendation(
          "medium",
          "shorten_channel",
          `${narrowSections.map((s) => s.name).join("、")} 航道偏窄，建议减少并行龙舟数或缩短至安全航段`,
          "channel",
          "caution",
        ),
      );
    }
  }

  const highChannelScore = assessments.some(
    (a) =>
      dimensionScoreToLevel(a.dimensions.channel) === "warning" ||
      dimensionScoreToLevel(a.dimensions.channel) === "danger",
  );
  if (highChannelScore && channelParams?.sections) {
    const shallowSections = channelParams.sections.filter(
      (s) => s.depthMultiplier < 0.95,
    );
    if (shallowSections.length > 0) {
      recommendations.push(
        makeRecommendation(
          "medium",
          "shorten_channel",
          `${shallowSections.map((s) => s.name).join("、")} 水深不足，建议缩短航道避开浅滩`,
          "channel",
          "warning",
        ),
      );
    }
  }

  if (rescueGap && rescueGap.deficit > 0) {
    const sectionGapsText = rescueGap.perSectionGaps
      .filter((g) => g.deficit > 0)
      .map((g) => `${g.sectionName}缺${g.deficit}艘`)
      .join("，");
    recommendations.push(
      makeRecommendation(
        "high",
        "rescue",
        `救援船缺口 ${rescueGap.deficit} 艘（需${rescueGap.required}艘，现有${rescueGap.available}艘）${sectionGapsText ? `：${sectionGapsText}` : ""}`,
        "rescue",
        rescueGap.deficit >= 3 ? "danger" : "warning",
      ),
    );
  }

  const requiredOfficers =
    Math.ceil(personnelParams.boatCount * 0.5) +
    audienceParams.childAreaCount +
    audienceParams.elderlyPassageCount;
  const officerDeficit = Math.max(
    0,
    requiredOfficers - personnelParams.safetyOfficers,
  );
  if (officerDeficit > 0) {
    recommendations.push(
      makeRecommendation(
        "high",
        "personnel",
        `需增派 ${officerDeficit} 名安全员，重点覆盖儿童围观区（${audienceParams.childAreaCount}处）和老人通道（${audienceParams.elderlyPassageCount}条）`,
        "personnel",
        officerDeficit >= 5 ? "danger" : "warning",
      ),
    );
  }

  if (areaCrowdAssessments && areaCrowdAssessments.length > 0) {
    const crowdedChildAreas = areaCrowdAssessments.filter(
      (a) =>
        a.areaType === "child" &&
        (a.crowdLevel === "crowded" || a.crowdLevel === "dangerous"),
    );
    const crowdedElderlyPassages = areaCrowdAssessments.filter(
      (a) =>
        a.areaType === "elderly" &&
        (a.crowdLevel === "crowded" || a.crowdLevel === "dangerous"),
    );

    if (crowdedChildAreas.length > 0) {
      recommendations.push(
        makeRecommendation(
          "high",
          "add_fence",
          `${crowdedChildAreas.map((a) => a.areaName).join("、")} 儿童区拥挤等级较高，需增设防护围栏、限流措施和专人看护`,
          "audience",
          "danger",
        ),
      );
    }

    if (crowdedElderlyPassages.length > 0) {
      recommendations.push(
        makeRecommendation(
          "high",
          "add_fence",
          `${crowdedElderlyPassages.map((a) => a.areaName).join("、")} 老人通道拥挤，需增设引导围栏、安排专人疏导并设置单向通行`,
          "audience",
          "warning",
        ),
      );
    }
  }

  const highDensitySlots = assessments.filter(
    (a) =>
      dimensionScoreToLevel(a.dimensions.audience) === "warning" ||
      dimensionScoreToLevel(a.dimensions.audience) === "danger",
  );
  if (highDensitySlots.length > 0) {
    recommendations.push(
      makeRecommendation(
        "medium",
        "add_fence",
        `${highDensitySlots.map((a) => a.timeSlot).join("、")} 时段岸边观众密度高，建议设置临时隔离栏和分流通道`,
        "audience",
        "warning",
      ),
    );
  }

  const highRainSlots = assessments.filter(
    (a) =>
      dimensionScoreToLevel(a.dimensions.weather) === "warning" ||
      dimensionScoreToLevel(a.dimensions.weather) === "danger",
  );
  if (highRainSlots.length > 0) {
    const hasStrongWind = highRainSlots.some((a) => a.dimensions.weather >= 60);
    recommendations.push(
      makeRecommendation(
        "medium",
        "other",
        `${highRainSlots.map((a) => a.timeSlot).join("、")} 时段有降雨${hasStrongWind ? "和强风" : ""}，需准备防滑、防雨装备${hasStrongWind ? "和防风措施" : ""}`,
        "weather",
        "caution",
      ),
    );
  }

  if (channelParams?.isOldCedar) {
    recommendations.push(
      makeRecommendation(
        "low",
        "other",
        `使用${BOAT_THRESHOLD_CONFIGS.old_cedar.label}，吃水增加 ${BOAT_THRESHOLD_CONFIGS.old_cedar.draftDelta} 米，建议在浅水区设置警示浮标`,
        "channel",
        "caution",
      ),
    );
  }

  if (restrictedAreas.length > 0) {
    recommendations.push(
      makeRecommendation(
        "high",
        "add_fence",
        `预置 ${restrictedAreas.length} 处禁入区（${restrictedAreas.map((a) => a.name).join("、")}），需设置围栏和明显警示标识`,
        "audience",
        "warning",
      ),
    );
    restrictedAreas.forEach((area) => {
      recommendations.push(
        makeRecommendation(
          "medium",
          "other",
          `禁入区「${area.name}」${area.location}：${area.reason}`,
          "audience",
          "caution",
        ),
      );
    });
  }

  return recommendations;
}

function categorizeRecommendations(
  recommendations: Recommendation[],
): AssessmentReport["categorizedRecommendations"] {
  const result: AssessmentReport["categorizedRecommendations"] = {
    postpone: [],
    shorten_channel: [],
    add_fence: [],
    cancel: [],
    rescue: [],
    personnel: [],
    other: [],
  };

  recommendations.forEach((rec) => {
    if (result[rec.category]) {
      result[rec.category].push(rec);
    } else {
      result.other.push(rec);
    }
  });

  return result;
}

function assessSection(
  section: RiverSection,
  timeSlots: TimeSlotData[],
  channelParams: ChannelParams,
  personnelParams: PersonnelParams,
  audienceParams: AudienceParams,
): SectionAssessment {
  const sectionChannelParams: ChannelParams = {
    ...channelParams,
    channelWidth: channelParams.channelWidth * section.widthMultiplier,
    channelDepth: channelParams.channelDepth * section.depthMultiplier,
  };

  const timeSlotAssessments: RiskAssessment[] = timeSlots.map((slot, index) =>
    assessTimeSlot(
      {
        ...slot,
        flowRate: slot.flowRate * section.flowMultiplier,
      },
      index > 0 ? timeSlots[index - 1] : undefined,
      sectionChannelParams,
      personnelParams,
      audienceParams,
      section,
    ),
  );

  const availableTimeWindows: TimeWindow[] = [];
  for (let i = 0; i < timeSlotAssessments.length; i++) {
    const assessment = timeSlotAssessments[i];
    if (assessment.riskLevel === "safe" || assessment.riskLevel === "caution") {
      const [start, end] = assessment.timeSlot.split("-");
      availableTimeWindows.push({
        sectionId: section.id,
        sectionName: section.name,
        startTime: start,
        endTime: end,
        riskLevel: assessment.riskLevel,
        overallScore: assessment.overallScore,
        conditions: assessment.specialFactors.slice(0, 3),
      });
    }
  }

  return {
    section,
    timeSlotAssessments,
    availableTimeWindows,
  };
}

export function generateReport(
  timeSlots: TimeSlotData[],
  channelParams: ChannelParams,
  personnelParams: PersonnelParams,
  audienceParams: AudienceParams,
  restrictedAreas: RestrictedArea[] = [],
  globalAnomalies: DetailedAnomaly[] = [],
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

  const dataQualitySummary = buildDataQualitySummary(
    timeSlotAssessments,
    globalAnomalies,
  );

  const sortedAssessments = [...timeSlotAssessments].sort(
    (a, b) => a.overallScore - b.overallScore,
  );
  const suggestedStartTime =
    sortedAssessments.length > 0 && sortedAssessments[0].overallScore <= 50
      ? sortedAssessments[0].timeSlot
      : "无安全时段，建议改期";

  const requiredOfficers =
    Math.ceil(personnelParams.boatCount * 0.5) +
    audienceParams.childAreaCount +
    (audienceParams.elderlyPassageCount || 0);
  const additionalSafetyOfficers = Math.max(
    0,
    requiredOfficers - personnelParams.safetyOfficers,
  );

  const dynamicRestrictedAreas: string[] = [];
  timeSlotAssessments.forEach((assessment) => {
    if (assessment.riskLevel === "danger") {
      dynamicRestrictedAreas.push(
        `${assessment.timeSlot} 全时段禁航${assessment.dataQuality.hasAnomaly ? "（含数据异常）" : ""}`,
      );
    }
    if (
      dimensionScoreToLevel(assessment.dimensions.channel) === "warning" ||
      dimensionScoreToLevel(assessment.dimensions.channel) === "danger"
    ) {
      dynamicRestrictedAreas.push("航道狭窄区域禁止并行");
    }
    if (dimensionScoreToLevel(assessment.dimensions.audience) === "danger") {
      dynamicRestrictedAreas.push("岸边拥挤区域设置临时禁入带");
    }
  });

  const presetRestrictedAreas = restrictedAreas.map(
    (area) => `${area.name}（${area.location}）- ${area.reason}`,
  );

  const uniqueRestrictedAreas = [
    ...new Set([...dynamicRestrictedAreas, ...presetRestrictedAreas]),
  ];

  const areaCrowdAssessments = calculateAreaCrowdAssessments(
    timeSlots,
    audienceParams,
  );

  const rescueResult = calculateRescueScore(
    personnelParams,
    channelParams.sections,
  );
  const rescueGap = rescueResult.rescueGap;

  let sectionAssessments: SectionAssessment[] | undefined;
  if (channelParams.sections && channelParams.sections.length > 0) {
    sectionAssessments = channelParams.sections.map((section) =>
      assessSection(
        section,
        timeSlots,
        channelParams,
        personnelParams,
        audienceParams,
      ),
    );
  }

  const recommendations = generateRecommendations(
    timeSlotAssessments,
    personnelParams,
    audienceParams,
    restrictedAreas,
    channelParams,
    areaCrowdAssessments,
    rescueGap,
    sectionAssessments,
    dataQualitySummary,
  );

  const categorizedRecommendations = categorizeRecommendations(recommendations);

  return {
    timeSlotAssessments,
    suggestedStartTime,
    additionalSafetyOfficers,
    restrictedAreas: uniqueRestrictedAreas,
    dataAnomalies,
    recommendations,
    sectionAssessments,
    areaCrowdAssessments,
    rescueGap,
    categorizedRecommendations,
    dataQualitySummary,
  };
}
