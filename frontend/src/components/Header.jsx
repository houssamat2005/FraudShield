/**
 * Header.jsx — Barre supérieure avec statut API et bouton refresh
 */

import { RefreshCw, Wifi, WifiOff } from "lucide-react";

export default function Header({ title, subtitle, apiOnline, onRefresh, loading }) {
  return (
    <header className="sticky top-0 z-10 bg-surface-800/80 backdrop-blur border-b border-surface-500 px-6 py-4 flex items-center justify-between">
      {/* Titre de la page */}
      <div>
        <h1 className="text-white font-semibold text-lg leading-tight">{title}</h1>
        {subtitle && <p className="text-gray-400 text-xs mt-0.5">{subtitle}</p>}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-4">
        {/* Statut API */}
        <div className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border
          ${apiOnline
            ? "text-risk-normal border-risk-normal/30 bg-risk-normal/10"
            : "text-risk-high  border-risk-high/30  bg-risk-high/10"
          }`}
        >
          {apiOnline
            ? <Wifi className="w-3 h-3" />
            : <WifiOff className="w-3 h-3" />
          }
          {apiOnline ? "API connectée" : "API hors ligne"}
        </div>

        {/* Bouton rafraîchir */}
        {onRefresh && (
          <button
            onClick={onRefresh}
            disabled={loading}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-600 hover:bg-surface-500
                       text-gray-300 hover:text-white text-xs font-medium transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Actualiser
          </button>
        )}
      </div>
    </header>
  );
}