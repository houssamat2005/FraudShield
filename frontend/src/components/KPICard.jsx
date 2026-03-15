/**
 * KPICard.jsx — Carte de métrique avec icône et badge de tendance
 */

import { TrendingUp, TrendingDown, Minus } from "lucide-react";

export default function KPICard({ title, value, unit = "", icon: Icon, color = "blue", trend }) {
  const colorMap = {
    blue:    { bg: "bg-accent-blue/10",    border: "border-accent-blue/20",    text: "text-accent-blue"    },
    violet:  { bg: "bg-accent-violet/10",  border: "border-accent-violet/20",  text: "text-accent-violet"  },
    emerald: { bg: "bg-accent-emerald/10", border: "border-accent-emerald/20", text: "text-accent-emerald" },
    red:     { bg: "bg-risk-high/10",      border: "border-risk-high/20",      text: "text-risk-high"      },
    amber:   { bg: "bg-risk-suspect/10",   border: "border-risk-suspect/20",   text: "text-risk-suspect"   },
  };

  const c = colorMap[color] ?? colorMap.blue;

  // Formatage de la valeur selon le type
  const formattedValue = typeof value === "number"
    ? value >= 1_000_000
      ? `${(value / 1_000_000).toFixed(2)}M`
      : value >= 1_000
        ? `${(value / 1_000).toFixed(1)}k`
        : value.toLocaleString("fr-FR")
    : value;

  const TrendIcon = trend > 0 ? TrendingUp : trend < 0 ? TrendingDown : Minus;

  return (
    <div className={`rounded-xl border ${c.border} ${c.bg} p-5 shadow-card animate-fade-in`}>
      <div className="flex items-start justify-between mb-3">
        <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">{title}</p>
        {Icon && (
          <div className={`w-8 h-8 rounded-lg ${c.bg} border ${c.border} flex items-center justify-center`}>
            <Icon className={`w-4 h-4 ${c.text}`} />
          </div>
        )}
      </div>

      <p className={`text-2xl font-bold ${c.text} font-mono`}>
        {formattedValue}
        {unit && <span className="text-sm font-normal text-gray-400 ml-1">{unit}</span>}
      </p>

      {trend !== undefined && (
        <div className={`flex items-center gap-1 mt-2 text-xs font-medium
          ${trend > 0 ? "text-risk-high" : trend < 0 ? "text-risk-normal" : "text-gray-500"}`}
        >
          <TrendIcon className="w-3 h-3" />
          {trend !== 0
            ? `${Math.abs(trend).toFixed(1)}% vs session précédente`
            : "Stable"}
        </div>
      )}
    </div>
  );
}