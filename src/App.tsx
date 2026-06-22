import { useState, useCallback } from "react";
import { Waves, RotateCcw, PlayCircle, Download, Info } from "lucide-react";
import type {
  TimeSlotData,
  ChannelParams,
  PersonnelParams,
  AudienceParams,
  AssessmentReport,
  ScenarioType,
} from "./types";
import {
  stableScenario,
  risingScenario,
  crowdedScenario,
} from "./data/scenarios";
import { generateReport } from "./utils/assessment";
import {
  validateAllData,
  applyQualitiesToSlots,
  type ValidationResult,
} from "./utils/validator";
import TimeSlotForm from "./components/form/TimeSlotForm";
import {
  ChannelForm,
  PersonnelForm,
  AudienceForm,
} from "./components/form/ParamsForms";
import ScenarioSelector from "./components/common/ScenarioSelector";
import { RiskLegend } from "./components/common/RiskGauge";
import TimeSlotHeatmap, {
  DimensionChart,
  AssessmentOverview,
} from "./components/report/HeatmapChart";
import {
  SummaryCards,
  RestrictedAreasList,
  DataAnomaliesList,
  CategorizedRecommendations,
  AreaCrowdAssessmentsList,
  RescueGapCard,
  SectionTimeWindows,
} from "./components/report/SummaryCards";

