/**
 * Dashboard.jsx — Vue principale
 * KPIs + Pie Chart (fraude vs normal) + Bar Chart (types à risque)
 * Les données sont rafraîchies automatiquement toutes les 5 secondes.
 */

import { useState, useEffect, useCallback } from "react";
import { ShieldAlert, Activity, DollarSign, Percent } from "lucide-react";

import Header            from "../components/Header";
import KPICard           from "../components/KPICard";
import { FraudPieChart, TypeBarChart } from "../components/Charts";
import { getStats, getHealth }         from "../services/api";

const REFRESH_INTERVAL = 5000; // ms

export default function Dashboard() {
  const [stats,     setStats]     = useState(null);
  const [apiOnline, setApiOnline] = useState(false);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [health, statsData] = await Promise.all([getHealth(), getStats()]);
      setApiOnline(health.status === "ok");
      setStats(statsData);
    } catch (err) {
      setApiOnline(false);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Rafraîchissement initial + polling
  useEffect(() => {
    fetchData();
    const id = setInterval(fetchData, REFRESH_INTERVAL);
    return () => clearInterval(id);
  }, [fetchData]);

  const kpis = [
    {
      title: "Transactions analysées",
      value: stats?.total_transactions ?? 0,
      icon: Activity,
      color: "blue",
    },
    {
      title: "Fraudes détectées",
      value: stats?.total_frauds ?? 0,
      icon: ShieldAlert,
      color: "red",
    },
    {
      title: "Montant sécurisé",
      value: stats?.total_amount_secured ?? 0,
      unit: "USD",
      icon: DollarSign,
      color: "emerald",
    },
    {
      title: "Taux de fraude",
      value: `${(stats?.fraud_rate_pct ?? 0).toFixed(2)}%`,
      icon: Percent,
      color: "amber",
    },
  ];

  return (
    <div className="min-h-screen bg-surface-900 text-white">
      <Header
        title="Dashboard"
        subtitle="Vue globale des transactions en temps réel"
        apiOnline={apiOnline}
        onRefresh={fetchData}
        loading={loading}
      />

      <main className="p-6 space-y-6">
        {/* Bannière d'erreur */}
        {error && (
          <div className="bg-risk-high/10 border border-risk-high/30 text-risk-high rounded-xl px-4 py-3 text-sm">
            ⚠ {error} — Vérifiez que le backend FastAPI est démarré sur le port 8000.
          </div>
        )}

        {/* KPI Cards */}
        <section className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          {kpis.map((kpi) => (
            <KPICard key={kpi.title} {...kpi} />
          ))}
        </section>

        {/* Charts */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Pie */}
          <div className="bg-surface-700 rounded-xl border border-surface-500 p-5 shadow-card">
            <h2 className="text-sm font-semibold text-gray-200 mb-1">Répartition Fraude / Normal</h2>
            <p className="text-xs text-gray-500 mb-4">Proportion sur toutes les transactions analysées</p>
            <FraudPieChart data={stats} />
          </div>

          {/* Bar */}
          <div className="bg-surface-700 rounded-xl border border-surface-500 p-5 shadow-card">
            <h2 className="text-sm font-semibold text-gray-200 mb-1">Types à risque</h2>
            <p className="text-xs text-gray-500 mb-4">Transactions par type et nombre de fraudes</p>
            <TypeBarChart data={stats?.type_risk} />
          </div>
        </section>

        {/* Dernières transactions */}
        <section className="bg-surface-700 rounded-xl border border-surface-500 p-5 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-gray-200">Transactions récentes</h2>
              <p className="text-xs text-gray-500">{stats?.recent_transactions?.length ?? 0} entrées les plus récentes</p>
            </div>
            <span className="w-2 h-2 rounded-full bg-accent-emerald animate-pulse-slow" />
          </div>
          {stats?.recent_transactions?.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-surface-500">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-surface-500 bg-surface-800">
                    {["ID", "Type", "Montant", "Risque"].map((h) => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {stats.recent_transactions.map((tx) => (
                    <tr key={tx.id} className="border-b border-surface-500/30 bg-surface-700 hover:bg-surface-600 transition-colors">
                      <td className="px-4 py-2 font-mono text-xs text-gray-400">{tx.id?.slice(-8)}</td>
                      <td className="px-4 py-2 text-xs">
                        <span className="px-2 py-0.5 rounded bg-surface-600 text-gray-300 font-mono">{tx.type}</span>
                      </td>
                      <td className="px-4 py-2 font-mono text-white text-xs">
                        {new Intl.NumberFormat("fr-FR", { style: "currency", currency: "USD", notation: "compact" }).format(tx.amount)}
                      </td>
                      <td className="px-4 py-2">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium
                          ${tx.risk_level === "HIGH"    ? "text-risk-high    bg-risk-high/10    border border-risk-high/30"   : ""}
                          ${tx.risk_level === "SUSPECT" ? "text-risk-suspect bg-risk-suspect/10 border border-risk-suspect/30" : ""}
                          ${tx.risk_level === "NORMAL"  ? "text-risk-normal  bg-risk-normal/10  border border-risk-normal/30"  : ""}
                        `}>
                          {tx.risk_level}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-center py-8 text-gray-500 text-sm">
              Aucune transaction — lancez le simulateur ou utilisez le Moniteur.
            </p>
          )}
        </section>
      </main>
    </div>
  );
}