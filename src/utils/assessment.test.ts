import { describe, it, expect } from "vitest";
import { generateReport } from "./assessment";
import type {
  AssessmentReport,
  RiskLevel,
  ScenarioData,
} from "../types";
import {
  stableScenario,
  risingScenario,
  crowdedScenario,
} from "../data/scenarios";

import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function loadTestScenario(filename: string): ScenarioData {
  const filePath = resolve(__dirname, "../../scenarios", filename);
  const content = readFileSync(filePath, "utf-8");
  return JSON.parse(content) as ScenarioData;
}

const rescueShortageScenario = loadTestScenario("rescue_shortage.json");
const missingDataScenario = loadTestScenario("missing_data.json");

type TestScenario = {
  name: string;
  description: string;
  scenario: ScenarioData;
  expected: {
    minRiskLevel: RiskLevel;
    maxRiskLevel: RiskLevel;
    hasSafeWindow: boolean;
    restrictedAreaKeywords: string[];
    summaryKeywords: string[];
    rescueDeficit?: number;
    dataQualityRating?: string;
  };
};

const testScenarios: TestScenario[] = [
  {
    name: "平稳水位",
    description: "水位稳定、天气晴好、观众有序的理想场景",
    scenario: stableScenario,
    expected: {
      minRiskLevel: "safe",
      maxRiskLevel: "caution",
      hasSafeWindow: true,
      restrictedAreaKeywords: ["浅滩", "搁浅"],
      summaryKeywords: ["建议优先选择", "安全", "各维度风险可控"],
      rescueDeficit: 0,
      dataQualityRating: "excellent",
    },
  },
  {
    name: "雨后上涨",
    description: "连续降雨后水位上涨、流速加快的风险场景",
    scenario: risingScenario as ScenarioData,
    expected: {
      minRiskLevel: "safe",
      maxRiskLevel: "warning",
      hasSafeWindow: true,
      restrictedAreaKeywords: ["湍急", "水位上涨"],
      summaryKeywords: ["水流湍急", "水位上涨", "救援船缺口", "增配"],
      rescueDeficit: 1,
      dataQualityRating: "excellent",
    },
  },
  {
    name: "观众过密",
    description: "节假日观众暴增、岸边拥挤的高风险场景",
    scenario: crowdedScenario as ScenarioData,
    expected: {
      minRiskLevel: "safe",
      maxRiskLevel: "warning",
      hasSafeWindow: true,
      restrictedAreaKeywords: ["拥挤", "隔离带"],
      summaryKeywords: ["观众过密", "限流", "围栏", "观众密度"],
      rescueDeficit: 1,
      dataQualityRating: "excellent",
    },
  },
  {
    name: "救援船不足",
    description: "长航道但救援船配置严重不足的高风险场景",
    scenario: rescueShortageScenario as ScenarioData,
    expected: {
      minRiskLevel: "safe",
      maxRiskLevel: "warning",
      hasSafeWindow: true,
      restrictedAreaKeywords: ["救援", "远端"],
      summaryKeywords: ["救援船缺口", "增配", "安全员配置不足"],
      rescueDeficit: 4,
      dataQualityRating: "excellent",
    },
  },
  {
    name: "缺测数据",
    description: "关键监测数据缺失、数据质量不可靠的场景",
    scenario: missingDataScenario as ScenarioData,
    expected: {
      minRiskLevel: "safe",
      maxRiskLevel: "warning",
      hasSafeWindow: true,
      restrictedAreaKeywords: ["数据盲区", "监测设备故障"],
      summaryKeywords: ["数据质量", "缺失", "保守高风险", "人工复核", "保守估算", "数据异常"],
      rescueDeficit: 0,
      dataQualityRating: "critical",
    },
  },
];

const RISK_LEVEL_ORDER: Record<RiskLevel, number> = {
  safe: 0,
  caution: 1,
  warning: 2,
  danger: 3,
};

function riskLevelAtLeast(actual: RiskLevel, minimum: RiskLevel): boolean {
  return RISK_LEVEL_ORDER[actual] >= RISK_LEVEL_ORDER[minimum];
}

function riskLevelAtMost(actual: RiskLevel, maximum: RiskLevel): boolean {
  return RISK_LEVEL_ORDER[actual] <= RISK_LEVEL_ORDER[maximum];
}

function runAssessment(scenario: ScenarioData): AssessmentReport {
  const timeSlots = scenario.timeSlots.map((slot) => ({ ...slot }));
  const channelParams = { ...scenario.channelParams };
  const personnelParams = { ...scenario.personnelParams };
  const audienceParams = { ...scenario.audienceParams };
  const restrictedAreas = (scenario.restrictedAreas || []).map((a) => ({
    ...a,
  }));

  return generateReport(
    timeSlots,
    channelParams,
    personnelParams,
    audienceParams,
    restrictedAreas,
    [],
  );
}

