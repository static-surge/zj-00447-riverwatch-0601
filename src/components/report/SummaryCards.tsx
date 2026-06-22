import {
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  AlertCircle,
  Clock,
  Users,
  FileWarning,
  Ship,
  Baby,
  HeartHandshake,
  TimerReset,
  Ruler,
  Fence,
  OctagonX,
  Ship as ShipIcon,
  UserPlus,
  ListTodo,
} from "lucide-react";
import type {
  Recommendation,
  AreaCrowdAssessment,
  RescueGap,
  SectionAssessment,
  CrowdLevel,
} from "../../types";
import { RISK_LEVEL_CONFIG } from "../../types";

interface ReportSummary {
  suggestedStartTime: string;
  additionalSafetyOfficers: number;
  restrictedAreas: string[];
  dataAnomalies: string[];
  recommendations: Recommendation[];
  areaCrowdAssessments?: AreaCrowdAssessment[];
  rescueGap?: RescueGap;
  sectionAssessments?: SectionAssessment[];
  categorizedRecommendations?: {
    postpone: Recommendation[];
    shorten_channel: Recommendation[];
    add_fence: Recommendation[];
    cancel: Recommendation[];
    rescue: Recommendation[];
    personnel: Recommendation[];
    other: Recommendation[];
  };
}

interface SummaryCardsProps {
  summary: ReportSummary;
}

const crowdLevelConfig: Record<
  CrowdLevel,
  { color: string; bgColor: string; label: string }
> = {
  spacious: {
    color: "#27AE60",
    bgColor: "rgba(39, 174, 96, 0.1)",
    label: "宽松",
  },
  comfortable: {
    color: "#2ECC71",
    bgColor: "rgba(46, 204, 113, 0.1)",
    label: "舒适",
  },
  moderate: {
    color: "#F39C12",
    bgColor: "rgba(243, 156, 18, 0.1)",
    label: "适中",
  },
  crowded: {
    color: "#E67E22",
    bgColor: "rgba(230, 126, 34, 0.1)",
    label: "拥挤",
  },
  dangerous: {
    color: "#E74C3C",
    bgColor: "rgba(231, 76, 60, 0.1)",
    label: "危险",
  },
};

