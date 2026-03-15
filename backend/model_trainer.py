"""
model_trainer.py — Entraînement et sauvegarde du modèle XGBoost
================================================================
Utilisation :
    python model_trainer.py --data <chemin_vers_paysim.csv>
 
Le script :
  1. Charge le dataset PaySim (CSV Kaggle).
  2. Applique le feature engineering (balance_diff, etc.).
  3. Rééquilibre les classes avec SMOTE.
  4. Entraîne un XGBClassifier.
  5. Sauvegarde le modèle (model.joblib) et les méta-données (model_meta.joblib).
"""
 
import argparse
import json
import logging
from pathlib import Path
 
import joblib
import numpy as np
import pandas as pd
from imblearn.over_sampling import SMOTE
from sklearn.metrics import classification_report, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder
from xgboost import XGBClassifier
 
logging.basicConfig(level=logging.INFO, format="%(asctime)s  %(levelname)s  %(message)s")
log = logging.getLogger(__name__)
 
# ---------------------------------------------------------------------------
# Colonnes utilisées par le modèle
# ---------------------------------------------------------------------------
FEATURE_COLS = [
    "amount",
    "oldbalanceOrg",
    "newbalanceOrig",
    "oldbalanceDest",
    "newbalanceDest",
    "type_encoded",
    "balance_diff_orig",    # feature engineered
    "balance_diff_dest",    # feature engineered
    "amount_ratio_orig",    # feature engineered
]
 
# Mapping type → entier  (seules TRANSFER et CASH_OUT génèrent de la fraude dans PaySim)
TYPE_MAP = {"TRANSFER": 1, "CASH_OUT": 2, "PAYMENT": 0, "CASH_IN": 0, "DEBIT": 0}
 
# Moyennes historiques utilisées par le dashboard Radar Chart
# (calculées à la volée lors de l'entraînement et sauvegardées dans model_meta)
HISTORICAL_MEANS: dict[str, float] = {}
 
 
def load_and_engineer(csv_path: str) -> pd.DataFrame:
    """Charge le CSV PaySim et crée les features dérivées."""
    log.info("Chargement du dataset : %s", csv_path)
    df = pd.read_csv(csv_path)
 
    # Filtrer uniquement les transactions TRANSFER et CASH_OUT (fraude possible)
    df = df[df["type"].isin(["TRANSFER", "CASH_OUT"])].copy()
    log.info("Transactions TRANSFER/CASH_OUT : %d", len(df))
 
    # Encodage du type
    df["type_encoded"] = df["type"].map(TYPE_MAP).fillna(0).astype(int)
 
    # Feature engineering
    df["balance_diff_orig"] = df["oldbalanceOrg"] - df["newbalanceOrig"]
    df["balance_diff_dest"] = df["newbalanceDest"] - df["oldbalanceDest"]
    df["amount_ratio_orig"] = df["amount"] / (df["oldbalanceOrg"] + 1)  # +1 évite la div/0
 
    return df
 
 
def train(csv_path: str, output_dir: str = ".") -> None:
    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
 
    df = load_and_engineer(csv_path)
 
    X = df[FEATURE_COLS]
    y = df["isFraud"]
 
    log.info("Distribution des classes avant SMOTE : %s", dict(y.value_counts()))
 
    # --- Train / test split ---
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
 
    # --- SMOTE pour rééquilibrer les classes ---
    log.info("Application de SMOTE…")
    smote = SMOTE(random_state=42, k_neighbors=5)
    X_res, y_res = smote.fit_resample(X_train, y_train)
    log.info("Distribution après SMOTE : %s", dict(pd.Series(y_res).value_counts()))
 
    # --- Entraînement XGBoost ---
    log.info("Entraînement XGBClassifier…")
    model = XGBClassifier(
        n_estimators=300,
        max_depth=6,
        learning_rate=0.05,
        subsample=0.8,
        colsample_bytree=0.8,
        scale_pos_weight=1,          # rééquilibrage déjà fait par SMOTE
        eval_metric="logloss",
        random_state=42,
        n_jobs=-1,
    )
    model.fit(
        X_res, y_res,
        eval_set=[(X_test, y_test)],
        verbose=False,
    )
 
    # --- Évaluation ---
    y_pred = model.predict(X_test)
    y_prob = model.predict_proba(X_test)[:, 1]
    log.info("\n%s", classification_report(y_test, y_pred, target_names=["Normal", "Fraud"]))
    log.info("ROC-AUC : %.4f", roc_auc_score(y_test, y_prob))
 
    # --- Feature importance normalisée ---
    raw_importance = model.feature_importances_
    total = raw_importance.sum()
    feature_importance = {
        col: round(float(imp / total), 4)
        for col, imp in zip(FEATURE_COLS, raw_importance)
    }
    log.info("Feature importance : %s", json.dumps(feature_importance, indent=2))
 
    # --- Moyennes historiques pour le Radar Chart ---
    historical_means = {col: float(X[col].mean()) for col in FEATURE_COLS}
 
    # --- Sauvegarde ---
    model_path = output_dir / "model.joblib"
    meta_path = output_dir / "model_meta.joblib"
 
    joblib.dump(model, model_path)
    joblib.dump(
        {
            "feature_cols": FEATURE_COLS,
            "type_map": TYPE_MAP,
            "feature_importance": feature_importance,
            "historical_means": historical_means,
        },
        meta_path,
    )
    log.info("Modèle sauvegardé : %s", model_path)
    log.info("Méta-données sauvegardées : %s", meta_path)
 
 
if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Entraîne le modèle XGBoost sur PaySim.")
    parser.add_argument("--data", required=True, help="Chemin vers PS_20174392719_1491204439457_log.csv")
    parser.add_argument("--output", default=".", help="Dossier de sortie pour model.joblib")
    args = parser.parse_args()
    train(args.data, args.output)
 