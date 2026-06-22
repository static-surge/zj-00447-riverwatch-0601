import type {
  TimeSlotData,
  ChannelParams,
  PersonnelParams,
  AudienceParams,
  RestrictedArea,
  TimeSlotQuality,
  FieldQuality,
  DetailedAnomaly,
} from "../types";
import { BOAT_THRESHOLD_CONFIGS } from "../types";

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  slotQualities: Map<string, TimeSlotQuality>;
  detailedAnomalies: DetailedAnomaly[];
}

interface FieldRange {
  field: keyof Omit<TimeSlotData, "id" | "time" | "_quality">;
  label: string;
  missingAllowed?: boolean;
  minValid: number;
  maxValid: number;
  minAnomaly: number;
  maxAnomaly: number;
}

const FIELD_RANGES: FieldRange[] = [
  {
    field: "waterLevel",
    label: "水位",
    minValid: 0,
    maxValid: 8,
    minAnomaly: -0.5,
    maxAnomaly: 8,
  },
  {
    field: "flowRate",
    label: "流速",
    minValid: 0,
    maxValid: 5,
    minAnomaly: -0.1,
    maxAnomaly: 6,
  },
  {
    field: "rainfall",
    label: "降雨",
    minValid: 0,
    maxValid: 50,
    minAnomaly: -0.1,
    maxAnomaly: 100,
  },
  {
    field: "windForce",
    label: "风力",
    minValid: 0,
    maxValid: 12,
    minAnomaly: 0,
    maxAnomaly: 12,
  },
  {
    field: "audienceDensity",
    label: "观众密度",
    minValid: 0,
    maxValid: 2,
    minAnomaly: -0.05,
    maxAnomaly: 5,
  },
];

function checkField(
  value: number | null | undefined,
  range: FieldRange,
  slotLabel: string,
): {
  quality: FieldQuality;
  error: string | null;
  warning: string | null;
  anomaly: DetailedAnomaly | null;
} {
  if (value === null || value === undefined || Number.isNaN(value)) {
    const message = `${slotLabel}：${range.label}数据缺失`;
    return {
      quality: { status: "missing", message },
      error: message,
      warning: null,
      anomaly: {
        field: range.field,
        slotTime: slotLabel,
        status: "missing",
        message,
        rawValue: value ?? null,
      },
    };
  }

  if (typeof value !== "number" || !Number.isFinite(value)) {
    const message = `${slotLabel}：${range.label}数据类型异常`;
    return {
      quality: { status: "invalid", message },
      error: message,
      warning: null,
      anomaly: {
        field: range.field,
        slotTime: slotLabel,
        status: "invalid",
        message,
        rawValue: value,
      },
    };
  }

  if (value < range.minValid || value > range.maxValid) {
    const message = `${slotLabel}：${range.label}数据超出合理范围（${value}）`;
    return {
      quality: { status: "invalid", message },
      error: message,
      warning: null,
      anomaly: {
        field: range.field,
        slotTime: slotLabel,
        status: "invalid",
        message,
        rawValue: value,
      },
    };
  }

  if (value < range.minAnomaly || value > range.maxAnomaly) {
    const message = `${slotLabel}：${range.label}数据异常偏高/偏低（${value}），请人工确认`;
    return {
      quality: { status: "anomaly", message },
      error: null,
      warning: message,
      anomaly: {
        field: range.field,
        slotTime: slotLabel,
        status: "anomaly",
        message,
        rawValue: value,
      },
    };
  }

  return {
    quality: { status: "normal" },
    error: null,
    warning: null,
    anomaly: null,
  };
}

