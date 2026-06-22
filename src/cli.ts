import { readFileSync, writeFileSync, existsSync } from "fs";
import { resolve } from "path";
import type {
  ScenarioData,
  ChannelParams,
  PersonnelParams,
  AudienceParams,
  AssessmentReport,
  RestrictedArea,
} from "./types";
import { generateReport } from "./utils/assessment";
import { validateAllData, applyQualitiesToSlots } from "./utils/validator";
import {
  stableScenario,
  risingScenario,
  crowdedScenario,
} from "./data/scenarios";

const BUILTIN_SCENARIOS: Record<string, ScenarioData> = {
  stable: stableScenario,
  rising: risingScenario,
  crowded: crowdedScenario,
};

interface CliOptions {
  input?: string;
  output?: string;
  scenario?: string;
  listScenarios: boolean;
  help: boolean;
  overrides: {
    channelParams?: Partial<ChannelParams>;
    personnelParams?: Partial<PersonnelParams>;
    audienceParams?: Partial<AudienceParams>;
    timeSlotOverrides?: Array<{
      index?: number;
      time?: string;
      waterLevel?: number;
      flowRate?: number;
      rainfall?: number;
      windForce?: number;
      audienceDensity?: number;
    }>;
    restrictedAreas?: RestrictedArea[];
  };
}

function parseArgs(): CliOptions {
  const args = process.argv.slice(2);
  const options: CliOptions = {
    listScenarios: false,
    help: false,
    overrides: {},
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const next = args[i + 1];

    switch (arg) {
      case "--input":
      case "-i":
        options.input = next;
        i++;
        break;
      case "--output":
      case "-o":
        options.output = next;
        i++;
        break;
      case "--scenario":
      case "-s":
        options.scenario = next;
        i++;
        break;
      case "--list-scenarios":
      case "-l":
        options.listScenarios = true;
        break;
      case "--help":
      case "-h":
        options.help = true;
        break;
      case "--boat-length":
        ensureChannelOverrides(options);
        options.overrides.channelParams!.boatLength = parseFloat(next);
        i++;
        break;
      case "--boat-width":
        ensureChannelOverrides(options);
        options.overrides.channelParams!.boatWidth = parseFloat(next);
        i++;
        break;
      case "--boat-draft":
        ensureChannelOverrides(options);
        options.overrides.channelParams!.boatDraft = parseFloat(next);
        i++;
        break;
      case "--old-cedar":
        ensureChannelOverrides(options);
        options.overrides.channelParams!.isOldCedar = next !== "false";
        if (next === "true" || next === "false") i++;
        break;
      case "--channel-width":
        ensureChannelOverrides(options);
        options.overrides.channelParams!.channelWidth = parseFloat(next);
        i++;
        break;
      case "--channel-depth":
        ensureChannelOverrides(options);
        options.overrides.channelParams!.channelDepth = parseFloat(next);
        i++;
        break;
      case "--total-participants":
        ensurePersonnelOverrides(options);
        options.overrides.personnelParams!.totalParticipants = parseInt(next);
        i++;
        break;
      case "--boat-count":
        ensurePersonnelOverrides(options);
        options.overrides.personnelParams!.boatCount = parseInt(next);
        i++;
        break;
      case "--rescue-boats":
        ensurePersonnelOverrides(options);
        options.overrides.personnelParams!.rescueBoats = parseInt(next);
        i++;
        break;
      case "--channel-length":
        ensurePersonnelOverrides(options);
        options.overrides.personnelParams!.channelLength = parseInt(next);
        i++;
        break;
      case "--safety-officers":
        ensurePersonnelOverrides(options);
        options.overrides.personnelParams!.safetyOfficers = parseInt(next);
        i++;
        break;
      case "--child-area-count":
        ensureAudienceOverrides(options);
        options.overrides.audienceParams!.childAreaCount = parseInt(next);
        i++;
        break;
      case "--elderly-passage-count":
        ensureAudienceOverrides(options);
        options.overrides.audienceParams!.elderlyPassageCount = parseInt(next);
        i++;
        break;
      case "--docking-points":
        ensureAudienceOverrides(options);
        options.overrides.audienceParams!.dockingPoints = parseInt(next);
        i++;
        break;
      case "--max-density":
        ensureAudienceOverrides(options);
        options.overrides.audienceParams!.maxDensity = parseFloat(next);
        i++;
        break;
      case "--water-level":
      case "--flow-rate":
      case "--rainfall":
      case "--wind-force":
      case "--audience-density":
        if (!options.overrides.timeSlotOverrides) {
          options.overrides.timeSlotOverrides = [];
        }
        const override: any = {};
        if (arg === "--water-level") override.waterLevel = parseFloat(next);
        if (arg === "--flow-rate") override.flowRate = parseFloat(next);
        if (arg === "--rainfall") override.rainfall = parseFloat(next);
        if (arg === "--wind-force") override.windForce = parseFloat(next);
        if (arg === "--audience-density")
          override.audienceDensity = parseFloat(next);
        options.overrides.timeSlotOverrides.push(override);
        i++;
        break;
      case "--add-restricted-area":
        if (!options.overrides.restrictedAreas) {
          options.overrides.restrictedAreas = [];
        }
        const parts = next.split("|");
        options.overrides.restrictedAreas.push({
          id: `ra-${Date.now()}-${options.overrides.restrictedAreas.length}`,
          name: parts[0] || "未命名禁入区",
          location: parts[1] || "",
          reason: parts[2] || "",
        });
        i++;
        break;
    }
  }

  return options;
}

