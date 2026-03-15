"""
main.py — Application FastAPI : détection de fraudes financières
=================================================================
Endpoints :
    POST /predict   → prédiction sur une transaction
    GET  /stats     → KPIs globaux pour le dashboard
    GET  /health    → vérification de l'état du service
 
Lancement :
    uvicorn main:app --reload --port 8000
"""
 
import logging
import random
import time
from collections import deque
from pathlib import Path
from typing import Any
 
import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
 
from schemas import GlobalStats, PredictionResponse, TransactionRequest
 
logging.basicConfig(level=logging.INFO, format="%(asctime)s  %(levelname)s  %(message)s")
log = logging.getLogger(__name__)
 
# ---------------------------------------------------------------------------
# Initialisation FastAPI
# ---------------------------------------------------------------------------
app = FastAPI(
    title="Fraud Detection API",
    description="API de détection d'anomalies financières basée sur XGBoost + PaySim.",
    version="1.0.0",
)
 
# CORS — autorise le frontend React (développement)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
 
# ---------------------------------------------------------------------------
# Chargement du modèle et des méta-données
# ---------------------------------------------------------------------------
MODEL_PATH = Path(__file__).parent / "model.joblib"
META_PATH = Path(__file__).parent / "model_meta.joblib"
 
model = None
meta: dict[str, Any] = {}
 
@app.on_event("startup")
def load_model() -> None:
    global model, meta
    if MODEL_PATH.exists() and META_PATH.exists():
        model = joblib.load(MODEL_PATH)
        meta = joblib.load(META_PATH)
        log.info("Modèle chargé depuis %s", MODEL_PATH)
    else:
        log.warning(
            "Fichiers model.joblib / model_meta.joblib introuvables. "
            "Lancez d'abord : python model_trainer.py --data <paysim.csv>"
        )
        # Fournit des valeurs par défaut pour que l'API reste utilisable sans modèle
        meta = {
            "feature_cols": [
                "amount", "oldbalanceOrg", "newbalanceOrig",
                "oldbalanceDest", "newbalanceDest",
                "type_encoded", "balance_diff_orig",
                "balance_diff_dest", "amount_ratio_orig",
            ],
            "type_map": {"TRANSFER": 1, "CASH_OUT": 2, "PAYMENT": 0, "CASH_IN": 0, "DEBIT": 0},
            "feature_importance": {
                "amount": 0.22, "oldbalanceOrg": 0.18, "newbalanceOrig": 0.15,
                "oldbalanceDest": 0.10, "newbalanceDest": 0.10,
                "type_encoded": 0.05, "balance_diff_orig": 0.08,
                "balance_diff_dest": 0.07, "amount_ratio_orig": 0.05,
            },
            "historical_means": {
                "amount": 179861.9, "oldbalanceOrg": 833883.1,
                "newbalanceOrig": 855113.7, "oldbalanceDest": 1100701.7,
                "newbalanceDest": 1224996.4, "type_encoded": 1.4,
                "balance_diff_orig": 0.0, "balance_diff_dest": 0.0,
                "amount_ratio_orig": 1.0,
            },
        }
 
 
# ---------------------------------------------------------------------------
# Mémoire des transactions (ring buffer de 200 entrées)
# ---------------------------------------------------------------------------
transaction_log: deque = deque(maxlen=200)
 
# Compteurs globaux mis à jour à chaque appel /predict
counters = {
    "total": 0,
    "frauds": 0,
    "amount_secured": 0.0,
    "by_type": {t: {"total": 0, "fraud": 0} for t in ["TRANSFER", "CASH_OUT", "PAYMENT", "CASH_IN", "DEBIT"]},
}
 
 
# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def _engineer_features(tx: TransactionRequest) -> pd.DataFrame:
    """Construit le DataFrame de features à partir de la requête."""
    type_encoded = meta["type_map"].get(tx.type, 0)
    balance_diff_orig = tx.oldbalanceOrg - tx.newbalanceOrig
    balance_diff_dest = tx.newbalanceDest - tx.oldbalanceDest
    amount_ratio_orig = tx.amount / (tx.oldbalanceOrg + 1)
 
    row = {
        "amount": tx.amount,
        "oldbalanceOrg": tx.oldbalanceOrg,
        "newbalanceOrig": tx.newbalanceOrig,
        "oldbalanceDest": tx.oldbalanceDest,
        "newbalanceDest": tx.newbalanceDest,
        "type_encoded": type_encoded,
        "balance_diff_orig": balance_diff_orig,
        "balance_diff_dest": balance_diff_dest,
        "amount_ratio_orig": amount_ratio_orig,
    }
    return pd.DataFrame([row])[meta["feature_cols"]]
 
 
