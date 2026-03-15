/**
 * App.jsx — Routeur principal + Layout avec Sidebar
 */

import { BrowserRouter, Routes, Route } from "react-router-dom";
import Sidebar   from "./components/Sidebar";
import Dashboard from "./pages/Dashboard";
import Monitor   from "./pages/Monitor";
import Analysis  from "./pages/Analysis";

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen bg-surface-900">
        {/* Sidebar fixe */}
        <Sidebar />

        {/* Zone de contenu principale */}
        <div className="flex-1 ml-60 min-h-screen">
          <Routes>
            <Route path="/"         element={<Dashboard />} />
            <Route path="/monitor"  element={<Monitor />}   />
            <Route path="/analysis" element={<Analysis />}  />
          </Routes>
        </div>
      </div>
    </BrowserRouter>
  );
}