export function validateTimeSlotData(slots: TimeSlotData[]): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const slotQualities = new Map<string, TimeSlotQuality>();
  const detailedAnomalies: DetailedAnomaly[] = [];

  if (slots.length === 0) {
    errors.push("请至少添加一个时段数据");
    return { valid: false, errors, warnings, slotQualities, detailedAnomalies };
  }

  slots.forEach((slot) => {
    const slotLabel = slot.time || `时段 ${slot.id}`;

    if (!slot.time || slot.time.trim() === "") {
      errors.push(`时段 ID=${slot.id}：请填写时段名称`);
    }

    const quality: TimeSlotQuality = {
      waterLevel: { status: "normal" },
      flowRate: { status: "normal" },
      rainfall: { status: "normal" },
      windForce: { status: "normal" },
      audienceDensity: { status: "normal" },
    };

    FIELD_RANGES.forEach((range) => {
      const value = slot[range.field] as number | null | undefined;
      const result = checkField(value, range, slotLabel);

      quality[range.field] = result.quality;
      if (result.error) errors.push(result.error);
      if (result.warning) warnings.push(result.warning);
      if (result.anomaly) detailedAnomalies.push(result.anomaly);
    });

    slotQualities.set(slot.id, quality);
  });

  for (let i = 1; i < slots.length; i++) {
    const curr = slots[i];
    const prev = slots[i - 1];
    const slotLabel = curr.time || `时段 ${curr.id}`;

    if (
      curr.waterLevel !== null &&
      curr.waterLevel !== undefined &&
      prev.waterLevel !== null &&
      prev.waterLevel !== undefined &&
      Number.isFinite(curr.waterLevel) &&
      Number.isFinite(prev.waterLevel)
    ) {
      const levelDiff = Math.abs(curr.waterLevel - prev.waterLevel);
      if (levelDiff > 1.0) {
        const message = `${slotLabel}：水位较上一时段突变 ${levelDiff.toFixed(2)} 米，需人工复核`;
        warnings.push(message);
        detailedAnomalies.push({
          field: "waterLevel",
          slotTime: slotLabel,
          status: "anomaly",
          message,
          rawValue: levelDiff,
        });
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    slotQualities,
    detailedAnomalies,
  };
}

export function validateChannelParams(params: ChannelParams): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const detailedAnomalies: DetailedAnomaly[] = [];
  const slotQualities = new Map<string, TimeSlotQuality>();

  if (params.channelWidth <= 0) errors.push("航道宽度必须大于0");
  if (params.channelDepth <= 0) errors.push("航道水深必须大于0");
  if (params.boatLength <= 0) errors.push("龙舟长度必须大于0");
  if (params.boatWidth <= 0) errors.push("龙舟宽度必须大于0");
  if (params.boatDraft <= 0) errors.push("龙舟吃水深必须大于0");

  const boatConfig = params.isOldCedar
    ? BOAT_THRESHOLD_CONFIGS.old_cedar
    : BOAT_THRESHOLD_CONFIGS.modern;
  const effectiveDraft = params.boatDraft + boatConfig.draftDelta;

  if (params.channelWidth < params.boatWidth * 3) {
    warnings.push(
      `航道宽度较窄（${params.channelWidth}m），按${boatConfig.label}并行要求建议不小于${(params.boatWidth * 3).toFixed(1)}m`,
    );
  }

  const depthMargin = params.channelDepth - effectiveDraft;
  if (depthMargin < boatConfig.minDepthMargin) {
    errors.push(
      `${boatConfig.label}吃水 ${effectiveDraft.toFixed(2)}m，航道水深余量仅 ${depthMargin.toFixed(2)}m（需≥${boatConfig.minDepthMargin}m）`,
    );
    detailedAnomalies.push({
      field: "boatDraft",
      slotTime: "航道参数",
      status: "invalid",
      message: `${boatConfig.label}水深余量不足`,
      rawValue: depthMargin,
    });
  } else if (depthMargin < boatConfig.warnDepthMargin) {
    warnings.push(
      `${boatConfig.label}吃水 ${effectiveDraft.toFixed(2)}m，航道水深余量 ${depthMargin.toFixed(2)}m，接近下限（建议≥${boatConfig.warnDepthMargin}m）`,
    );
  }

  if (params.channelWidth < params.boatWidth) {
    const msg = "航道宽度小于龙舟宽度，数据异常";
    errors.push(msg);
    detailedAnomalies.push({
      field: "channelWidth",
      slotTime: "航道参数",
      status: "invalid",
      message: msg,
      rawValue: params.channelWidth,
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    slotQualities,
    detailedAnomalies,
  };
}

export function validatePersonnelParams(
  params: PersonnelParams,
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const detailedAnomalies: DetailedAnomaly[] = [];
  const slotQualities = new Map<string, TimeSlotQuality>();

  if (params.totalParticipants <= 0) errors.push("参赛人数必须大于0");
  if (params.boatCount <= 0) {
    errors.push("龙舟数量必须大于0");
    detailedAnomalies.push({
      field: "boatCount",
      slotTime: "人员参数",
      status: "invalid",
      message: "龙舟数量不能为0",
      rawValue: params.boatCount,
    });
  }
  if (params.rescueBoats < 0) errors.push("救援船数量不能为负数");
  if (params.channelLength <= 0) errors.push("航道长度必须大于0");
  if (params.safetyOfficers < 0) errors.push("安全员数量不能为负数");

  if (
    params.boatCount > 0 &&
    params.totalParticipants / params.boatCount > 30
  ) {
    warnings.push(
      `单船载员过多（平均 ${(params.totalParticipants / params.boatCount).toFixed(0)} 人），建议控制在每船25人以内`,
    );
  }

  if (params.boatCount > 0 && params.totalParticipants < params.boatCount) {
    const msg = "参赛人数少于龙舟数量，数据异常";
    errors.push(msg);
    detailedAnomalies.push({
      field: "totalParticipants",
      slotTime: "人员参数",
      status: "invalid",
      message: msg,
      rawValue: params.totalParticipants,
    });
  }

  const requiredRescue = Math.ceil(params.channelLength / 500);
  if (params.rescueBoats < requiredRescue) {
    warnings.push(`救援船配置不足，建议至少配置 ${requiredRescue} 艘`);
  }

  const requiredOfficers = Math.ceil(params.boatCount * 0.5);
  if (params.safetyOfficers < requiredOfficers) {
    warnings.push(`安全员配置不足，建议至少配置 ${requiredOfficers} 名`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    slotQualities,
    detailedAnomalies,
  };
}

export function validateAudienceParams(
  params: AudienceParams,
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const detailedAnomalies: DetailedAnomaly[] = [];
  const slotQualities = new Map<string, TimeSlotQuality>();

  if (params.childAreaCount < 0) {
    errors.push("儿童围观区数量不能为负数");
    detailedAnomalies.push({
      field: "childAreaCount",
      slotTime: "观众参数",
      status: "invalid",
      message: "儿童围观区数量不能为负数",
      rawValue: params.childAreaCount,
    });
  }
  if (params.elderlyPassageCount < 0) {
    errors.push("老人通道数量不能为负数");
    detailedAnomalies.push({
      field: "elderlyPassageCount",
      slotTime: "观众参数",
      status: "invalid",
      message: "老人通道数量不能为负数",
      rawValue: params.elderlyPassageCount,
    });
  }
  if (params.dockingPoints < 0) {
    errors.push("靠岸点数量不能为负数");
    detailedAnomalies.push({
      field: "dockingPoints",
      slotTime: "观众参数",
      status: "invalid",
      message: "靠岸点数量不能为负数",
      rawValue: params.dockingPoints,
    });
  }
  if (params.maxDensity <= 0) {
    errors.push("最大观众密度必须大于0");
    detailedAnomalies.push({
      field: "maxDensity",
      slotTime: "观众参数",
      status: "invalid",
      message: "最大观众密度必须大于0",
      rawValue: params.maxDensity,
    });
  }

  if (
    params.childAreaCount > 0 &&
    params.childAreaLocations.length !== params.childAreaCount
  ) {
    const msg = "儿童围观区位置信息不完整";
    warnings.push(msg);
    detailedAnomalies.push({
      field: "childAreaLocations",
      slotTime: "观众参数",
      status: "anomaly",
      message: msg,
      rawValue: params.childAreaLocations.length,
    });
  }

  if (
    params.elderlyPassageCount > 0 &&
    (!params.elderlyPassageLocations ||
      params.elderlyPassageLocations.length !== params.elderlyPassageCount)
  ) {
    const msg = "老人通道位置信息不完整";
    warnings.push(msg);
    detailedAnomalies.push({
      field: "elderlyPassageLocations",
      slotTime: "观众参数",
      status: "anomaly",
      message: msg,
      rawValue: params.elderlyPassageLocations?.length ?? 0,
    });
  }

  if (params.maxDensity > 1) {
    warnings.push("最大观众密度设置过高，存在安全隐患");
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    slotQualities,
    detailedAnomalies,
  };
}

export function validateRestrictedAreas(
  areas: RestrictedArea[],
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const detailedAnomalies: DetailedAnomaly[] = [];
  const slotQualities = new Map<string, TimeSlotQuality>();

  areas.forEach((area, index) => {
    const areaLabel = `禁入区 ${index + 1}`;
    if (!area.name || area.name.trim() === "") {
      errors.push(`${areaLabel}：名称不能为空`);
    }
    if (!area.location || area.location.trim() === "") {
      const msg = `禁入区「${area.name}」：位置信息不完整`;
      warnings.push(msg);
      detailedAnomalies.push({
        field: "location",
        slotTime: areaLabel,
        status: "anomaly",
        message: msg,
      });
    }
    if (!area.reason || area.reason.trim() === "") {
      const msg = `禁入区「${area.name}」：禁入原因不完整`;
      warnings.push(msg);
      detailedAnomalies.push({
        field: "reason",
        slotTime: areaLabel,
        status: "anomaly",
        message: msg,
      });
    }
  });

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    slotQualities,
    detailedAnomalies,
  };
}

export interface FullValidationResult extends ValidationResult {
  allSlotQualities: Map<string, TimeSlotQuality>;
  allDetailedAnomalies: DetailedAnomaly[];
}

export function validateAllData(
  timeSlots: TimeSlotData[],
  channelParams: ChannelParams,
  personnelParams: PersonnelParams,
  audienceParams: AudienceParams,
  restrictedAreas: RestrictedArea[] = [],
): FullValidationResult {
  const results = [
    validateTimeSlotData(timeSlots),
    validateChannelParams(channelParams),
    validatePersonnelParams(personnelParams),
    validateAudienceParams(audienceParams),
    validateRestrictedAreas(restrictedAreas),
  ];

  const allSlotQualities = new Map<string, TimeSlotQuality>();
  results.forEach((r) => {
    r.slotQualities.forEach((v, k) => allSlotQualities.set(k, v));
  });

  const allDetailedAnomalies = results.flatMap((r) => r.detailedAnomalies);

  return {
    valid: results.every((r) => r.valid),
    errors: results.flatMap((r) => r.errors),
    warnings: results.flatMap((r) => r.warnings),
    slotQualities: allSlotQualities,
    detailedAnomalies: allDetailedAnomalies,
    allSlotQualities,
    allDetailedAnomalies,
  };
}

export function applyQualitiesToSlots(
  slots: TimeSlotData[],
  qualities: Map<string, TimeSlotQuality>,
): TimeSlotData[] {
  return slots.map((slot) => ({
    ...slot,
    _quality: qualities.get(slot.id),
  }));
}