def _risk_level(prob: float) -> str:
    if prob > 0.80:
        return "HIGH"
    if prob > 0.50:
        return "SUSPECT"
    return "NORMAL"
 
 
def _transaction_vs_avg(tx_values: dict[str, float]) -> dict[str, float]:
    """
    Calcule le ratio transaction / moyenne historique pour chaque feature.
    Utilisé par le Radar Chart du frontend.
    """
    means = meta.get("historical_means", {})
    return {
        k: round(float(v) / (means.get(k, 1) + 1e-9), 4)
        for k, v in tx_values.items()
    }
 
 
# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------
@app.get("/health", tags=["système"])
def health_check():
    return {"status": "ok", "model_loaded": model is not None}
 
 
@app.post("/predict", response_model=PredictionResponse, tags=["prédiction"])
def predict(tx: TransactionRequest):
    """
    Prédit si une transaction est frauduleuse.
 
    - **is_fraud** : décision binaire
    - **fraud_probability** : score de confiance [0, 1]
    - **risk_level** : HIGH / SUSPECT / NORMAL
    - **feature_importance** : contribution de chaque variable
    - **transaction_vs_avg** : ratio vs moyennes historiques (Radar Chart)
    """
    X = _engineer_features(tx)
 
    if model is not None:
        prob = float(model.predict_proba(X)[0, 1])
        is_fraud = bool(prob > 0.5)
    else:
        # Simulation déterministe si le modèle n'est pas encore entraîné
        is_fraud = tx.type in ("TRANSFER", "CASH_OUT") and tx.newbalanceDest == 0
        prob = 0.92 if is_fraud else round(random.uniform(0.01, 0.45), 4)
 
    risk = _risk_level(prob)
 
    # Enregistrement dans le log
    entry = {
        "id": f"TX{int(time.time() * 1000)}",
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "type": tx.type,
        "amount": tx.amount,
        "is_fraud": is_fraud,
        "fraud_probability": round(prob, 4),
        "risk_level": risk,
    }
    transaction_log.appendleft(entry)
 
    # Mise à jour des compteurs
    counters["total"] += 1
    counters["by_type"][tx.type]["total"] += 1
    if is_fraud:
        counters["frauds"] += 1
        counters["amount_secured"] += tx.amount
        counters["by_type"][tx.type]["fraud"] += 1
 
    # Feature importance depuis les méta-données du modèle
    feature_importance = meta.get("feature_importance", {})
 
    # Valeurs brutes de la transaction pour le radar
    tx_values = {col: float(X[col].iloc[0]) for col in meta["feature_cols"]}
    radar_data = _transaction_vs_avg(tx_values)
 
    return PredictionResponse(
        is_fraud=is_fraud,
        fraud_probability=round(prob, 4),
        risk_level=risk,
        feature_importance=feature_importance,
        transaction_vs_avg=radar_data,
    )
 
 
@app.get("/stats", response_model=GlobalStats, tags=["dashboard"])
def get_stats():
    """
    Renvoie les KPIs globaux et les 20 dernières transactions pour le dashboard.
    """
    total = counters["total"] or 1  # évite division par zéro
    fraud_rate = round(counters["frauds"] / total * 100, 2)
 
    type_risk = [
        {
            "type": t,
            "fraud_count": v["fraud"],
            "total_count": v["total"],
            "fraud_rate": round(v["fraud"] / (v["total"] or 1) * 100, 2),
        }
        for t, v in counters["by_type"].items()
        if v["total"] > 0
    ]
 
    return GlobalStats(
        total_transactions=counters["total"],
        total_frauds=counters["frauds"],
        total_amount_secured=round(counters["amount_secured"], 2),
        fraud_rate_pct=fraud_rate,
        type_risk=type_risk,
        recent_transactions=list(transaction_log)[:20],
    )
 
 
@app.delete("/stats/reset", tags=["système"])
def reset_stats():
    """Remet à zéro les compteurs et le log (utile pour les démos)."""
    transaction_log.clear()
    counters["total"] = 0
    counters["frauds"] = 0
    counters["amount_secured"] = 0.0
    for t in counters["by_type"]:
        counters["by_type"][t] = {"total": 0, "fraud": 0}
    return {"status": "reset"}