export function SummaryCards({ summary }: SummaryCardsProps) {
  const anomalyBgColor =
    summary.dataAnomalies.length > 0
      ? "rgba(231, 76, 60, 0.1)"
      : "rgba(39, 174, 96, 0.1)";
  const anomalyTextColor =
    summary.dataAnomalies.length > 0 ? "#E74C3C" : "#27AE60";

  const rescueGap = summary.rescueGap;
  const rescueDeficit = rescueGap?.deficit ?? 0;
  const rescueBgColor =
    rescueDeficit > 0 ? "rgba(231, 76, 60, 0.1)" : "rgba(39, 174, 96, 0.1)";
  const rescueTextColor = rescueDeficit > 0 ? "#E74C3C" : "#27AE60";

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
          <div
            className="p-3 rounded-xl"
            style={{ backgroundColor: rescueBgColor }}
          >
            <Ship className="w-6 h-6" style={{ color: rescueTextColor }} />
          </div>
          <div>
            <p className="text-sm text-gray-500">救援船缺口</p>
            <p className="text-lg font-bold" style={{ color: rescueTextColor }}>
              {rescueDeficit > 0 ? `缺 ${rescueDeficit} 艘` : "配置充足"}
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

const categoryConfig = {
  cancel: {
    label: "取消比赛建议",
    icon: OctagonX,
    color: "#E74C3C",
    bgColor: "rgba(231, 76, 60, 0.1)",
    borderColor: "rgba(231, 76, 60, 0.2)",
  },
  postpone: {
    label: "延期建议",
    icon: TimerReset,
    color: "#E67E22",
    bgColor: "rgba(230, 126, 34, 0.1)",
    borderColor: "rgba(230, 126, 34, 0.2)",
  },
  shorten_channel: {
    label: "缩短航道建议",
    icon: Ruler,
    color: "#8E44AD",
    bgColor: "rgba(142, 68, 173, 0.1)",
    borderColor: "rgba(142, 68, 173, 0.2)",
  },
  add_fence: {
    label: "增加围栏建议",
    icon: Fence,
    color: "#F39C12",
    bgColor: "rgba(243, 156, 18, 0.1)",
    borderColor: "rgba(243, 156, 18, 0.2)",
  },
  rescue: {
    label: "救援补充建议",
    icon: ShipIcon,
    color: "#2980B9",
    bgColor: "rgba(41, 128, 185, 0.1)",
    borderColor: "rgba(41, 128, 185, 0.2)",
  },
  personnel: {
    label: "人员配置建议",
    icon: UserPlus,
    color: "#27AE60",
    bgColor: "rgba(39, 174, 96, 0.1)",
    borderColor: "rgba(39, 174, 96, 0.2)",
  },
  other: {
    label: "其他建议",
    icon: ListTodo,
    color: "#7F8C8D",
    bgColor: "rgba(127, 140, 141, 0.1)",
    borderColor: "rgba(127, 140, 141, 0.2)",
  },
};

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

interface CategorizedRecommendationsProps {
  categorized: ReportSummary["categorizedRecommendations"];
  recommendations: Recommendation[];
}

export function CategorizedRecommendations({
  categorized,
  recommendations,
}: CategorizedRecommendationsProps) {
  if (!categorized) {
    return <RecommendationsList recommendations={recommendations} />;
  }

  const categoryOrder: Array<keyof typeof categorized> = [
    "cancel",
    "postpone",
    "shorten_channel",
    "add_fence",
    "rescue",
    "personnel",
    "other",
  ];

  const nonEmptyCategories = categoryOrder.filter(
    (cat) => categorized[cat] && categorized[cat].length > 0,
  );

  if (nonEmptyCategories.length === 0) {
    return null;
  }

  return (
    <div className="space-y-6">
      <h3 className="text-lg font-semibold text-deep-blue">分类安全建议</h3>
      {nonEmptyCategories.map((catKey, catIdx) => {
        const config = categoryConfig[catKey];
        const catRecs = categorized[catKey];
        const Icon = config.icon;
        return (
          <div
            key={catKey}
            className="rounded-xl border transition-all duration-300 hover:shadow-md animate-slide-up"
            style={{
              backgroundColor: config.bgColor,
              borderColor: config.borderColor,
              animationDelay: (catIdx * 80).toString() + "ms",
            }}
          >
            <div
              className="flex items-center gap-3 p-4 border-b"
              style={{ borderColor: config.borderColor }}
            >
              <div
                className="p-2 rounded-lg"
                style={{ backgroundColor: config.color + "15" }}
              >
                <Icon className="w-5 h-5" style={{ color: config.color }} />
              </div>
              <div>
                <h4 className="font-semibold" style={{ color: config.color }}>
                  {config.label}
                </h4>
                <p className="text-xs text-gray-500">
                  共 {catRecs.length} 条建议
                </p>
              </div>
            </div>
            <div className="p-4 space-y-3">
              {catRecs.map((rec, index) => {
                const pConfig = priorityConfig[rec.priority];
                const PIcon = pConfig.icon;
                return (
                  <div
                    key={index}
                    className="flex items-start gap-3 p-3 rounded-lg bg-white/70 backdrop-blur-sm border border-white/50"
                  >
                    <PIcon
                      className="w-4 h-4 flex-shrink-0 mt-0.5"
                      style={{ color: pConfig.color }}
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className="text-xs font-medium px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor: pConfig.bgColor,
                            color: pConfig.color,
                          }}
                        >
                          {pConfig.label}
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
      })}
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

interface AreaCrowdAssessmentsProps {
  assessments: AreaCrowdAssessment[];
}

export function AreaCrowdAssessmentsList({
  assessments,
}: AreaCrowdAssessmentsProps) {
  if (!assessments || assessments.length === 0) {
    return null;
  }

  const childAreas = assessments.filter((a) => a.areaType === "child");
  const elderlyAreas = assessments.filter((a) => a.areaType === "elderly");

  return (
    <div className="space-y-6">
      <h3 className="text-lg font-semibold text-deep-blue">
        儿童 & 老人 拥挤等级评估
      </h3>

      {childAreas.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-medium text-deep-blue">
            <Baby className="w-5 h-5 text-safety-green" />
            <span>儿童围观区（{childAreas.length} 处）</span>
          </div>
          <div className="space-y-3">
            {childAreas.map((area) => {
              const config = crowdLevelConfig[area.crowdLevel];
              return (
                <div
                  key={area.areaId}
                  className="rounded-xl border p-4 transition-all hover:shadow-sm"
                  style={{
                    backgroundColor: config.bgColor,
                    borderColor: config.color + "30",
                  }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium text-deep-blue">
                      {area.areaName}
                    </span>
                    <div className="flex items-center gap-2">
                      <div className="w-24 h-2 rounded-full bg-gray-200 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${area.densityScore}%`,
                            backgroundColor: config.color,
                          }}
                        />
                      </div>
                      <span
                        className="text-sm font-bold w-10 text-right"
                        style={{ color: config.color }}
                      >
                        {area.densityScore}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 mb-2">
                    <span
                      className="text-xs font-medium px-2 py-1 rounded-full"
                      style={{
                        backgroundColor: config.color + "20",
                        color: config.color,
                      }}
                    >
                      {config.label}
                    </span>
                  </div>
                  <p className="text-xs text-stone-gray">
                    💡 {area.recommendedAction}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {elderlyAreas.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-medium text-deep-blue">
            <HeartHandshake className="w-5 h-5 text-wave-blue" />
            <span>老人绿色通道（{elderlyAreas.length} 条）</span>
          </div>
          <div className="space-y-3">
            {elderlyAreas.map((area) => {
              const config = crowdLevelConfig[area.crowdLevel];
              return (
                <div
                  key={area.areaId}
                  className="rounded-xl border p-4 transition-all hover:shadow-sm"
                  style={{
                    backgroundColor: config.bgColor,
                    borderColor: config.color + "30",
                  }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium text-deep-blue">
                      {area.areaName}
                    </span>
                    <div className="flex items-center gap-2">
                      <div className="w-24 h-2 rounded-full bg-gray-200 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${area.densityScore}%`,
                            backgroundColor: config.color,
                          }}
                        />
                      </div>
                      <span
                        className="text-sm font-bold w-10 text-right"
                        style={{ color: config.color }}
                      >
                        {area.densityScore}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 mb-2">
                    <span
                      className="text-xs font-medium px-2 py-1 rounded-full"
                      style={{
                        backgroundColor: config.color + "20",
                        color: config.color,
                      }}
                    >
                      {config.label}
                    </span>
                  </div>
                  <p className="text-xs text-stone-gray">
                    💡 {area.recommendedAction}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface RescueGapCardProps {
  rescueGap: RescueGap;
}

export function RescueGapCard({ rescueGap }: RescueGapCardProps) {
  const hasDeficit = rescueGap.deficit > 0;

  return (
    <div className="space-y-3">
      <h3 className="text-lg font-semibold text-deep-blue">救援船配置缺口</h3>
      <div
        className={`rounded-xl p-5 border ${
          hasDeficit
            ? "bg-danger-red/5 border-danger-red/20"
            : "bg-safety-green/5 border-safety-green/20"
        }`}
      >
        <div className="grid grid-cols-3 gap-4 mb-4">
          <div className="text-center">
            <p className="text-xs text-gray-500 mb-1">总需求</p>
            <p className="text-2xl font-bold text-deep-blue">
              {rescueGap.required}
              <span className="text-sm font-normal ml-1">艘</span>
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-gray-500 mb-1">现有</p>
            <p className="text-2xl font-bold text-deep-blue">
              {rescueGap.available}
              <span className="text-sm font-normal ml-1">艘</span>
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-gray-500 mb-1">缺口</p>
            <p
              className={`text-2xl font-bold ${
                hasDeficit ? "text-danger-red" : "text-safety-green"
              }`}
            >
              {hasDeficit ? rescueGap.deficit : 0}
              <span className="text-sm font-normal ml-1">艘</span>
            </p>
          </div>
        </div>

        {rescueGap.perSectionGaps.length > 0 && (
          <div className="pt-4 border-t border-gray-200/50 space-y-2">
            <p className="text-sm font-medium text-stone-gray mb-3">
              分河段配置详情：
            </p>
            {rescueGap.perSectionGaps.map((gap, idx) => {
              const sectionHasGap = gap.deficit > 0;
              return (
                <div
                  key={idx}
                  className="flex items-center justify-between text-sm p-2 rounded-lg bg-white/60"
                >
                  <span className="text-deep-blue font-medium">
                    {gap.sectionName}
                  </span>
                  <div className="flex items-center gap-4">
                    <span className="text-gray-500">
                      需{" "}
                      <strong className="text-deep-blue">{gap.required}</strong>{" "}
                      艘
                    </span>
                    <span className="text-gray-500">
                      配{" "}
                      <strong className="text-deep-blue">
                        {gap.available}
                      </strong>{" "}
                      艘
                    </span>
                    {sectionHasGap ? (
                      <span className="px-2 py-0.5 rounded-full bg-danger-red/10 text-danger-red text-xs font-medium">
                        缺 {gap.deficit} 艘
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-safety-green/10 text-safety-green text-xs font-medium">
                        充足
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

interface SectionTimeWindowsProps {
  sectionAssessments: SectionAssessment[];
}

export function SectionTimeWindows({
  sectionAssessments,
}: SectionTimeWindowsProps) {
  if (!sectionAssessments || sectionAssessments.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-deep-blue">
        分河段可开赛时间窗口
      </h3>
      <div className="space-y-4">
        {sectionAssessments.map((sec) => {
          const section = sec.section;
          return (
            <div
              key={section.id}
              className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden"
            >
              <div className="bg-gradient-to-r from-wave-blue/10 to-deep-blue/10 p-4 border-b border-gray-100">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-semibold text-deep-blue">
                      {section.name}
                    </h4>
                    <p className="text-xs text-gray-500">
                      航道里程: {section.startMeter}m - {section.endMeter}m
                      {section.notes ? ` · ${section.notes}` : ""}
                    </p>
                  </div>
                  <div className="text-xs text-gray-500 text-right">
                    <div>宽×{section.widthMultiplier.toFixed(2)}</div>
                    <div>深×{section.depthMultiplier.toFixed(2)}</div>
                    <div>流×{section.flowMultiplier.toFixed(2)}</div>
                  </div>
                </div>
              </div>
              <div className="p-4">
                {sec.availableTimeWindows.length > 0 ? (
                  <div className="space-y-2">
                    {sec.availableTimeWindows.map((tw, idx) => {
                      const riskConfig = RISK_LEVEL_CONFIG[tw.riskLevel];
                      return (
                        <div
                          key={idx}
                          className="flex items-start gap-3 p-3 rounded-lg transition-all hover:bg-gray-50"
                          style={{
                            backgroundColor: riskConfig.bgColor,
                            borderLeft: `4px solid ${riskConfig.color}`,
                          }}
                        >
                          <div className="flex-shrink-0">
                            <span className="text-sm font-bold text-deep-blue">
                              {tw.startTime}-{tw.endTime}
                            </span>
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span
                                className="text-xs px-2 py-0.5 rounded-full font-medium"
                                style={{
                                  backgroundColor: riskConfig.color,
                                  color: "white",
                                }}
                              >
                                {riskConfig.label}
                              </span>
                              <span className="text-xs text-gray-500">
                                评分: {tw.overallScore}/100
                              </span>
                            </div>
                            {tw.conditions.length > 0 && (
                              <ul className="space-y-0.5">
                                {tw.conditions.map((c, ci) => (
                                  <li
                                    key={ci}
                                    className="text-xs text-gray-500 flex items-start gap-1"
                                  >
                                    <span>•</span>
                                    {c}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex items-center gap-3 p-4 rounded-lg bg-danger-red/5 text-danger-red">
                    <OctagonX className="w-5 h-5 flex-shrink-0" />
                    <div>
                      <p className="font-medium text-sm">无安全开赛时段</p>
                      <p className="text-xs opacity-80">
                        建议取消该河段比赛或延期举办
                      </p>
                    </div>
                  </div>
                )}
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
