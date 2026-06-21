import type { RiskAssessment, RiskDimensionScores } from "../../types";
import { RISK_LEVEL_CONFIG, DIMENSION_LABELS } from "../../types";
import RiskGauge from "../common/RiskGauge";

interface TimeSlotHeatmapProps {
  assessments: RiskAssessment[];
}

export default function TimeSlotHeatmap({ assessments }: TimeSlotHeatmapProps) {
  return (
    <div className="space-y-3">
      <h4 className="text-sm font-semibold text-stone-gray">
        逐时段风险热力图
      </h4>
      <div className="flex flex-wrap gap-2">
        {assessments.map((assessment) => {
          const config = RISK_LEVEL_CONFIG[assessment.riskLevel];
          return (
            <div key={assessment.timeSlot} className="group relative">
              <div
                className="px-4 py-3 rounded-lg cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-lg min-w-[100px] text-center"
                style={{ backgroundColor: config.bgColor }}
              >
                <div className="text-xs text-gray-500 mb-1">
                  {assessment.timeSlot}
                </div>
                <div
                  className="text-lg font-bold"
                  style={{ color: config.color }}
                >
                  {assessment.overallScore.toFixed(1)}
                </div>
                <div
                  className="text-xs font-medium"
                  style={{ color: config.color }}
                >
                  {config.label}
                </div>
              </div>
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-stone-gray text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-10">
                水文:{assessment.dimensions.hydrology.toFixed(0)}
                气象:{assessment.dimensions.weather.toFixed(0)}
                航道:{assessment.dimensions.channel.toFixed(0)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface DimensionChartProps {
  dimensions: RiskDimensionScores;
}

export function DimensionChart({ dimensions }: DimensionChartProps) {
  const dimensionKeys = Object.keys(dimensions) as Array<
    keyof RiskDimensionScores
  >;
  const maxBarWidth = 200;

  return (
    <div className="space-y-3">
      <h4 className="text-sm font-semibold text-stone-gray">各维度风险评分</h4>
      <div className="space-y-2">
        {dimensionKeys.map((key) => {
          const score = dimensions[key];
          const width = (score / 100) * maxBarWidth;
          let barColor = "#27AE60";
          if (score > 75) barColor = "#E74C3C";
          else if (score > 50) barColor = "#E67E22";
          else if (score > 25) barColor = "#F39C12";

          return (
            <div key={key} className="flex items-center gap-3">
              <span className="text-sm text-stone-gray w-20 flex-shrink-0">
                {DIMENSION_LABELS[key]}
              </span>
              <div className="flex-1 h-6 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700 ease-out"
                  style={{ width: `${width}px`, backgroundColor: barColor }}
                />
              </div>
              <span
                className="text-sm font-semibold w-12 text-right"
                style={{ color: barColor }}
              >
                {score.toFixed(0)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface AssessmentOverviewProps {
  assessment: RiskAssessment;
}

export function AssessmentOverview({ assessment }: AssessmentOverviewProps) {
  return (
    <div className="bg-gradient-to-br from-deep-blue/5 to-wave-blue/5 rounded-2xl p-6 space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-xl font-bold text-deep-blue">
            {assessment.timeSlot}
          </h3>
          <p className="text-sm text-stone-gray mt-1">综合风险评估</p>
        </div>
        <RiskGauge
          score={assessment.overallScore}
          riskLevel={assessment.riskLevel}
          size="md"
        />
      </div>

      {assessment.specialFactors.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-stone-gray">
            特殊风险因素
          </h4>
          <div className="flex flex-wrap gap-2">
            {assessment.specialFactors.map((factor, index) => (
              <span
                key={index}
                className="inline-flex items-center px-3 py-1.5 bg-caution-yellow/10 text-caution-yellow text-xs rounded-full"
              >
                ⚠️ {factor}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