function ensureChannelOverrides(options: CliOptions) {
  if (!options.overrides.channelParams) {
    options.overrides.channelParams = {};
  }
}

function ensurePersonnelOverrides(options: CliOptions) {
  if (!options.overrides.personnelParams) {
    options.overrides.personnelParams = {};
  }
}

function ensureAudienceOverrides(options: CliOptions) {
  if (!options.overrides.audienceParams) {
    options.overrides.audienceParams = {};
  }
}

function printHelp() {
  console.log(`
龙舟活动安全评估工具 - 命令行版本

用法:
  npm run assess -- [选项]

选项:
  输入源:
    -i, --input <文件路径>       从JSON文件读取场景数据
    -s, --scenario <名称>        使用内置样例场景 (stable|rising|crowded)
    -l, --list-scenarios         列出所有可用的内置样例场景

  输出:
    -o, --output <文件路径>      将评估报告输出到指定JSON文件
                                 不指定则输出到控制台

  船型参数覆盖:
    --boat-length <数字>         龙舟长度（米）
    --boat-width <数字>          龙舟宽度（米）
    --boat-draft <数字>          龙舟吃水深（米）
    --old-cedar [true|false]     是否为老杉木龙舟
    --channel-width <数字>       航道宽度（米）
    --channel-depth <数字>       航道水深（米）

  人员与救援参数覆盖:
    --total-participants <数字>  参赛总人数
    --boat-count <数字>          龙舟数量
    --rescue-boats <数字>        救援船数量
    --channel-length <数字>      航道长度（米）
    --safety-officers <数字>     安全员数量

  观众参数覆盖:
    --child-area-count <数字>    儿童围观区数量
    --elderly-passage-count <数字> 老人通道数量
    --docking-points <数字>      靠岸点数量
    --max-density <数字>         最大观众密度（人/㎡）

  分时数据覆盖 (应用于所有时段):
    --water-level <数字>         水位（米）
    --flow-rate <数字>           流速（米/秒）
    --rainfall <数字>            降雨量（毫米/小时）
    --wind-force <数字>          风力等级
    --audience-density <数字>    观众密度（人/㎡）

  禁入区:
    --add-restricted-area <名称|位置|原因>
                                 添加禁入区，用竖线分隔字段

  其他:
    -h, --help                   显示此帮助信息

示例:
  # 使用内置平稳水位场景
  npm run assess -- --scenario stable

  # 从文件读取场景并输出报告
  npm run assess -- --input ./scenarios/stable.json --output ./report.json

  # 使用场景并覆盖救援船数量，设置老人通道
  npm run assess -- --scenario rising --rescue-boats 5 --safety-officers 8 --elderly-passage-count 3

  # 从文件读取并添加禁入区
  npm run assess -- --input ./my-scenario.json \
    --add-restricted-area "浅滩区|上游100米处|水深不足" \
    --add-restricted-area "桥墩区|中游500米处|水下障碍物"
`);
}

