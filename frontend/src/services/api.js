/**
 * api.js — Couche de service pour les appels à l'API FastAPI
 * Centralise tous les fetch() et gère les erreurs.
 */

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

// ---------------------------------------------------------------------------
// Helper fetch avec gestion d'erreur centralisée
// ---------------------------------------------------------------------------
async function apiFetch(path, options = {}) {
  const url = `${BASE_URL}${path}`;
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`API ${res.status}: ${detail}`);
  }
  return res.json();
}

// ---------------------------------------------------------------------------
// POST /predict — Analyse une transaction
// ---------------------------------------------------------------------------
export async function predictTransaction(transaction) {
  return apiFetch("/predict", {
    method: "POST",
    body: JSON.stringify(transaction),
  });
}

// ---------------------------------------------------------------------------
// GET /stats — KPIs et données du dashboard
// ---------------------------------------------------------------------------
export async function getStats() {
  return apiFetch("/stats");
}

// ---------------------------------------------------------------------------
// GET /health — Vérifie que l'API est disponible
// ---------------------------------------------------------------------------
export async function getHealth() {
  return apiFetch("/health");
}

// ---------------------------------------------------------------------------
// DELETE /stats/reset — Remet les compteurs à zéro
// ---------------------------------------------------------------------------
export async function resetStats() {
  return apiFetch("/stats/reset", { method: "DELETE" });
}