describe("水位评估测试", () => {
  describe("风险等级一致性", () => {
    testScenarios.forEach((ts) => {
      it(`${ts.name}: 所有时段风险等级在预期范围内 [${ts.expected.minRiskLevel}-${ts.expected.maxRiskLevel}]`, () => {
        const report = runAssessment(ts.scenario);

        expect(report.timeSlotAssessments.length).toBeGreaterThan(0);

        report.timeSlotAssessments.forEach((assessment) => {
          expect(
            riskLevelAtLeast(assessment.riskLevel, ts.expected.minRiskLevel),
            `时段 ${assessment.timeSlot} 风险等级 ${assessment.riskLevel} 低于预期最小值 ${ts.expected.minRiskLevel}`,
          ).toBe(true);
          expect(
            riskLevelAtMost(assessment.riskLevel, ts.expected.maxRiskLevel),
            `时段 ${assessment.timeSlot} 风险等级 ${assessment.riskLevel} 高于预期最大值 ${ts.expected.maxRiskLevel}`,
          ).toBe(true);
        });
      });
    });
  });

  describe("建议开赛窗口", () => {
    testScenarios.forEach((ts) => {
      it(`${ts.name}: 建议开赛窗口与最低风险时段一致`, () => {
        const report = runAssessment(ts.scenario);

        if (ts.expected.hasSafeWindow) {
          expect(report.suggestedStartTime).not.toBe(
            "无安全时段，建议改期",
          );

          const suggestedSlot = report.timeSlotAssessments.find(
            (a) => a.timeSlot === report.suggestedStartTime,
          );
          expect(suggestedSlot).toBeDefined();

          const minScore = Math.min(
            ...report.timeSlotAssessments.map((a) => a.overallScore),
          );
          expect(suggestedSlot!.overallScore).toBeCloseTo(minScore, 0);
          expect(
            riskLevelAtMost(suggestedSlot!.riskLevel, "caution"),
          ).toBe(true);
        } else {
          const hasDanger = report.timeSlotAssessments.some(
            (a) => a.riskLevel === "danger",
          );
          expect(hasDanger || report.suggestedStartTime === "无安全时段，建议改期").toBe(true);
        }
      });
    });
  });

  describe("禁入提示", () => {
    testScenarios.forEach((ts) => {
      it(`${ts.name}: 禁入区域与风险场景匹配`, () => {
        const report = runAssessment(ts.scenario);

        expect(report.restrictedAreas.length).toBeGreaterThan(0);

        const allRestrictedText = report.restrictedAreas.join(" ");
        ts.expected.restrictedAreaKeywords.forEach((keyword) => {
          expect(allRestrictedText).toContain(keyword);
        });

        const hasDangerSlots = report.timeSlotAssessments.some(
          (a) => a.riskLevel === "danger",
        );
        if (hasDangerSlots) {
          const hasTimeRestriction = report.restrictedAreas.some((r) =>
            r.includes("禁航"),
          );
          expect(hasTimeRestriction).toBe(true);
        }

        report.timeSlotAssessments.forEach((assessment) => {
          if (assessment.riskLevel === "danger") {
            const dangerRestriction = report.restrictedAreas.some((r) =>
              r.includes(assessment.timeSlot),
            );
            expect(dangerRestriction).toBe(true);
          }
        });

        const hasHighAudienceRisk = report.timeSlotAssessments.some(
          (a) => a.dimensions.audience >= 75,
        );
        if (hasHighAudienceRisk) {
          const hasCrowdRestriction = report.restrictedAreas.some((r) =>
            r.includes("临时禁入带"),
          );
          expect(hasCrowdRestriction).toBe(true);
        }
      });
    });
  });

  describe("报告摘要", () => {
    testScenarios.forEach((ts) => {
      it(`${ts.name}: 报告摘要与风险等级一致`, () => {
        const report = runAssessment(ts.scenario);

        const allRecContent = report.recommendations
          .map((r) => r.content)
          .join(" ");
        const allFactors = report.timeSlotAssessments
          .flatMap((a) => a.specialFactors)
          .join(" ");
        const fullReportText = allRecContent + " " + allFactors;

        ts.expected.summaryKeywords.forEach((keyword) => {
          expect(fullReportText).toContain(keyword);
        });

        const hasHighRisk = report.timeSlotAssessments.some(
          (a) =>
            a.riskLevel === "warning" || a.riskLevel === "danger",
        );
        if (hasHighRisk) {
          const hasHighPriorityRec = report.recommendations.some(
            (r) => r.priority === "high",
          );
          expect(hasHighPriorityRec).toBe(true);
        }
      });
    });
  });

  describe("跨字段一致性校验", () => {
    testScenarios.forEach((ts) => {
      it(`${ts.name}: 风险评分、等级、建议三者互相匹配`, () => {
        const report = runAssessment(ts.scenario);

        report.timeSlotAssessments.forEach((assessment) => {
          const score = assessment.overallScore;
          const level = assessment.riskLevel;

          if (level === "safe") {
            expect(score).toBeLessThanOrEqual(25);
          } else if (level === "caution") {
            expect(score).toBeGreaterThan(25);
            expect(score).toBeLessThanOrEqual(50);
          } else if (level === "warning") {
            expect(score).toBeGreaterThan(50);
            expect(score).toBeLessThanOrEqual(75);
          } else if (level === "danger") {
            expect(score).toBeGreaterThan(75);
            expect(score).toBeLessThanOrEqual(100);
          }

          if (level === "danger") {
            const cancelRecs = report.recommendations.filter(
              (r) => r.category === "cancel",
            );
            expect(cancelRecs.length).toBeGreaterThan(0);
          }
        });
      });
    });
  });

  describe("救援船缺口", () => {
    testScenarios
      .filter((ts) => ts.expected.rescueDeficit !== undefined)
      .forEach((ts) => {
        it(`${ts.name}: 救援船缺口计算正确`, () => {
          const report = runAssessment(ts.scenario);

          expect(report.rescueGap.deficit).toBe(ts.expected.rescueDeficit);

          if (ts.expected.rescueDeficit! > 0) {
            const rescueRecs = report.recommendations.filter(
              (r) => r.category === "rescue",
            );
            expect(rescueRecs.length).toBeGreaterThan(0);
            rescueRecs.forEach((r) => {
              expect(r.content).toContain(
                `缺口 ${ts.expected.rescueDeficit} 艘`,
              );
            });
          }
        });
      });
  });

  describe("数据质量", () => {
    testScenarios
      .filter((ts) => ts.expected.dataQualityRating)
      .forEach((ts) => {
        it(`${ts.name}: 数据质量评级正确`, () => {
          const report = runAssessment(ts.scenario);

          expect(report.dataQualitySummary.overallRating).toBe(
            ts.expected.dataQualityRating,
          );

          if (ts.expected.dataQualityRating === "critical") {
            expect(report.dataQualitySummary.missingCount).toBeGreaterThan(0);

            const dataQualityRecs = report.recommendations.filter(
              (r) => r.relatedDimension === "data_quality",
            );
            expect(dataQualityRecs.length).toBeGreaterThan(0);
            expect(dataQualityRecs[0].priority).toBe("high");
          }

          if (ts.expected.dataQualityRating === "excellent") {
            expect(report.dataQualitySummary.missingCount).toBe(0);
            expect(report.dataQualitySummary.invalidCount).toBe(0);
            expect(report.dataQualitySummary.anomalyCount).toBe(0);
          }
        });
      });
  });

  describe("时段关联性", () => {
    it("雨后上涨: 水位持续上涨时段风险逐渐升高", () => {
      const report = runAssessment(risingScenario as ScenarioData);

      const morningSlots = report.timeSlotAssessments.filter((a) =>
        a.timeSlot.startsWith("0") || a.timeSlot.startsWith("10"),
      );

      if (morningSlots.length >= 2) {
        for (let i = 1; i < morningSlots.length; i++) {
          const prev = morningSlots[i - 1];
          const curr = morningSlots[i];
          expect(curr.overallScore).toBeGreaterThanOrEqual(prev.overallScore - 5);
        }
      }
    });

    it("平稳水位: 下午时段水位稳定，风险无显著上升", () => {
      const report = runAssessment(stableScenario);

      const scores = report.timeSlotAssessments.map((a) => a.overallScore);
      const maxDiff = Math.max(...scores) - Math.min(...scores);
      expect(maxDiff).toBeLessThan(20);
    });
  });

  describe("纯函数与隔离性", () => {
    it("多次评估相同输入产生相同输出（幂等性）", () => {
      const report1 = runAssessment(stableScenario);
      const report2 = runAssessment(stableScenario);

      expect(report1.suggestedStartTime).toBe(report2.suggestedStartTime);
      expect(report1.timeSlotAssessments.map((a) => a.overallScore)).toEqual(
        report2.timeSlotAssessments.map((a) => a.overallScore),
      );
      expect(report1.restrictedAreas).toEqual(report2.restrictedAreas);
    });

    it("评估不修改原始输入数据（无副作用）", () => {
      const originalSlots = JSON.parse(
        JSON.stringify(stableScenario.timeSlots),
      );
      const originalChannel = JSON.parse(
        JSON.stringify(stableScenario.channelParams),
      );

      runAssessment(stableScenario);

      expect(stableScenario.timeSlots).toEqual(originalSlots);
      expect(stableScenario.channelParams).toEqual(originalChannel);
    });
  });
});
