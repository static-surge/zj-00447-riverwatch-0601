import {
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  AlertCircle,
  Clock,
  Users,
  Ban,
  FileWarning,
} from "lucide-react";
import type { Recommendation } from "../../types";

interface ReportSummary {
  suggestedStartTime: string;
  additionalSafetyOfficers: number;
  restrictedAreas: string[];
  dataAnomalies: string[];
  recommendations: Recommendation[];
}

interface SummaryCardsProps {
  summary: ReportSummary;
}

const priorityConfig = {
  high: {
    color: "#E74C3C",
    bgColor: "rgba(231, 76, 60, 0.1)",
    label: "高优先级",
    icon: AlertTriangle,
  },
  medium: {
    color: "#F39C12",
    bgColor: "rgba(243, 156, 18, 0.1)",
    label: "中优先级",
    icon: AlertCircle,
  },
  low: {
    color: "#27AE60",
    bgColor: "rgba(39, 174, 96, 0.1)",
    label: "低优先级",
    icon: ShieldCheck,
  },
};

export function SummaryCards({ summary }: SummaryCardsProps) {
  const anomalyBgColor =
    summary.dataAnomalies.length > 0
      ? "rgba(231, 76, 60, 0.1)"
      : "rgba(39, 174, 96, 0.1)";
  const anomalyTextColor =
    summary.dataAnomalies.length > 0 ? "#E74C3C" : "#27AE60";

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-start gap-3">
          <div className="p-3 bg-wave-blue/10 rounded-xl">
            <Clock className="w-6 h-6 text-wave-blue" />
          </div>
          <div>
            <p className="text-sm text-gray-500">建议开赛时间</p>
            <p className="text-lg font-bold text-deep-blue">
              {summary.suggestedStartTime}
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-start gap-3">
          <div className="p-3 bg-caution-yellow/10 rounded-xl">
            <Users className="w-6 h-6 text-caution-yellow" />
          </div>
          <div>
            <p className="text-sm text-gray-500">需增派安全员</p>
            <p className="text-lg font-bold text-deep-blue">
              {summary.additionalSafetyOfficers} 人
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-start gap-3">
          <div className="p-3 bg-danger-red/10 rounded-xl">
            <Ban className="w-6 h-6 text-danger-red" />
          </div>
          <div>
            <p className="text-sm text-gray-500">禁入区域</p>
            <p className="text-lg font-bold text-deep-blue">
              {summary.restrictedAreas.length} 处
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-start gap-3">
          <div
            className="p-3 rounded-xl"
            style={{ backgroundColor: anomalyBgColor }}
          >
            <AlertCircle
              className="w-6 h-6"
              style={{ color: anomalyTextColor }}
            />
          </div>
          <div>
            <p className="text-sm text-gray-500">数据异常</p>
            <p
              className="text-lg font-bold"
              style={{ color: anomalyTextColor }}
            >
              {summary.dataAnomalies.length} 项
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

interface RecommendationsListProps {
  recommendations: Recommendation[];
}

export function RecommendationsList({
  recommendations,
}: RecommendationsListProps) {
  const sortedRecommendations = [...recommendations].sort((a, b) => {
    const order = { high: 0, medium: 1, low: 2 };
    return order[a.priority] - order[b.priority];
  });

  return (
    <div className="space-y-3">
      <h3 className="text-lg font-semibold text-deep-blue">安全建议</h3>
      <div className="space-y-3">
        {sortedRecommendations.map((rec, index) => {
          const config = priorityConfig[rec.priority];
          const Icon = config.icon;
          const borderColor = config.color + "20";
          const animDelay = (index * 100).toString() + "ms";
          return (
            <div
              key={index}
              className="flex items-start gap-3 p-4 rounded-xl border transition-all duration-300 hover:shadow-md animate-slide-up"
              style={{
                backgroundColor: config.bgColor,
                borderColor: borderColor,
                animationDelay: animDelay,
              }}
            >
              <div className="flex-shrink-0 mt-0.5">
                <Icon className="w-5 h-5" style={{ color: config.color }} />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="text-xs font-medium px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: config.bgColor,
                      color: config.color,
                    }}
                  >
                    {config.label}
                  </span>
                </div>
                <p className="text-sm text-stone-gray">{rec.content}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface RestrictedAreasListProps {
  areas: string[];
}

export function RestrictedAreasList({ areas }: RestrictedAreasListProps) {
  if (areas.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      <h3 className="text-lg font-semibold text-deep-blue">禁入区域</h3>
      <div className="bg-danger-red/5 rounded-xl p-4 border border-danger-red/20">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-danger-red flex-shrink-0 mt-0.5" />
          <div>
            <ul className="space-y-2">
              {areas.map((area, index) => (
                <li
                  key={index}
                  className="text-sm text-stone-gray flex items-center gap-2"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-danger-red" />
                  {area}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

interface DataAnomaliesListProps {
  anomalies: string[];
}

export function DataAnomaliesList({ anomalies }: DataAnomaliesListProps) {
  if (anomalies.length === 0) {
    return (
      <div className="space-y-3">
        <h3 className="text-lg font-semibold text-deep-blue">数据质量</h3>
        <div className="bg-safety-green/5 rounded-xl p-4 border border-safety-green/20">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-safety-green" />
            <p className="text-sm text-stone-gray">
              所有数据正常，无需人工复核
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <h3 className="text-lg font-semibold text-deep-blue">
        数据异常（需人工复核）
      </h3>
      <div className="bg-danger-red/5 rounded-xl p-4 border border-danger-red/20">
        <div className="flex items-start gap-3">
          <FileWarning className="w-5 h-5 text-danger-red flex-shrink-0 mt-0.5 animate-pulse" />
          <div>
            <p className="text-sm font-medium text-danger-red mb-3">
              发现 {anomalies.length} 项数据异常，请人工复核后再评估：
            </p>
            <ul className="space-y-2">
              {anomalies.map((anomaly, index) => (
                <li
                  key={index}
                  className="text-sm text-stone-gray flex items-center gap-2"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-danger-red animate-pulse" />
                  {anomaly}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
