/**
 * Analysis.jsx — Page d'analyse de confiance
 * ============================================
 * - Formulaire de re-soumission d'une transaction
 * - Radar Chart : valeurs de la transaction vs moyennes historiques
 * - Feature Importance : quelle variable a le plus influencé la décision IA
 * - Score de confiance détaillé
 */

import { useState, useCallback } from "react";
import {
  BrainCircuit, ChevronDown, Crosshair,
  AlertOctagon, CheckCircle2, AlertTriangle,
} from "lucide-react";

import Header                          from "../components/Header";
import { FraudRadarChart, FeatureImportance } from "../components/Charts";
import { predictTransaction, getHealth }      from "../services/api";

const TX_TYPES = ["TRANSFER", "CASH_OUT", "PAYMENT", "CASH_IN", "DEBIT"];

const DEFAULT_FORM = {
  type:           "TRANSFER",
  amount:         "500000",
  oldbalanceOrg:  "500000",
  newbalanceOrig: "0",
  oldbalanceDest: "0",
  newbalanceDest: "500000",
};

// Labels lisibles pour les features
const FEATURE_LABELS = {
  amount:           "Montant de la transaction",
  oldbalanceOrg:    "Solde expéditeur avant",
  newbalanceOrig:   "Solde expéditeur après",
  oldbalanceDest:   "Solde destinataire avant",
  newbalanceDest:   "Solde destinataire après",
  balance_diff_orig:"Variation solde expéditeur",
  balance_diff_dest:"Variation solde destinataire",
  amount_ratio_orig:"Ratio montant / solde",
  type_encoded:     "Type de transaction",
};

