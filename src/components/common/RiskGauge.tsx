import { AlertTriangle, CheckCircle, Info } from "lucide-react";
import type { RiskLevel } from "../../types";
import { RISK_LEVEL_CONFIG } from "../../types";

interface RiskGaugeProps {
  score: number;
  riskLevel: RiskLevel;
  size?: "sm" | "md" | "lg";
}

export default function RiskGauge({
  score,
  riskLevel,
  size = "md",
}: RiskGaugeProps) {
  const config = RISK_LEVEL_CONFIG[riskLevel];
  const sizeClasses = {
    sm: "w-20 h-20",
    md: "w-32 h-32",
    lg: "w-48 h-48",
  };
  const textSizes = {
    sm: "text-xs",
    md: "text-sm",
    lg: "text-base",
  };
  const scoreSizes = {
    sm: "text-xl",
    md: "text-3xl",
    lg: "text-4xl",
  };

  const percentage = (score / 100) * 100;
  const circumference = 2 * Math.PI * 45;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <div className="relative flex items-center justify-center">
      <div className={`relative ${sizeClasses[size]}`}>
        <svg className="w-full h-full transform -rotate-90">
          <circle
            cx="50%"
            cy="50%"
            r="45%"
            fill="none"
            stroke="#e5e7eb"
            strokeWidth="8"
          />
          <circle
            cx="50%"
            cy="50%"
            r="45%"
            fill="none"
            stroke={config.color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className={`font-bold ${scoreSizes[size]}`}
            style={{ color: config.color }}
          >
            {score.toFixed(1)}
          </span>
          <span
            className={`${textSizes[size]} font-medium`}
            style={{ color: config.color }}
          >
            {config.label}
          </span>
        </div>
      </div>
    </div>
  );
}

export function RiskBadge({
  level,
  children,
}: {
  level: RiskLevel;
  children?: React.ReactNode;
}) {
  const config = RISK_LEVEL_CONFIG[level];
  const icons = {
    safe: <CheckCircle className="w-4 h-4" />,
    caution: <Info className="w-4 h-4" />,
    warning: <AlertTriangle className="w-4 h-4" />,
    danger: <AlertTriangle className="w-4 h-4" />,
  };

  return (
    <span
      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium"
      style={{ backgroundColor: config.bgColor, color: config.color }}
    >
      {icons[level]}
      {children || config.label}
    </span>
  );
}

export function RiskLegend() {
  return (
    <div className="flex flex-wrap gap-3">
      {(Object.keys(RISK_LEVEL_CONFIG) as RiskLevel[]).map((level) => (
        <div key={level} className="flex items-center gap-2">
          <div
            className="w-4 h-4 rounded"
            style={{ backgroundColor: RISK_LEVEL_CONFIG[level].color }}
          />
          <span className="text-sm text-stone-gray">
            {RISK_LEVEL_CONFIG[level].label}
            <span className="text-xs opacity-70 ml-1">
              ({RISK_LEVEL_CONFIG[level].min}-{RISK_LEVEL_CONFIG[level].max})
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}