function listScenarios() {
  console.log("\n可用的内置样例场景：\n");
  for (const [key, scenario] of Object.entries(BUILTIN_SCENARIOS)) {
    console.log(`  ${key.padEnd(10)} - ${scenario.name}`);
    console.log(`              ${scenario.description}\n`);
  }
  console.log("使用方法: npm run assess -- --scenario <场景名>\n");
}

function ensureDefaults(scenario: ScenarioData): ScenarioData {
  if (!scenario.audienceParams.elderlyPassageCount) {
    scenario.audienceParams.elderlyPassageCount = 0;
  }
  if (!scenario.audienceParams.elderlyPassageLocations) {
    scenario.audienceParams.elderlyPassageLocations = [];
  }
  if (!scenario.audienceParams.childAreaDensityMultipliers) {
    scenario.audienceParams.childAreaDensityMultipliers = [];
  }
  if (!scenario.audienceParams.elderlyPassageWidths) {
    scenario.audienceParams.elderlyPassageWidths = [];
  }
  if (!scenario.restrictedAreas) {
    scenario.restrictedAreas = [];
  }
  return scenario;
}

function loadScenario(options: CliOptions): ScenarioData | null {
  if (options.scenario) {
    const scenario = BUILTIN_SCENARIOS[options.scenario];
    if (!scenario) {
      console.error(`错误: 未找到内置场景 '${options.scenario}'`);
      console.log("使用 --list-scenarios 查看可用场景");
      return null;
    }
    console.log(`使用内置场景: ${scenario.name}`);
    return ensureDefaults(JSON.parse(JSON.stringify(scenario)));
  }

  if (options.input) {
    const inputPath = resolve(options.input);
    if (!existsSync(inputPath)) {
      console.error(`错误: 输入文件不存在: ${inputPath}`);
      return null;
    }
    try {
      const content = readFileSync(inputPath, "utf-8");
      const scenario = JSON.parse(content) as ScenarioData;
      console.log(`从文件加载场景: ${inputPath}`);
      return ensureDefaults(scenario);
    } catch (e: any) {
      console.error(`错误: 读取输入文件失败: ${e.message}`);
      return null;
    }
  }

  console.error("错误: 请指定输入源 (--input 或 --scenario)");
  console.log("使用 --help 查看帮助信息");
  return null;
}

function applyOverrides(
  scenario: ScenarioData,
  overrides: CliOptions["overrides"],
): ScenarioData {
  if (overrides.channelParams) {
    scenario.channelParams = {
      ...scenario.channelParams,
      ...overrides.channelParams,
    };
  }

  if (overrides.personnelParams) {
    scenario.personnelParams = {
      ...scenario.personnelParams,
      ...overrides.personnelParams,
    };
  }

  if (overrides.audienceParams) {
    scenario.audienceParams = {
      ...scenario.audienceParams,
      ...overrides.audienceParams,
    };
  }

  if (overrides.timeSlotOverrides && overrides.timeSlotOverrides.length > 0) {
    scenario.timeSlots = scenario.timeSlots.map((slot) => {
      let updated = { ...slot };
      for (const override of overrides.timeSlotOverrides!) {
        updated = { ...updated, ...override };
      }
      return updated;
    });
  }

  if (overrides.restrictedAreas && overrides.restrictedAreas.length > 0) {
    scenario.restrictedAreas = [
      ...(scenario.restrictedAreas || []),
      ...overrides.restrictedAreas,
    ];
  }

  return scenario;
}

