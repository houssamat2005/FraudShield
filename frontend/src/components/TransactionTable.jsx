/**
 * TransactionTable.jsx — Tableau dynamique des transactions avec badges de risque
 * Les nouvelles lignes s'animent à l'entrée (animate-slide-in).
 */

import { ShieldAlert, ShieldCheck, AlertTriangle } from "lucide-react";

// Couleurs et icônes par niveau de risque
const RISK_CONFIG = {
  HIGH: {
    label:  "Haut risque",
    badge:  "text-risk-high bg-risk-high/10 border border-risk-high/30",
    icon:   ShieldAlert,
    row:    "border-l-2 border-l-risk-high",
  },
  SUSPECT: {
    label:  "Suspect",
    badge:  "text-risk-suspect bg-risk-suspect/10 border border-risk-suspect/30",
    icon:   AlertTriangle,
    row:    "border-l-2 border-l-risk-suspect",
  },
  NORMAL: {
    label:  "Normal",
    badge:  "text-risk-normal bg-risk-normal/10 border border-risk-normal/30",
    icon:   ShieldCheck,
    row:    "border-l-2 border-l-transparent",
  },
};

function RiskBadge({ level }) {
  const cfg = RISK_CONFIG[level] ?? RISK_CONFIG.NORMAL;
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${cfg.badge}`}>
      <Icon className="w-3 h-3" />
      {cfg.label}
    </span>
  );
}

function ProbBar({ prob }) {
  const color = prob > 0.8 ? "bg-risk-high" : prob > 0.5 ? "bg-risk-suspect" : "bg-risk-normal";
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-surface-500 rounded-full overflow-hidden max-w-[80px]">
        <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${prob * 100}%` }} />
      </div>
      <span className="text-xs font-mono text-gray-400">{(prob * 100).toFixed(1)}%</span>
    </div>
  );
}

function formatAmount(v) {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "USD", notation: "compact" }).format(v);
}

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export default function TransactionTable({ transactions = [], maxRows = 20 }) {
  const rows = transactions.slice(0, maxRows);

  if (!rows.length) {
    return (
      <div className="text-center py-12 text-gray-500 text-sm">
        Aucune transaction pour l'instant.<br />
        Lancez le simulateur ou utilisez le formulaire ci-dessus.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-surface-500">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-surface-500 bg-surface-800">
            {["ID", "Heure", "Type", "Montant", "Probabilité", "Statut"].map((col) => (
              <th key={col} className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((tx, i) => {
            const cfg = RISK_CONFIG[tx.risk_level] ?? RISK_CONFIG.NORMAL;
            return (
              <tr
                key={tx.id}
                className={`
                  border-b border-surface-500/40 bg-surface-700 hover:bg-surface-600 transition-colors
                  ${cfg.row} animate-slide-in
                `}
                style={{ animationDelay: `${i * 20}ms` }}
              >
                <td className="px-4 py-3 font-mono text-xs text-gray-400">{tx.id?.slice(-8)}</td>
                <td className="px-4 py-3 text-xs text-gray-400">{formatTime(tx.timestamp)}</td>
                <td className="px-4 py-3">
                  <span className="px-2 py-0.5 rounded bg-surface-600 text-gray-300 text-xs font-mono">
                    {tx.type}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-white font-medium">{formatAmount(tx.amount)}</td>
                <td className="px-4 py-3"><ProbBar prob={tx.fraud_probability} /></td>
                <td className="px-4 py-3"><RiskBadge level={tx.risk_level} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}