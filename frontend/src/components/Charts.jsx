/**
 * Charts.jsx — Composants Recharts pour le dashboard
 * ====================================================
 * Exports :
 *   - FraudPieChart       : Répartition fraude / normal
 *   - TypeBarChart        : Top types de transactions à risque
 *   - FraudRadarChart     : Transaction actuelle vs moyennes historiques
 *   - FeatureImportance   : Importance des features (bar horizontale)
 */

import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
} from "recharts";

// Palette commune
const COLORS = {
  fraud:   "#EF4444",
  normal:  "#10B981",
  bar1:    "#3B82F6",
  bar2:    "#8B5CF6",
  radar:   "#06B6D4",
  radarAvg:"#F59E0B",
};

const TOOLTIP_STYLE = {
  backgroundColor: "#141D35",
  border: "1px solid #243050",
  borderRadius: 8,
  color: "#E5E7EB",
  fontSize: 12,
};

// ---------------------------------------------------------------------------
// Pie Chart : Fraude vs Normal
// ---------------------------------------------------------------------------
export function FraudPieChart({ data }) {
  // data = { total_transactions, total_frauds }
  const normal = (data?.total_transactions ?? 0) - (data?.total_frauds ?? 0);
  const frauds = data?.total_frauds ?? 0;

  const chartData = [
    { name: "Normal",  value: normal },
    { name: "Fraude",  value: frauds },
  ];

  if (normal + frauds === 0) return <EmptyChart />;

  return (
    <ResponsiveContainer width="100%" height={240}>
      <PieChart>
        <Pie
          data={chartData}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={95}
          paddingAngle={3}
          dataKey="value"
        >
          <Cell fill={COLORS.normal} />
          <Cell fill={COLORS.fraud}  />
        </Pie>
        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => v.toLocaleString("fr-FR")} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: "#9CA3AF" }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

// ---------------------------------------------------------------------------
// Bar Chart : Top types à risque
// ---------------------------------------------------------------------------
export function TypeBarChart({ data }) {
  // data = [{ type, fraud_count, total_count }]
  if (!data?.length) return <EmptyChart />;

  const chartData = data
    .filter((d) => d.total_count > 0)
    .map((d) => ({
      name: d.type,
      "Transactions": d.total_count,
      "Fraudes":      d.fraud_count,
    }))
    .sort((a, b) => b["Fraudes"] - a["Fraudes"]);

  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1A2540" />
        <XAxis dataKey="name" tick={{ fill: "#9CA3AF", fontSize: 11 }} />
        <YAxis tick={{ fill: "#9CA3AF", fontSize: 11 }} />
        <Tooltip contentStyle={TOOLTIP_STYLE} />
        <Legend iconSize={8} wrapperStyle={{ fontSize: 12, color: "#9CA3AF" }} />
        <Bar dataKey="Transactions" fill={COLORS.bar1} radius={[3, 3, 0, 0]} />
        <Bar dataKey="Fraudes"      fill={COLORS.fraud} radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

// ---------------------------------------------------------------------------
// Radar Chart : Transaction actuelle vs moyennes
// ---------------------------------------------------------------------------
export function FraudRadarChart({ radarData }) {
  /**
   * radarData = { amount: 1.8, oldbalanceOrg: 2.1, ... }
   * Chaque valeur = ratio transaction / moyenne historique.
   */
  if (!radarData) return <EmptyChart />;

  // Labels lisibles pour l'affichage
  const LABELS = {
    amount:           "Montant",
    oldbalanceOrg:    "Solde orig.",
    newbalanceOrig:   "Nv. solde orig.",
    oldbalanceDest:   "Solde dest.",
    newbalanceDest:   "Nv. solde dest.",
    balance_diff_orig:"Δ Solde orig.",
    balance_diff_dest:"Δ Solde dest.",
    amount_ratio_orig:"Ratio montant",
    type_encoded:     "Type",
  };

  const chartData = Object.entries(radarData).map(([key, value]) => ({
    subject: LABELS[key] ?? key,
    "Transaction": Math.min(value, 5),   // cap à 5× la moyenne pour lisibilité
    "Moyenne":     1,                     // ligne de référence à 1
  }));

  return (
    <ResponsiveContainer width="100%" height={280}>
      <RadarChart data={chartData}>
        <PolarGrid stroke="#1A2540" />
        <PolarAngleAxis dataKey="subject" tick={{ fill: "#9CA3AF", fontSize: 10 }} />
        <PolarRadiusAxis angle={30} domain={[0, 5]} tick={{ fill: "#6B7280", fontSize: 9 }} />
        <Radar name="Transaction" dataKey="Transaction" stroke={COLORS.radar}   fill={COLORS.radar}   fillOpacity={0.25} />
        <Radar name="Moyenne"     dataKey="Moyenne"     stroke={COLORS.radarAvg} fill={COLORS.radarAvg} fillOpacity={0.10} strokeDasharray="4 4" />
        <Legend iconSize={8} wrapperStyle={{ fontSize: 12, color: "#9CA3AF" }} />
        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => `${v.toFixed(2)}×`} />
      </RadarChart>
    </ResponsiveContainer>
  );
}

// ---------------------------------------------------------------------------
// Feature Importance : barres horizontales
// ---------------------------------------------------------------------------
export function FeatureImportance({ data }) {
  /**
   * data = { amount: 0.22, oldbalanceOrg: 0.18, ... }
   */
  if (!data) return <EmptyChart />;

  const LABELS = {
    amount:           "Montant",
    oldbalanceOrg:    "Solde orig. avant",
    newbalanceOrig:   "Solde orig. après",
    oldbalanceDest:   "Solde dest. avant",
    newbalanceDest:   "Solde dest. après",
    balance_diff_orig:"Δ Solde expéditeur",
    balance_diff_dest:"Δ Solde destinataire",
    amount_ratio_orig:"Ratio montant/solde",
    type_encoded:     "Type de transaction",
  };

  const chartData = Object.entries(data)
    .map(([k, v]) => ({ name: LABELS[k] ?? k, importance: Math.round(v * 1000) / 10 }))
    .sort((a, b) => b.importance - a.importance);

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart layout="vertical" data={chartData} margin={{ top: 0, right: 20, left: 110, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1A2540" horizontal={false} />
        <XAxis type="number" unit="%" tick={{ fill: "#9CA3AF", fontSize: 11 }} domain={[0, 30]} />
        <YAxis dataKey="name" type="category" width={105} tick={{ fill: "#D1D5DB", fontSize: 11 }} />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          formatter={(v) => [`${v}%`, "Importance"]}
        />
        <Bar dataKey="importance" fill={COLORS.bar2} radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

// ---------------------------------------------------------------------------
// Placeholder vide
// ---------------------------------------------------------------------------
function EmptyChart() {
  return (
    <div className="h-48 flex items-center justify-center text-gray-500 text-sm">
      Aucune donnée — lancez le simulateur ou soumettez une transaction.
    </div>
  );
}