function formatReport(
  report: AssessmentReport,
  scenario: ScenarioData,
): string {
  const levelLabels: Record<string, string> = {
    safe: "安全",
    caution: "注意",
    warning: "警示",
    danger: "危险",
  };
  const levelColors: Record<string, string> = {
    safe: "✓",
    caution: "⚠",
    warning: "⚡",
    danger: "✗",
  };

  const priorityLabels: Record<string, string> = {
    high: "【高】",
    medium: "【中】",
    low: "【低】",
  };

  const crowdLevelLabels: Record<string, string> = {
    spacious: "宽松",
    comfortable: "舒适",
    moderate: "适中",
    crowded: "拥挤",
    dangerous: "危险",
  };

  const crowdLevelColors: Record<string, string> = {
    spacious: "○",
    comfortable: "◐",
    moderate: "◑",
    crowded: "◉",
    dangerous: "●",
  };

  const categoryLabels: Record<string, { label: string; icon: string }> = {
    postpone: { label: "一、延期建议", icon: "⏰" },
    shorten_channel: { label: "二、缩短航道", icon: "📏" },
    add_fence: { label: "三、增加围栏", icon: "🚧" },
    cancel: { label: "四、取消比赛", icon: "❌" },
    rescue: { label: "五、救援补充", icon: "🚤" },
    personnel: { label: "六、人员配置", icon: "👥" },
    other: { label: "七、其他建议", icon: "📋" },
  };

  let output = "";

  output += "\n" + "=".repeat(70) + "\n";
  output += "                    龙舟活动安全评估报告\n";
  output += "=".repeat(70) + "\n\n";
  output += `场景名称: ${scenario.name}\n`;
  output += `场景描述: ${scenario.description}\n\n`;

  output += "-".repeat(70) + "\n";
  output += "一、逐时段风险评估（全航道）\n";
  output += "-".repeat(70) + "\n\n";

  report.timeSlotAssessments.forEach((a) => {
    const icon = levelColors[a.riskLevel];
    const label = levelLabels[a.riskLevel];
    output += `  ${a.timeSlot.padEnd(14)} ${icon} ${label.padEnd(6)}  风险评分: ${a.overallScore.toString().padStart(5)} / 100\n`;
    if (a.specialFactors.length > 0) {
      a.specialFactors.forEach((f) => {
        output += `              → ${f}\n`;
      });
    }
  });

  if (report.sectionAssessments && report.sectionAssessments.length > 0) {
    output += "\n";
    output += "-".repeat(70) + "\n";
    output += "二、分河段可开赛时间窗口\n";
    output += "-".repeat(70) + "\n\n";

    report.sectionAssessments.forEach((sec) => {
      const section = sec.section;
      output += `  ▶ ${section.name}（${section.startMeter}m-${section.endMeter}m）\n`;
      output += `    航道系数: 宽×${section.widthMultiplier.toFixed(2)} 深×${section.depthMultiplier.toFixed(2)} 流×${section.flowMultiplier.toFixed(2)}\n`;
      if (section.notes) {
        output += `    备注: ${section.notes}\n`;
      }

      if (sec.availableTimeWindows.length > 0) {
        output += `    ✅ 可开赛时间窗口:\n`;
        sec.availableTimeWindows.forEach((tw, idx) => {
          const twIcon = levelColors[tw.riskLevel];
          const twLabel = levelLabels[tw.riskLevel];
          output += `       ${idx + 1}. ${tw.startTime}-${tw.endTime}  ${twIcon} ${twLabel}（评分: ${tw.overallScore}）\n`;
          if (tw.conditions.length > 0) {
            tw.conditions.forEach((c) => {
              output += `          ⚠ ${c}\n`;
            });
          }
        });
      } else {
        output += `    ❌ 无安全开赛时段，建议取消该河段或延期\n`;
      }
      output += "\n";
    });
  }

  output += "-".repeat(70) + "\n";
  output += `${report.sectionAssessments ? "三" : "二"}、儿童围观区 & 老人通道 拥挤评估\n`;
  output += "-".repeat(70) + "\n\n";

  const childAreas = report.areaCrowdAssessments.filter(
    (a) => a.areaType === "child",
  );
  const elderlyPassages = report.areaCrowdAssessments.filter(
    (a) => a.areaType === "elderly",
  );

  if (childAreas.length > 0) {
    output += `  👶 儿童围观区（${childAreas.length} 处）:\n`;
    childAreas.forEach((area) => {
      const crowdIcon = crowdLevelColors[area.crowdLevel];
      const crowdLabel = crowdLevelLabels[area.crowdLevel];
      output += `    ${crowdIcon} ${area.areaName.padEnd(20)} 拥挤指数: ${area.densityScore.toString().padStart(3)} / 100 [${crowdLabel}]\n`;
      output += `       建议: ${area.recommendedAction}\n`;
    });
    output += "\n";
  }

  if (elderlyPassages.length > 0) {
    output += `  👴 老人绿色通道（${elderlyPassages.length} 条）:\n`;
    elderlyPassages.forEach((area) => {
      const crowdIcon = crowdLevelColors[area.crowdLevel];
      const crowdLabel = crowdLevelLabels[area.crowdLevel];
      output += `    ${crowdIcon} ${area.areaName.padEnd(20)} 拥挤指数: ${area.densityScore.toString().padStart(3)} / 100 [${crowdLabel}]\n`;
      output += `       建议: ${area.recommendedAction}\n`;
    });
    output += "\n";
  }

  output += "-".repeat(70) + "\n";
  const rescueSectionNum = report.sectionAssessments
    ? childAreas.length + elderlyPassages.length > 0
      ? "四"
      : "三"
    : childAreas.length + elderlyPassages.length > 0
      ? "三"
      : "二";
  output += `${rescueSectionNum}、救援船配置缺口分析\n`;
  output += "-".repeat(70) + "\n\n";

  const rg = report.rescueGap;
  output += `  总需求: ${rg.required} 艘（每500米1艘）\n`;
  output += `  现有配置: ${rg.available} 艘\n`;
  if (rg.deficit > 0) {
    output += `  ❗ 总缺口: ${rg.deficit} 艘\n`;
  } else {
    output += `  ✅ 救援船配置充足\n`;
  }
  output += "\n";

  if (rg.perSectionGaps.length > 0) {
    output += `  分河段缺口:\n`;
    rg.perSectionGaps.forEach((gap) => {
      const gapStatus = gap.deficit > 0 ? `❗缺${gap.deficit}艘` : "✅充足";
      output += `    • ${gap.sectionName.padEnd(14)} 需${gap.required}艘 / 配${gap.available}艘 ${gapStatus}\n`;
    });
    output += "\n";
  }

  output += "-".repeat(70) + "\n";
  const coreSectionNum = report.sectionAssessments
    ? "五"
    : childAreas.length + elderlyPassages.length > 0
      ? "四"
      : "三";
  output += `${coreSectionNum}、核心结论\n`;
  output += "-".repeat(70) + "\n\n";

  output += `  建议开赛时间: ${report.suggestedStartTime}\n`;
  output += `  需增派安全员: ${report.additionalSafetyOfficers} 名\n\n`;

  if (report.restrictedAreas.length > 0) {
    output += "  禁入区域:\n";
    report.restrictedAreas.forEach((area) => {
      output += `    • ${area}\n`;
    });
    output += "\n";
  }

  if (scenario.restrictedAreas && scenario.restrictedAreas.length > 0) {
    output += "  预置禁入区:\n";
    scenario.restrictedAreas.forEach((area) => {
      output += `    • ${area.name} (${area.location}) - ${area.reason}\n`;
    });
    output += "\n";
  }

  if (report.dataAnomalies.length > 0) {
    output += "  ⚠️  数据异常预警:\n";
    report.dataAnomalies.forEach((anomaly) => {
      output += `    ${anomaly}\n`;
    });
    output += "\n";
  }

  if (report.dataQualitySummary) {
    const dq = report.dataQualitySummary;
    const dqRatingLabels: Record<string, { label: string; icon: string }> = {
      excellent: { label: "优秀", icon: "✅" },
      good: { label: "良好（有少量异常）", icon: "🟡" },
      poor: { label: "较差（含非法/异常）", icon: "🟠" },
      critical: { label: "危险（含缺失数据）", icon: "🔴" },
    };
    const rating = dqRatingLabels[dq.overallRating];

    output += "  📊 数据质量摘要:\n";
    output += `     综合评级: ${rating.icon} ${rating.label}\n`;
    output += `     统计: ${dq.normalCount} 项正常 / ${dq.anomalyCount} 项异常 / ${dq.invalidCount} 项非法 / ${dq.missingCount} 项缺失\n`;
    if (dq.affectedSlots.length > 0) {
      output += `     涉及时段: ${dq.affectedSlots.join("、")}\n`;
    }
    if (dq.details.length > 0) {
      output += "     异常详情:\n";
      dq.details.slice(0, 8).forEach((d) => {
        output += `       - [${d.slotTime}] ${d.field}: ${d.message}\n`;
      });
      if (dq.details.length > 8) {
        output += `       ... 等共 ${dq.details.length} 项\n`;
      }
    }
    output += "\n";
  }

  output += "-".repeat(70) + "\n";
  const recSectionNum = report.sectionAssessments
    ? "六"
    : childAreas.length + elderlyPassages.length > 0
      ? "五"
      : "四";
  output += `${recSectionNum}、分类优化建议\n`;
  output += "-".repeat(70) + "\n\n";

  const categoryOrder: Array<keyof typeof report.categorizedRecommendations> = [
    "cancel",
    "postpone",
    "shorten_channel",
    "add_fence",
    "rescue",
    "personnel",
    "other",
  ];

  categoryOrder.forEach((catKey) => {
    const catRecs = report.categorizedRecommendations[catKey];
    if (catRecs && catRecs.length > 0) {
      const catInfo = categoryLabels[catKey];
      output += `  ${catInfo.icon} ${catInfo.label}（${catRecs.length}条）:\n`;
      catRecs.forEach((rec) => {
        output += `    ${priorityLabels[rec.priority]} ${rec.content}\n`;
      });
      output += "\n";
    }
  });

  output += "-".repeat(70) + "\n";
  const paramsSectionNum = report.sectionAssessments
    ? "七"
    : childAreas.length + elderlyPassages.length > 0
      ? "六"
      : "五";
  output += `${paramsSectionNum}、输入参数摘要\n`;
  output += "-".repeat(70) + "\n\n";

  const cp = scenario.channelParams;
  const pp = scenario.personnelParams;
  const ap = scenario.audienceParams;

  output += "  航道与船型参数:\n";
  output += `    航道: ${cp.channelWidth}m × ${cp.channelDepth}m, 长度 ${pp.channelLength}m`;
  if (cp.sections && cp.sections.length > 0) {
    output += `（分 ${cp.sections.length} 段）`;
  }
  output += "\n";
  output += `    龙舟: ${cp.boatLength}m × ${cp.boatWidth}m, 吃水 ${cp.boatDraft}m${cp.isOldCedar ? " (老杉木)" : ""}\n`;
  output += `    共 ${pp.boatCount} 艘龙舟, ${pp.totalParticipants} 名参赛人员\n\n`;

  output += "  救援配置:\n";
  output += `    救援船 ${pp.rescueBoats} 艘, 安全员 ${pp.safetyOfficers} 名\n\n`;

  output += "  观众配置:\n";
  output += `    儿童区 ${ap.childAreaCount} 处, 老人通道 ${ap.elderlyPassageCount || 0} 条, 靠岸点 ${ap.dockingPoints} 个, 最大密度 ${ap.maxDensity} 人/㎡\n\n`;

  output += "=".repeat(70) + "\n";
  output += "  评估结果仅供参考，请结合实际情况综合判断\n";
  output += "=".repeat(70) + "\n";

  return output;
}