// ---------------------------------------------------------------------------
// Score gauge (demi-cercle SVG simple)
// ---------------------------------------------------------------------------
function ScoreGauge({ probability }) {
  const pct    = Math.round(probability * 100);
  const color  = pct > 80 ? "#EF4444" : pct > 50 ? "#F59E0B" : "#10B981";
  // Calcul de l'arc SVG (demi-cercle de r=60)
  const r = 60;
  const cx = 80, cy = 80;
  const startAngle = -180;
  const endAngle   = startAngle + 180 * probability;
  const toRad = (a) => (a * Math.PI) / 180;
  const x1 = cx + r * Math.cos(toRad(startAngle));
  const y1 = cy + r * Math.sin(toRad(startAngle));
  const x2 = cx + r * Math.cos(toRad(endAngle));
  const y2 = cy + r * Math.sin(toRad(endAngle));
  const large = probability > 0.5 ? 1 : 0;

  return (
    <svg viewBox="0 0 160 100" className="w-40 h-28">
      {/* Track */}
      <path
        d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        fill="none" stroke="#1A2540" strokeWidth="10" strokeLinecap="round"
      />
      {/* Arc de valeur */}
      {probability > 0 && (
        <path
          d={`M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`}
          fill="none" stroke={color} strokeWidth="10" strokeLinecap="round"
        />
      )}
      <text x={cx} y={cy - 4} textAnchor="middle" dominantBaseline="middle"
            style={{ fill: color, fontSize: 22, fontWeight: 700, fontFamily: "JetBrains Mono, monospace" }}>
        {pct}%
      </text>
      <text x={cx} y={cy + 16} textAnchor="middle"
            style={{ fill: "#6B7280", fontSize: 10, fontFamily: "DM Sans, sans-serif" }}>
        Prob. fraude
      </text>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Carte de détail par feature
// ---------------------------------------------------------------------------
function FeatureRow({ feature, importance, radarRatio }) {
  const label = FEATURE_LABELS[feature] ?? feature;
  const impPct = Math.round(importance * 1000) / 10;
  const ratio  = radarRatio != null ? Math.round(radarRatio * 100) / 100 : null;
  const isHigh = ratio != null && ratio > 2;

  return (
    <div className="flex items-center gap-3 py-2 border-b border-surface-500/40 last:border-0">
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-gray-300 truncate">{label}</p>
        {ratio != null && (
          <p className={`text-[10px] font-mono mt-0.5 ${isHigh ? "text-risk-high" : "text-gray-500"}`}>
            {ratio.toFixed(2)}× la moyenne historique
            {isHigh ? " ⚠" : ""}
          </p>
        )}
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <div className="w-24 h-1.5 bg-surface-500 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full bg-accent-violet transition-all"
            style={{ width: `${Math.min(impPct * 4, 100)}%` }}
          />
        </div>
        <span className="text-xs font-mono text-gray-400 w-10 text-right">{impPct}%</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page principale
// ---------------------------------------------------------------------------
export default function Analysis() {
  const [form,       setForm]       = useState(DEFAULT_FORM);
  const [result,     setResult]     = useState(null);
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState(null);
  const [apiOnline,  setApiOnline]  = useState(false);

  const handleChange = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleAnalyze = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [health, prediction] = await Promise.all([
        getHealth(),
        predictTransaction({
          type:           form.type,
          amount:         parseFloat(form.amount),
          oldbalanceOrg:  parseFloat(form.oldbalanceOrg),
          newbalanceOrig: parseFloat(form.newbalanceOrig),
          oldbalanceDest: parseFloat(form.oldbalanceDest),
          newbalanceDest: parseFloat(form.newbalanceDest),
        }),
      ]);
      setApiOnline(health.status === "ok");
      setResult(prediction);
    } catch (err) {
      setApiOnline(false);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [form]);

  const riskCfg = result
    ? {
        HIGH:    { icon: AlertOctagon,  color: "text-risk-high",    label: "Fraude très probable", bg: "bg-risk-high/10   border-risk-high/30"    },
        SUSPECT: { icon: AlertTriangle, color: "text-risk-suspect", label: "Activité suspecte",    bg: "bg-risk-suspect/10 border-risk-suspect/30" },
        NORMAL:  { icon: CheckCircle2,  color: "text-risk-normal",  label: "Transaction normale",  bg: "bg-risk-normal/10  border-risk-normal/30"  },
      }[result.risk_level]
    : null;

  return (
    <div className="min-h-screen bg-surface-900 text-white">
      <Header
        title="Analyse de confiance"
        subtitle="Comprendre la décision du modèle IA transaction par transaction"
        apiOnline={apiOnline}
        loading={loading}
      />

      <main className="p-6 space-y-6">
        {/* Formulaire compact */}
        <section className="bg-surface-700 rounded-xl border border-surface-500 p-5 shadow-card">
          <div className="flex items-center gap-2 mb-4">
            <BrainCircuit className="w-4 h-4 text-accent-violet" />
            <h2 className="text-sm font-semibold text-gray-200">Transaction à analyser</h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3 items-end">
            {/* Type */}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">Type</label>
              <div className="relative">
                <select
                  name="type" value={form.type} onChange={handleChange}
                  className="w-full appearance-none bg-surface-600 border border-surface-500 rounded-lg
                             px-3 py-2 text-sm text-white font-mono focus:outline-none
                             focus:ring-1 focus:ring-accent-violet hover:border-surface-400 transition-colors"
                >
                  {TX_TYPES.map((t) => <option key={t}>{t}</option>)}
                </select>
                <ChevronDown className="absolute right-2 top-2.5 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
              </div>
            </div>

            {/* Champs numériques */}
            {[
              { name: "amount",         label: "Montant"          },
              { name: "oldbalanceOrg",  label: "Solde orig. avant"},
              { name: "newbalanceOrig", label: "Solde orig. après"},
              { name: "oldbalanceDest", label: "Solde dest. avant"},
              { name: "newbalanceDest", label: "Solde dest. après"},
            ].map(({ name, label }) => (
              <div key={name} className="flex flex-col gap-1">
                <label className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">{label}</label>
                <input
                  name={name} value={form[name]} onChange={handleChange}
                  type="number" min="0" step="0.01"
                  className="bg-surface-600 border border-surface-500 rounded-lg px-3 py-2 text-sm
                             text-white font-mono focus:outline-none focus:ring-1 focus:ring-accent-violet
                             hover:border-surface-400 transition-colors"
                />
              </div>
            ))}

            {/* Bouton analyser */}
            <button
              onClick={handleAnalyze}
              disabled={loading}
              className="flex items-center justify-center gap-2 py-2 rounded-lg
                         bg-accent-violet hover:bg-violet-500 disabled:opacity-60
                         text-white text-sm font-semibold transition-all"
            >
              <Crosshair className="w-4 h-4" />
              {loading ? "…" : "Analyser"}
            </button>
          </div>

          {error && (
            <p className="mt-3 text-xs text-risk-high bg-risk-high/10 rounded-lg px-3 py-2">⚠ {error}</p>
          )}
        </section>

        {/* Résultats */}
        {result && riskCfg && (
          <>
            {/* Score + Verdict */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Gauge */}
              <div className={`bg-surface-700 rounded-xl border p-5 shadow-card flex flex-col items-center justify-center gap-2 ${riskCfg.bg}`}>
                <ScoreGauge probability={result.fraud_probability} />
                <div className="text-center">
                  <p className={`font-bold text-sm ${riskCfg.color}`}>{riskCfg.label}</p>
                  <p className="text-xs text-gray-500 mt-1">Niveau : {result.risk_level}</p>
                </div>
              </div>

              {/* Feature importance détaillée */}
              <div className="lg:col-span-2 bg-surface-700 rounded-xl border border-surface-500 p-5 shadow-card">
                <h3 className="text-sm font-semibold text-gray-200 mb-1">
                  Facteurs clés de la décision
                </h3>
                <p className="text-xs text-gray-500 mb-4">
                  Contribution de chaque variable au score de fraude
                </p>
                <div className="space-y-0.5 max-h-52 overflow-y-auto pr-1">
                  {Object.entries(result.feature_importance)
                    .sort(([, a], [, b]) => b - a)
                    .map(([feat, imp]) => (
                      <FeatureRow
                        key={feat}
                        feature={feat}
                        importance={imp}
                        radarRatio={result.transaction_vs_avg?.[feat]}
                      />
                    ))}
                </div>
              </div>
            </section>

            {/* Charts */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Radar */}
              <div className="bg-surface-700 rounded-xl border border-surface-500 p-5 shadow-card">
                <h3 className="text-sm font-semibold text-gray-200 mb-1">Radar — vs moyennes historiques</h3>
                <p className="text-xs text-gray-500 mb-4">
                  1× = valeur moyenne PaySim. Plus la surface est large, plus la transaction est atypique.
                </p>
                <FraudRadarChart radarData={result.transaction_vs_avg} />
              </div>

              {/* Feature Importance bar */}
              <div className="bg-surface-700 rounded-xl border border-surface-500 p-5 shadow-card">
                <h3 className="text-sm font-semibold text-gray-200 mb-1">Importance des features</h3>
                <p className="text-xs text-gray-500 mb-4">
                  Poids global de chaque variable dans le modèle XGBoost entraîné.
                </p>
                <FeatureImportance data={result.feature_importance} />
              </div>
            </section>

            {/* Explication textuelle */}
            <section className="bg-surface-700 rounded-xl border border-surface-500 p-5 shadow-card">
              <h3 className="text-sm font-semibold text-gray-200 mb-3">Interprétation du modèle</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                {[
                  {
                    label: "Variable la plus déterminante",
                    value: (() => {
                      const top = Object.entries(result.feature_importance).sort(([,a],[,b])=>b-a)[0];
                      return top ? `${FEATURE_LABELS[top[0]] ?? top[0]} (${(top[1]*100).toFixed(1)}%)` : "—";
                    })(),
                    color: "text-accent-violet",
                  },
                  {
                    label: "Écart max vs moyenne",
                    value: (() => {
                      const top = Object.entries(result.transaction_vs_avg ?? {}).sort(([,a],[,b])=>b-a)[0];
                      return top ? `${FEATURE_LABELS[top[0]] ?? top[0]} · ${top[1].toFixed(1)}×` : "—";
                    })(),
                    color: "text-accent-cyan",
                  },
                  {
                    label: "Confiance de la décision",
                    value: result.fraud_probability > 0.9 || result.fraud_probability < 0.1
                      ? "Très haute"
                      : result.fraud_probability > 0.7 || result.fraud_probability < 0.3
                        ? "Haute"
                        : "Modérée",
                    color: "text-accent-emerald",
                  },
                ].map(({ label, value, color }) => (
                  <div key={label} className="bg-surface-800 rounded-lg p-3 border border-surface-500">
                    <p className="text-gray-400 mb-1">{label}</p>
                    <p className={`font-semibold ${color}`}>{value}</p>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {/* État vide */}
        {!result && !loading && (
          <div className="bg-surface-700 rounded-xl border border-surface-500 p-12 shadow-card
                          flex flex-col items-center justify-center text-center gap-3">
            <BrainCircuit className="w-10 h-10 text-gray-600" />
            <p className="text-gray-400 text-sm">Renseignez une transaction et cliquez sur <strong>Analyser</strong></p>
            <p className="text-gray-600 text-xs">
              Le modèle XGBoost calculera la probabilité de fraude et expliquera sa décision.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}