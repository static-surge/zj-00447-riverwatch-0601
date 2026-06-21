import { Cloud, CloudRain, Users } from "lucide-react";
import type { ScenarioType } from "../../types";

interface ScenarioSelectorProps {
  currentScenario: ScenarioType | null;
  onSelect: (scenario: ScenarioType) => void;
}

const scenarios = [
  {
    id: "stable" as ScenarioType,
    name: "平稳水位",
    description: "理想条件",
    icon: Cloud,
    color: "#27AE60",
    bgColor: "rgba(39, 174, 96, 0.1)",
  },
  {
    id: "rising" as ScenarioType,
    name: "雨后上涨",
    description: "水位上涨",
    icon: CloudRain,
    color: "#3A86FF",
    bgColor: "rgba(58, 134, 255, 0.1)",
  },
  {
    id: "crowded" as ScenarioType,
    name: "观众过密",
    description: "人群聚集",
    icon: Users,
    color: "#E67E22",
    bgColor: "rgba(230, 126, 34, 0.1)",
  },
];

export default function ScenarioSelector({
  currentScenario,
  onSelect,
}: ScenarioSelectorProps) {
  return (
    <div className="space-y-2">
      <p className="text-sm text-stone-gray">选择典型场景一键加载：</p>
      <div className="flex flex-wrap gap-3">
        {scenarios.map((scenario) => {
          const Icon = scenario.icon;
          const isActive = currentScenario === scenario.id;
          return (
            <button
              key={scenario.id}
              onClick={() => onSelect(scenario.id)}
              className={`flex items-center gap-2 px-4 py-3 rounded-xl border-2 transition-all duration-300 hover:scale-105 ${
                isActive
                  ? "border-wave-blue bg-wave-blue/10 shadow-md"
                  : "border-gray-200 bg-white hover:border-gray-300"
              }`}
            >
              <div
                className="p-2 rounded-lg"
                style={{ backgroundColor: scenario.bgColor }}
              >
                <Icon className="w-5 h-5" style={{ color: scenario.color }} />
              </div>
              <div className="text-left">
                <p
                  className={`text-sm font-semibold ${isActive ? "text-wave-blue" : "text-stone-gray"}`}
                >
                  {scenario.name}
                </p>
                <p className="text-xs text-gray-400">{scenario.description}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