function main() {
  const options = parseArgs();

  if (options.help) {
    printHelp();
    process.exit(0);
  }

  if (options.listScenarios) {
    listScenarios();
    process.exit(0);
  }

  let scenario = loadScenario(options);
  if (!scenario) {
    process.exit(1);
  }

  scenario = applyOverrides(scenario, options.overrides);

  const validation = validateAllData(
    scenario.timeSlots,
    scenario.channelParams,
    scenario.personnelParams,
    scenario.audienceParams,
    scenario.restrictedAreas || [],
  );

  if (!validation.valid) {
    console.error("\n❌ 数据校验失败:\n");
    validation.errors.forEach((e) => console.error(`  • ${e}`));
    if (validation.warnings.length > 0) {
      console.error("\n  警告:");
      validation.warnings.forEach((w) => console.error(`  • ${w}`));
    }
    process.exit(1);
  }

  if (validation.warnings.length > 0) {
    console.log("\n⚠️  数据警告:");
    validation.warnings.forEach((w) => console.log(`  • ${w}`));
  }

  console.log("\n正在执行评估...");
  const qualityTaggedSlots = applyQualitiesToSlots(
    scenario.timeSlots,
    validation.allSlotQualities,
  );
  const report = generateReport(
    qualityTaggedSlots,
    scenario.channelParams,
    scenario.personnelParams,
    scenario.audienceParams,
    scenario.restrictedAreas || [],
    validation.allDetailedAnomalies,
  );

  const formattedReport = formatReport(report, scenario);

  if (options.output) {
    const outputPath = resolve(options.output);
    const outputData = {
      scenario,
      report,
      generatedAt: new Date().toISOString(),
    };
    writeFileSync(outputPath, JSON.stringify(outputData, null, 2), "utf-8");
    console.log(`\n✓ 评估报告已输出到: ${outputPath}`);
    console.log(formattedReport);
  } else {
    console.log(formattedReport);
  }
}

main();
