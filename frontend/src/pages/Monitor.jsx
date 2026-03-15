/**
 * Monitor.jsx — Moniteur temps réel
 * ===================================
 * - Formulaire de saisie manuelle d'une transaction
 * - Tableau dynamique des dernières transactions avec badges de risque
 * - Polling automatique sur /stats toutes les 3 secondes
 * - Résultat immédiat affiché en bannière après /predict
 */

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Send, AlertOctagon, CheckCircle2, AlertTriangle,
  ChevronDown, Zap,
} from "lucide-react";

import Header              from "../components/Header";
import TransactionTable    from "../components/TransactionTable";
import { predictTransaction, getStats, getHealth } from "../services/api";

const POLL_INTERVAL = 3000;

// Valeurs par défaut du formulaire (transaction TRANSFER suspecte)
const DEFAULT_FORM = {
  type:           "TRANSFER",
  amount:         "250000",
  oldbalanceOrg:  "300000",
  newbalanceOrig: "50000",
  oldbalanceDest: "0",
  newbalanceDest: "250000",
};

const TX_TYPES = ["TRANSFER", "CASH_OUT", "PAYMENT", "CASH_IN", "DEBIT"];

// ---------------------------------------------------------------------------
// Composant de résultat de prédiction
// ---------------------------------------------------------------------------
function PredictionBanner({ result, onClose }) {
  if (!result) return null;

  const cfg = {
    HIGH:    { bg: "bg-risk-high/10   border-risk-high/40",   icon: AlertOctagon,  color: "text-risk-high",    label: "HAUT RISQUE — Fraude très probable" },
    SUSPECT: { bg: "bg-risk-suspect/10 border-risk-suspect/40", icon: AlertTriangle, color: "text-risk-suspect", label: "SUSPECT — Activité inhabituelle" },
    NORMAL:  { bg: "bg-risk-normal/10  border-risk-normal/40",  icon: CheckCircle2,  color: "text-risk-normal",  label: "NORMAL — Transaction légitime" },
  }[result.risk_level] ?? {};

  const Icon = cfg.icon;

  return (
    <div className={`relative border rounded-xl p-5 animate-slide-in ${cfg.bg}`}>
      <button
        onClick={onClose}
        className="absolute top-3 right-4 text-gray-400 hover:text-white text-lg leading-none"
      >×</button>

      <div className="flex items-start gap-4">
        <Icon className={`w-7 h-7 mt-0.5 flex-shrink-0 ${cfg.color}`} />
        <div className="flex-1 min-w-0">
          <p className={`font-bold text-sm mb-1 ${cfg.color}`}>{cfg.label}</p>
          <p className="text-gray-300 text-sm">
            Probabilité de fraude :{" "}
            <span className={`font-mono font-bold ${cfg.color}`}>
              {(result.fraud_probability * 100).toFixed(2)}%
            </span>
          </p>

          {/* Barre de probabilité */}
          <div className="mt-3 h-2 bg-surface-500 rounded-full overflow-hidden max-w-sm">
            <div
              className={`h-full rounded-full transition-all duration-700
                ${result.risk_level === "HIGH"    ? "bg-risk-high"    : ""}
                ${result.risk_level === "SUSPECT" ? "bg-risk-suspect" : ""}
                ${result.risk_level === "NORMAL"  ? "bg-risk-normal"  : ""}
              `}
              style={{ width: `${result.fraud_probability * 100}%` }}
            />
          </div>

          {/* Top features */}
          {result.feature_importance && (
            <div className="mt-3 flex flex-wrap gap-2">
              {Object.entries(result.feature_importance)
                .sort(([, a], [, b]) => b - a)
                .slice(0, 3)
                .map(([k, v]) => (
                  <span key={k} className="px-2 py-0.5 rounded-full text-xs bg-surface-600 text-gray-300">
                    {k} · <span className="font-mono font-medium">{(v * 100).toFixed(1)}%</span>
                  </span>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Champ de formulaire
// ---------------------------------------------------------------------------
function Field({ label, name, value, onChange, type = "number", min = "0", step = "0.01" }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-gray-400 uppercase tracking-wider">{label}</label>
      <input
        name={name}
        value={value}
        onChange={onChange}
        type={type}
        min={min}
        step={step}
        className="bg-surface-600 border border-surface-500 rounded-lg px-3 py-2 text-sm text-white
                   font-mono placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-accent-blue
                   hover:border-surface-400 transition-colors"
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page principale
// ---------------------------------------------------------------------------
export default function Monitor() {
  const [form,         setForm]         = useState(DEFAULT_FORM);
  const [prediction,   setPrediction]   = useState(null);
  const [submitting,   setSubmitting]   = useState(false);
  const [submitError,  setSubmitError]  = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [apiOnline,    setApiOnline]    = useState(false);
  const [loading,      setLoading]      = useState(false);
  const prevCountRef                    = useRef(0);

  // Polling /stats pour alimenter le tableau en temps réel
  const pollStats = useCallback(async () => {
    try {
      const data = await getStats();
      setApiOnline(true);
      // N'anime que si de nouvelles transactions arrivent
      if (data.recent_transactions.length !== prevCountRef.current) {
        prevCountRef.current = data.recent_transactions.length;
        setTransactions(data.recent_transactions);
      }
    } catch {
      setApiOnline(false);
    }
  }, []);

  useEffect(() => {
    pollStats();
    const id = setInterval(pollStats, POLL_INTERVAL);
    return () => clearInterval(id);
  }, [pollStats]);

  // Gestion du formulaire
  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);
    setPrediction(null);

    try {
      const payload = {
        type:           form.type,
        amount:         parseFloat(form.amount),
        oldbalanceOrg:  parseFloat(form.oldbalanceOrg),
        newbalanceOrig: parseFloat(form.newbalanceOrig),
        oldbalanceDest: parseFloat(form.oldbalanceDest),
        newbalanceDest: parseFloat(form.newbalanceDest),
      };
      const result = await predictTransaction(payload);
      setPrediction(result);
      // Force un refresh immédiat du tableau
      await pollStats();
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Scénarios de démonstration rapide
  const SCENARIOS = [
    {
      label: "🔴 Fraude TRANSFER",
      data: { type: "TRANSFER", amount: "1500000", oldbalanceOrg: "1500000", newbalanceOrig: "0", oldbalanceDest: "0", newbalanceDest: "1500000" },
    },
    {
      label: "🟡 CASH_OUT suspect",
      data: { type: "CASH_OUT", amount: "75000", oldbalanceOrg: "80000", newbalanceOrig: "5000", oldbalanceDest: "0", newbalanceDest: "0" },
    },
    {
      label: "🟢 PAYMENT normal",
      data: { type: "PAYMENT", amount: "1200", oldbalanceOrg: "50000", newbalanceOrig: "48800", oldbalanceDest: "10000", newbalanceDest: "11200" },
    },
  ];

  return (
    <div className="min-h-screen bg-surface-900 text-white">
      <Header
        title="Moniteur temps réel"
        subtitle="Soumettez une transaction et visualisez le résultat instantanément"
        apiOnline={apiOnline}
        onRefresh={pollStats}
        loading={loading}
      />

      <main className="p-6 space-y-6">
        {/* Scénarios rapides */}
        <section className="flex flex-wrap gap-2">
          {SCENARIOS.map((s) => (
            <button
              key={s.label}
              onClick={() => setForm(s.data)}
              className="px-3 py-1.5 rounded-lg bg-surface-600 hover:bg-surface-500 text-xs
                         text-gray-300 hover:text-white transition-all border border-surface-500"
            >
              {s.label}
            </button>
          ))}
          <span className="text-xs text-gray-500 self-center ml-1">← Scénarios prédéfinis</span>
        </section>

        {/* Formulaire + Résultat */}
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">

          {/* Formulaire */}
          <div className="bg-surface-700 rounded-xl border border-surface-500 p-5 shadow-card">
            <div className="flex items-center gap-2 mb-5">
              <Zap className="w-4 h-4 text-accent-blue" />
              <h2 className="text-sm font-semibold text-gray-200">Nouvelle transaction</h2>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Type de transaction */}
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-gray-400 uppercase tracking-wider">Type</label>
                <div className="relative">
                  <select
                    name="type"
                    value={form.type}
                    onChange={handleChange}
                    className="w-full appearance-none bg-surface-600 border border-surface-500 rounded-lg
                               px-3 py-2 text-sm text-white font-mono focus:outline-none
                               focus:ring-1 focus:ring-accent-blue hover:border-surface-400 transition-colors"
                  >
                    {TX_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <ChevronDown className="absolute right-3 top-2.5 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
              </div>

              {/* Champs numériques */}
              <div className="grid grid-cols-2 gap-3">
                <Field label="Montant (USD)"         name="amount"         value={form.amount}         onChange={handleChange} min="0.01" />
                <Field label="Solde orig. avant"     name="oldbalanceOrg"  value={form.oldbalanceOrg}  onChange={handleChange} />
                <Field label="Solde orig. après"     name="newbalanceOrig" value={form.newbalanceOrig} onChange={handleChange} />
                <Field label="Solde dest. avant"     name="oldbalanceDest" value={form.oldbalanceDest} onChange={handleChange} />
                <Field label="Solde dest. après"     name="newbalanceDest" value={form.newbalanceDest} onChange={handleChange} />
              </div>

              {submitError && (
                <p className="text-xs text-risk-high bg-risk-high/10 rounded-lg px-3 py-2">
                  ⚠ {submitError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg
                           bg-accent-blue hover:bg-blue-500 disabled:opacity-60
                           text-white text-sm font-semibold transition-all"
              >
                <Send className="w-4 h-4" />
                {submitting ? "Analyse en cours…" : "Analyser la transaction"}
              </button>
            </form>
          </div>

          {/* Résultat */}
          <div className="bg-surface-700 rounded-xl border border-surface-500 p-5 shadow-card flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-accent-emerald animate-pulse-slow" />
              <h2 className="text-sm font-semibold text-gray-200">Résultat de l'analyse</h2>
            </div>

            {prediction ? (
              <PredictionBanner result={prediction} onClose={() => setPrediction(null)} />
            ) : (
              <div className="flex-1 flex items-center justify-center text-gray-500 text-sm text-center py-10">
                Soumettez une transaction<br />pour voir le résultat ici.
              </div>
            )}

            {/* Légende des niveaux */}
            <div className="mt-auto pt-4 border-t border-surface-500 grid grid-cols-3 gap-2 text-xs text-center">
              {[
                { level: "HIGH",    label: "Haut risque", sub: "> 80%",   color: "text-risk-high"    },
                { level: "SUSPECT", label: "Suspect",     sub: "50–80%",  color: "text-risk-suspect" },
                { level: "NORMAL",  label: "Normal",      sub: "< 50%",   color: "text-risk-normal"  },
              ].map(({ level, label, sub, color }) => (
                <div key={level} className="flex flex-col items-center gap-1">
                  <span className={`font-semibold ${color}`}>{label}</span>
                  <span className="text-gray-500 font-mono">{sub}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Tableau en temps réel */}
        <section className="bg-surface-700 rounded-xl border border-surface-500 p-5 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-gray-200">Flux de transactions</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Mis à jour toutes les {POLL_INTERVAL / 1000}s · {transactions.length} entrées
              </p>
            </div>
            <span className={`w-2 h-2 rounded-full ${apiOnline ? "bg-risk-normal animate-pulse-slow" : "bg-risk-high"}`} />
          </div>
          <TransactionTable transactions={transactions} maxRows={20} />
        </section>
      </main>
    </div>
  );
}