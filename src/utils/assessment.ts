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
} from "../types";
import { DIMENSION_WEIGHTS } from "../types";

function calculateHydrologyScore(
  slot: TimeSlotData,
  prevSlot?: TimeSlotData,
  flowMultiplier: number = 1.0,
): { score: number; factors: string[] } {
  let score = 0;
  const factors: string[] = [];

  const levelScore = Math.min(100, Math.max(0, (slot.waterLevel - 3) * 25));
  score += levelScore * 0.5;

  const adjustedFlowRate = slot.flowRate * flowMultiplier;
  const flowScore = Math.min(100, adjustedFlowRate * 20);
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
  if (adjustedFlowRate > 3) {
    factors.push(`水流湍急（${adjustedFlowRate.toFixed(2)} m/s）`);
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
  section?: RiverSection,
): { score: number; factors: string[] } {
  let score = 0;
  const factors: string[] = [];

  const effectiveDraft = channelParams.isOldCedar
    ? channelParams.boatDraft + 0.3
    : channelParams.boatDraft;

  const widthMult = section?.widthMultiplier ?? 1.0;
  const depthMult = section?.depthMultiplier ?? 1.0;
  const effectiveWidth = channelParams.channelWidth * widthMult;
  const effectiveDepth = channelParams.channelDepth * depthMult;

  const depthMargin = effectiveDepth + slot.waterLevel - effectiveDraft;
  if (depthMargin < 0.5) {
    score += 40;
    factors.push(`吃水深安全余量不足（仅 ${depthMargin.toFixed(2)} 米）`);
  } else if (depthMargin < 1) {
    score += 20;
  }

  const widthMargin = effectiveWidth - channelParams.boatWidth * 2;
  if (widthMargin < 5) {
    score += 30;
    factors.push(`航道宽度不足（净宽 ${widthMargin.toFixed(1)} 米）`);
  }

  if (channelParams.isOldCedar) {
    score += 10;
    factors.push("老杉木龙舟吃水深，需额外注意");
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

  if (audienceParams.elderlyPassageCount > 0) {
    score += 8;
    factors.push(
      `设 ${audienceParams.elderlyPassageCount} 条老人绿色通道，需保障畅通`,
    );
  }

  if (slot.audienceDensity > 0.8 && audienceParams.dockingPoints > 0) {
    score += 15;
    factors.push("靠岸点存在拥挤风险");
  }

  return { score: Math.min(100, score), factors };
}

function calculateAreaCrowdAssessments(
  timeSlots: TimeSlotData[],
  audienceParams: AudienceParams,
): AreaCrowdAssessment[] {
  const assessments: AreaCrowdAssessment[] = [];
  const maxDensity = Math.max(...timeSlots.map((s) => s.audienceDensity));
  const refMax = 0.85;

  for (let i = 0; i < audienceParams.childAreaCount; i++) {
    const multiplier = audienceParams.childAreaDensityMultipliers?.[i] ?? 1.3;
    const areaDensity = maxDensity * multiplier;
    const normalized = Math.min(1.0, areaDensity / refMax);
    const densityScore = Math.round(normalized * 100);
    const crowdLevel = determineCrowdLevel(densityScore);

    assessments.push({
      areaId: `child-${i + 1}`,
      areaName:
        audienceParams.childAreaLocations[i] || `儿童围观区 ${i + 1}`,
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

function makeRecommendation(
  priority: "high" | "medium" | "low",
  category: RecommendationCategory,
  content: string,
): Recommendation {
  return { priority, category, content };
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
): Recommendation[] {
  const recommendations: Recommendation[] = [];

  const dangerSlots = assessments.filter((a) => a.riskLevel === "danger");
  if (dangerSlots.length > 0) {
    const dangerRatio = dangerSlots.length / assessments.length;
    if (dangerRatio >= 0.5) {
      recommendations.push(
        makeRecommendation(
          "high",
          "cancel",
          `${dangerSlots.length} 个时段风险等级为危险（占比 ${(dangerRatio * 100).toFixed(0)}%），建议取消当日比赛`,
        ),
      );
    } else {
      recommendations.push(
        makeRecommendation(
          "high",
          "cancel",
          `${dangerSlots.map((a) => a.timeSlot).join("、")} 时段风险等级为危险，禁止下水`,
        ),
      );
    }
  }

  const warningSlots = assessments.filter((a) => a.riskLevel === "warning");
  if (warningSlots.length > 0) {
    recommendations.push(
      makeRecommendation(
        "high",
        "postpone",
        `${warningSlots.map((a) => a.timeSlot).join("、")} 时段风险较高，建议延期或调整开赛时间`,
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
        `建议优先选择 ${safeTimeRange} 作为开赛时间窗口`,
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
          `${unsafeSectionNames} 无安全时段，建议缩短航道或取消该河段比赛`,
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
        ),
      );
    }
  }

  const highChannelScore = assessments.some(
    (a) => a.dimensions.channel > 60,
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
      ),
    );
  }

  if (areaCrowdAssessments && areaCrowdAssessments.length > 0) {
    const crowdedChildAreas = areaCrowdAssessments.filter(
      (a) => a.areaType === "child" && (a.crowdLevel === "crowded" || a.crowdLevel === "dangerous"),
    );
    const crowdedElderlyPassages = areaCrowdAssessments.filter(
      (a) => a.areaType === "elderly" && (a.crowdLevel === "crowded" || a.crowdLevel === "dangerous"),
    );

    if (crowdedChildAreas.length > 0) {
      recommendations.push(
        makeRecommendation(
          "high",
          "add_fence",
          `${crowdedChildAreas.map((a) => a.areaName).join("、")} 儿童区拥挤等级较高，需增设防护围栏、限流措施和专人看护`,
        ),
      );
    }

    if (crowdedElderlyPassages.length > 0) {
      recommendations.push(
        makeRecommendation(
          "high",
          "add_fence",
          `${crowdedElderlyPassages.map((a) => a.areaName).join("、")} 老人通道拥挤，需增设引导围栏、安排专人疏导并设置单向通行`,
        ),
      );
    }
  }

  const highDensitySlots = assessments.filter(
    (a) => a.dimensions.audience > 50,
  );
  if (highDensitySlots.length > 0) {
    recommendations.push(
      makeRecommendation(
        "medium",
        "add_fence",
        `${highDensitySlots.map((a) => a.timeSlot).join("、")} 时段岸边观众密度高，建议设置临时隔离栏和分流通道`,
      ),
    );
  }

  const highRainSlots = assessments.filter(
    (a) => a.dimensions.weather > 50,
  );
  if (highRainSlots.length > 0) {
    recommendations.push(
      makeRecommendation(
        "medium",
        "other",
        `${highRainSlots.map((a) => a.timeSlot).join("、")} 时段有降雨，需准备防滑和防雨装备`,
      ),
    );
  }

  const hasOldCedarFactor = assessments.some((a) =>
    a.specialFactors.some((f) => f.includes("老杉木")),
  );
  if (hasOldCedarFactor) {
    recommendations.push(
      makeRecommendation(
        "low",
        "other",
        "老杉木龙舟吃水深，建议在浅水区设置警示浮标",
      ),
    );
  }

  if (restrictedAreas.length > 0) {
    recommendations.push(
      makeRecommendation(
        "high",
        "add_fence",
        `预置 ${restrictedAreas.length} 处禁入区（${restrictedAreas.map((a) => a.name).join("、")}），需设置围栏和明显警示标识`,
      ),
    );
    restrictedAreas.forEach((area) => {
      recommendations.push(
        makeRecommendation(
          "medium",
          "other",
          `禁入区「${area.name}」${area.location}：${area.reason}`,
        ),
      );
    });
  }

  return recommendations;
}

function categorizeRecommendations(recommendations: Recommendation[]): AssessmentReport["categorizedRecommendations"] {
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
  };
}