function App() {
  const [timeSlots, setTimeSlots] = useState<TimeSlotData[]>(
    stableScenario.timeSlots,
  );
  const [channelParams, setChannelParams] = useState<ChannelParams>(
    stableScenario.channelParams,
  );
  const [personnelParams, setPersonnelParams] = useState<PersonnelParams>(
    stableScenario.personnelParams,
  );
  const [audienceParams, setAudienceParams] = useState<AudienceParams>(
    stableScenario.audienceParams,
  );
  const [report, setReport] = useState<AssessmentReport | null>(null);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [currentScenario, setCurrentScenario] = useState<ScenarioType | null>(
    "stable",
  );
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string | null>(null);

  const handleScenarioSelect = useCallback((scenarioType: ScenarioType) => {
    const scenario = {
      stable: stableScenario,
      rising: risingScenario,
      crowded: crowdedScenario,
    }[scenarioType];
    setTimeSlots([...scenario.timeSlots]);
    setChannelParams({ ...scenario.channelParams });
    setPersonnelParams({ ...scenario.personnelParams });
    setAudienceParams({ ...scenario.audienceParams });
    setCurrentScenario(scenarioType);
    setReport(null);
    setValidation(null);
    setSelectedTimeSlot(null);
  }, []);

  const handleEvaluate = useCallback(() => {
    const validationResult = validateAllData(
      timeSlots,
      channelParams,
      personnelParams,
      audienceParams,
      [],
    );
    setValidation(validationResult);

    setIsEvaluating(true);

    setTimeout(() => {
      const qualityTaggedSlots = applyQualitiesToSlots(
        timeSlots,
        validationResult.allSlotQualities,
      );
      const reportResult = generateReport(
        qualityTaggedSlots,
        channelParams,
        personnelParams,
        audienceParams,
        [],
        validationResult.allDetailedAnomalies,
      );
      setReport(reportResult);
      setIsEvaluating(false);
      if (reportResult.timeSlotAssessments.length > 0) {
        setSelectedTimeSlot(reportResult.timeSlotAssessments[0].timeSlot);
      }
    }, 800);
  }, [timeSlots, channelParams, personnelParams, audienceParams]);

  const handleReset = useCallback(() => {
    setTimeSlots([...stableScenario.timeSlots]);
    setChannelParams({ ...stableScenario.channelParams });
    setPersonnelParams({ ...stableScenario.personnelParams });
    setAudienceParams({ ...stableScenario.audienceParams });
    setReport(null);
    setValidation(null);
    setCurrentScenario("stable");
    setSelectedTimeSlot(null);
  }, []);

  const selectedAssessment = report?.timeSlotAssessments.find(
    (a) => a.timeSlot === selectedTimeSlot,
  );

  return (
    <div className="min-h-screen water-wave-bg relative overflow-hidden">
      <div className="decorative-wave" />

      <header className="bg-white/80 backdrop-blur-md border-b border-gray-100 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gradient-to-br from-deep-blue to-wave-blue rounded-xl shadow-lg">
                <Waves className="w-8 h-8 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-display gradient-text">
                  旴江龙舟安全评估
                </h1>
                <p className="text-xs text-stone-gray">
                  水文气象 · 航道适配 · 人员安全 · 综合评估
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden md:flex items-center gap-2 text-sm text-stone-gray">
                <Info className="w-4 h-4" />
                <span>本地计算，数据不上传</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="mb-6">
          <ScenarioSelector
            currentScenario={currentScenario}
            onSelect={handleScenarioSelect}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 card-hover">
              <TimeSlotForm timeSlots={timeSlots} onChange={setTimeSlots} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 card-hover">
                <ChannelForm
                  params={channelParams}
                  onChange={setChannelParams}
                />
              </div>
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 card-hover">
                <PersonnelForm
                  params={personnelParams}
                  onChange={setPersonnelParams}
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 card-hover">
              <AudienceForm
                params={audienceParams}
                onChange={setAudienceParams}
              />
            </div>

            {validation && (
              <div className="space-y-3">
                {validation.errors.length > 0 && (
                  <div className="bg-danger-red/5 border border-danger-red/20 rounded-xl p-4">
                    <h4 className="text-sm font-semibold text-danger-red mb-2">
                      ❌ 数据错误
                    </h4>
                    <ul className="space-y-1">
                      {validation.errors.map((error, i) => (
                        <li
                          key={i}
                          className="text-sm text-stone-gray flex items-start gap-2"
                        >
                          <span className="text-danger-red">•</span>
                          {error}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {validation.warnings.length > 0 && (
                  <div className="bg-caution-yellow/5 border border-caution-yellow/20 rounded-xl p-4">
                    <h4 className="text-sm font-semibold text-caution-yellow mb-2">
                      ⚠️ 数据警告
                    </h4>
                    <ul className="space-y-1">
                      {validation.warnings.map((warning, i) => (
                        <li
                          key={i}
                          className="text-sm text-stone-gray flex items-start gap-2"
                        >
                          <span className="text-caution-yellow">•</span>
                          {warning}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-center gap-4 py-4">
              <button
                onClick={handleReset}
                className="inline-flex items-center gap-2 px-6 py-3 bg-gray-100 text-stone-gray rounded-xl hover:bg-gray-200 transition-all font-medium"
              >
                <RotateCcw className="w-5 h-5" />
                重置数据
              </button>
              <button
                onClick={handleEvaluate}
                disabled={isEvaluating}
                className="inline-flex items-center gap-2 px-8 py-3 bg-gradient-to-r from-deep-blue to-wave-blue text-white rounded-xl hover:shadow-lg hover:scale-105 transition-all font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isEvaluating ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    评估中...
                  </>
                ) : (
                  <>
                    <PlayCircle className="w-5 h-5" />
                    开始评估
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            {report ? (
              <div className="space-y-6 animate-fade-in">
                <SummaryCards
                  summary={{
                    suggestedStartTime: report.suggestedStartTime,
                    additionalSafetyOfficers: report.additionalSafetyOfficers,
                    restrictedAreas: report.restrictedAreas,
                    dataAnomalies: report.dataAnomalies,
                    recommendations: report.recommendations,
                    areaCrowdAssessments: report.areaCrowdAssessments,
                    rescueGap: report.rescueGap,
                    sectionAssessments: report.sectionAssessments,
                    categorizedRecommendations:
                      report.categorizedRecommendations,
                  }}
                />

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                  <SectionTimeWindows
                    sectionAssessments={report.sectionAssessments || []}
                  />
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                  <TimeSlotHeatmap assessments={report.timeSlotAssessments} />
                  <div className="mt-4 pt-4 border-t border-gray-100">
                    <RiskLegend />
                  </div>
                </div>

                {selectedAssessment && (
                  <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                    <div className="flex items-center gap-2 mb-4">
                      <label className="text-sm font-medium text-stone-gray">
                        查看时段详情：
                      </label>
                      <select
                        value={selectedTimeSlot || ""}
                        onChange={(e) => setSelectedTimeSlot(e.target.value)}
                        className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-wave-blue/50 focus:border-wave-blue outline-none"
                      >
                        {report.timeSlotAssessments.map((a) => (
                          <option key={a.timeSlot} value={a.timeSlot}>
                            {a.timeSlot}
                          </option>
                        ))}
                      </select>
                    </div>
                    <AssessmentOverview assessment={selectedAssessment} />
                    <div className="mt-6 pt-4 border-t border-gray-100">
                      <DimensionChart
                        dimensions={selectedAssessment.dimensions}
                      />
                    </div>
                  </div>
                )}

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                  <AreaCrowdAssessmentsList
                    assessments={report.areaCrowdAssessments}
                  />
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                  <RescueGapCard rescueGap={report.rescueGap} />
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                  <DataAnomaliesList anomalies={report.dataAnomalies} />
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                  <RestrictedAreasList areas={report.restrictedAreas} />
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                  <CategorizedRecommendations
                    categorized={report.categorizedRecommendations}
                    recommendations={report.recommendations}
                  />
                </div>

                <div className="flex justify-center">
                  <button
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-2 px-6 py-3 bg-white border border-gray-200 text-stone-gray rounded-xl hover:bg-gray-50 transition-all font-medium"
                  >
                    <Download className="w-5 h-5" />
                    导出/打印报告
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center">
                <div className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-wave-blue/10 to-deep-blue/10 rounded-full flex items-center justify-center float-animation">
                  <Waves className="w-12 h-12 text-wave-blue" />
                </div>
                <h3 className="text-xl font-semibold text-deep-blue mb-2">
                  准备开始评估
                </h3>
                <p className="text-stone-gray text-sm max-w-sm mx-auto">
                  请在左侧输入或调整各项参数，或选择典型场景一键加载，然后点击「开始评估」按钮获取安全评估报告。
                </p>
                <div className="mt-6 pt-6 border-t border-gray-100">
                  <h4 className="text-sm font-semibold text-stone-gray mb-3">
                    评估维度说明
                  </h4>
                  <div className="grid grid-cols-2 gap-3 text-left">
                    {[
                      { label: "水文风险", desc: "水位、流速、变化趋势" },
                      { label: "气象风险", desc: "降雨、风力" },
                      { label: "航道适配", desc: "宽度、吃水深余量" },
                      { label: "人员安全", desc: "载重、配置" },
                      { label: "观众安全", desc: "密度、儿童区" },
                      { label: "救援能力", desc: "救援船覆盖" },
                    ].map((item) => (
                      <div key={item.label} className="flex items-start gap-2">
                        <span className="w-2 h-2 rounded-full bg-wave-blue mt-1.5 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-medium text-deep-blue">
                            {item.label}
                          </p>
                          <p className="text-xs text-gray-400">{item.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="mt-12 py-6 border-t border-gray-100 bg-white/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-center text-sm text-gray-400">
            旴江龙舟活动安全评估系统 · 本地计算工具 ·
            评估结果仅供参考，请结合实际情况综合判断
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;
