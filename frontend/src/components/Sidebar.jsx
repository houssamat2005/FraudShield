/**
 * Sidebar.jsx — Navigation latérale fixe
 * Liens : Dashboard, Moniteur, Analyse
 */

import { NavLink } from "react-router-dom";
import { LayoutDashboard, Activity, BarChart3, ShieldAlert } from "lucide-react";

const navItems = [
  { to: "/",        icon: LayoutDashboard, label: "Dashboard"  },
  { to: "/monitor", icon: Activity,        label: "Moniteur"   },
  { to: "/analysis",icon: BarChart3,       label: "Analyse"    },
];

export default function Sidebar() {
  return (
    <aside className="fixed top-0 left-0 h-screen w-60 bg-surface-800 border-r border-surface-500 flex flex-col z-20">
      {/* Logo */}
      <div className="flex items-center gap-3 px-6 py-5 border-b border-surface-500">
        <div className="w-8 h-8 rounded-lg bg-accent-blue/20 flex items-center justify-center">
          <ShieldAlert className="w-5 h-5 text-accent-blue" />
        </div>
        <div>
          <p className="text-white font-semibold text-sm leading-tight">FraudShield</p>
          <p className="text-surface-500 text-[10px] font-mono uppercase tracking-widest text-gray-400">
            PFA · XGBoost
          </p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-150
               ${isActive
                 ? "bg-accent-blue/15 text-accent-blue border border-accent-blue/20"
                 : "text-gray-400 hover:bg-surface-600 hover:text-white"
               }`
            }
          >
            <Icon className="w-4 h-4 flex-shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-6 py-4 border-t border-surface-500">
        <p className="text-xs text-gray-500">Dataset PaySim · Kaggle</p>
        <p className="text-xs text-gray-600 font-mono">v1.0.0</p>
      </div>
    </aside>
  );
}