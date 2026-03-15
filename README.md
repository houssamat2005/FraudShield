# FraudShield — Détection d'Anomalies Financières (PFA)

Application Full-Stack de détection de fraudes basée sur XGBoost + PaySim.

---

## Architecture

```
fraud-detection-pfa/
├── backend/
│   ├── main.py            # FastAPI — endpoints /predict et /stats
│   ├── model_trainer.py   # Entraînement XGBoost + SMOTE
│   ├── schemas.py         # Modèles Pydantic
│   ├── simulate.py        # Simulateur de transactions
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── pages/         # Dashboard · Monitor · Analysis
    │   ├── components/    # Sidebar · Header · KPICard · Charts · Table
    │   └── services/api.js
    ├── tailwind.config.js
    └── package.json
```

---

## Démarrage rapide

### 1. Backend

```bash
cd backend
pip install -r requirements.txt

# (Optionnel) Entraîner le modèle sur PaySim
# Téléchargez PS_20174392719_1491204439457_log.csv depuis Kaggle
python model_trainer.py --data PS_20174392719_1491204439457_log.csv

# Lancer l'API (le modèle fonctionne aussi sans entraînement préalable)
uvicorn main:app --reload --port 8000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
# → http://localhost:5173
```

### 3. Simulateur (optionnel)

```bash
cd backend
python simulate.py --count 100 --delay 0.8 --fraud-rate 0.2
```

---

## Endpoints API

| Méthode | Route          | Description                              |
|---------|----------------|------------------------------------------|
| POST    | `/predict`     | Analyse une transaction, retourne le score de fraude |
| GET     | `/stats`       | KPIs globaux + 20 dernières transactions |
| GET     | `/health`      | État du service                          |
| DELETE  | `/stats/reset` | Réinitialise les compteurs               |

---

## Dataset

[PaySim — Synthetic Financial Datasets for Fraud Detection](https://www.kaggle.com/datasets/ealaxi/paysim1)

Fichier attendu : `PS_20174392719_1491204439457_log.csv`