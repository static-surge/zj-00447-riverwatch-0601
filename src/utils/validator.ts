import type {
  TimeSlotData,
  ChannelParams,
  PersonnelParams,
  AudienceParams,
  RestrictedArea,
} from "../types";

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function validateTimeSlotData(slots: TimeSlotData[]): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (slots.length === 0) {
    errors.push("请至少添加一个时段数据");
    return { valid: false, errors, warnings };
  }

  slots.forEach((slot, index) => {
    const slotLabel = `时段 ${index + 1} (${slot.time})`;

    if (!slot.time || slot.time.trim() === "") {
      errors.push(`${slotLabel}：请填写时段名称`);
    }

    if (slot.waterLevel === null || slot.waterLevel === undefined) {
      errors.push(`${slotLabel}：请填写水位数据`);
    } else if (slot.waterLevel < 0) {
      errors.push(`${slotLabel}：水位不能为负数`);
    } else if (slot.waterLevel > 8) {
      warnings.push(`${slotLabel}：水位数据异常偏高，请确认`);
    }

    if (slot.flowRate === null || slot.flowRate === undefined) {
      errors.push(`${slotLabel}：请填写流速数据`);
    } else if (slot.flowRate < 0) {
      errors.push(`${slotLabel}：流速不能为负数`);
    } else if (slot.flowRate > 5) {
      warnings.push(`${slotLabel}：流速数据异常偏高，请确认`);
    }

    if (slot.rainfall === null || slot.rainfall === undefined) {
      errors.push(`${slotLabel}：请填写降雨数据`);
    } else if (slot.rainfall < 0) {
      errors.push(`${slotLabel}：降雨量不能为负数`);
    }

    if (slot.windForce === null || slot.windForce === undefined) {
      errors.push(`${slotLabel}：请填写风力数据`);
    } else if (slot.windForce < 0 || slot.windForce > 12) {
      errors.push(`${slotLabel}：风力等级应在 0-12 之间`);
    }

    if (slot.audienceDensity === null || slot.audienceDensity === undefined) {
      errors.push(`${slotLabel}：请填写观众密度数据`);
    } else if (slot.audienceDensity < 0) {
      errors.push(`${slotLabel}：观众密度不能为负数`);
    }
  });

  return { valid: errors.length === 0, errors, warnings };
}

export function validateChannelParams(params: ChannelParams): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (params.channelWidth <= 0) {
    errors.push("航道宽度必须大于0");
  }
  if (params.channelDepth <= 0) {
    errors.push("航道水深必须大于0");
  }
  if (params.boatLength <= 0) {
    errors.push("龙舟长度必须大于0");
  }
  if (params.boatWidth <= 0) {
    errors.push("龙舟宽度必须大于0");
  }
  if (params.boatDraft <= 0) {
    errors.push("龙舟吃水深必须大于0");
  }

  if (params.channelWidth < params.boatWidth * 3) {
    warnings.push("航道宽度较窄，龙舟并行空间不足");
  }

  const effectiveDraft = params.isOldCedar
    ? params.boatDraft + 0.3
    : params.boatDraft;
  if (params.channelDepth < effectiveDraft + 0.3) {
    warnings.push("航道水深余量不足，需注意安全");
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function validatePersonnelParams(
  params: PersonnelParams,
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (params.totalParticipants <= 0) {
    errors.push("参赛人数必须大于0");
  }
  if (params.boatCount <= 0) {
    errors.push("龙舟数量必须大于0");
  }
  if (params.rescueBoats < 0) {
    errors.push("救援船数量不能为负数");
  }
  if (params.channelLength <= 0) {
    errors.push("航道长度必须大于0");
  }
  if (params.safetyOfficers < 0) {
    errors.push("安全员数量不能为负数");
  }

  if (params.totalParticipants / params.boatCount > 30) {
    warnings.push("单船载员过多，建议控制在每船25人以内");
  }

  const requiredRescue = Math.ceil(params.channelLength / 500);
  if (params.rescueBoats < requiredRescue) {
    warnings.push(`救援船配置不足，建议至少配置 ${requiredRescue} 艘`);
  }

  const requiredOfficers = Math.ceil(params.boatCount * 0.5);
  if (params.safetyOfficers < requiredOfficers) {
    warnings.push(`安全员配置不足，建议至少配置 ${requiredOfficers} 名`);
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function validateAudienceParams(
  params: AudienceParams,
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (params.childAreaCount < 0) {
    errors.push("儿童围观区数量不能为负数");
  }
  if (params.elderlyPassageCount < 0) {
    errors.push("老人通道数量不能为负数");
  }
  if (params.dockingPoints < 0) {
    errors.push("靠岸点数量不能为负数");
  }
  if (params.maxDensity <= 0) {
    errors.push("最大观众密度必须大于0");
  }

  if (
    params.childAreaCount > 0 &&
    params.childAreaLocations.length !== params.childAreaCount
  ) {
    warnings.push("儿童围观区位置信息不完整");
  }

  if (
    params.elderlyPassageCount > 0 &&
    (!params.elderlyPassageLocations ||
      params.elderlyPassageLocations.length !== params.elderlyPassageCount)
  ) {
    warnings.push("老人通道位置信息不完整");
  }

  if (params.maxDensity > 1) {
    warnings.push("最大观众密度设置过高，存在安全隐患");
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function validateRestrictedAreas(
  areas: RestrictedArea[],
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  areas.forEach((area, index) => {
    if (!area.name || area.name.trim() === "") {
      errors.push(`禁入区 ${index + 1}：名称不能为空`);
    }
    if (!area.location || area.location.trim() === "") {
      warnings.push(`禁入区「${area.name}」：位置信息不完整`);
    }
    if (!area.reason || area.reason.trim() === "") {
      warnings.push(`禁入区「${area.name}」：禁入原因不完整`);
    }
  });

  return { valid: errors.length === 0, errors, warnings };
}

export function validateAllData(
  timeSlots: TimeSlotData[],
  channelParams: ChannelParams,
  personnelParams: PersonnelParams,
  audienceParams: AudienceParams,
  restrictedAreas: RestrictedArea[] = [],
): ValidationResult {
  const results = [
    validateTimeSlotData(timeSlots),
    validateChannelParams(channelParams),
    validatePersonnelParams(personnelParams),
    validateAudienceParams(audienceParams),
    validateRestrictedAreas(restrictedAreas),
  ];

  return {
    valid: results.every((r) => r.valid),
    errors: results.flatMap((r) => r.errors),
    warnings: results.flatMap((r) => r.warnings),
  };
}
