"""
schemas.py — Modèles Pydantic pour la validation des données
Définit les structures d'entrée/sortie des endpoints FastAPI.
"""
 
from pydantic import BaseModel, Field
from typing import Literal
 
 
# ---------------------------------------------------------------------------
# Enum des types de transactions PaySim
# ---------------------------------------------------------------------------
TransactionType = Literal["TRANSFER", "CASH_OUT", "PAYMENT", "CASH_IN", "DEBIT"]
 
 
# ---------------------------------------------------------------------------
# Requête d'une prédiction de fraude
# ---------------------------------------------------------------------------
class TransactionRequest(BaseModel):
    """Corps de la requête POST /predict."""
 
    type: TransactionType = Field(
        ...,
        description="Type de transaction (seuls TRANSFER et CASH_OUT sont à risque élevé).",
        example="TRANSFER",
    )
    amount: float = Field(..., gt=0, description="Montant de la transaction.", example=250000.0)
    oldbalanceOrg: float = Field(..., ge=0, description="Solde de l'expéditeur avant transaction.", example=300000.0)
    newbalanceOrig: float = Field(..., ge=0, description="Solde de l'expéditeur après transaction.", example=50000.0)
    oldbalanceDest: float = Field(..., ge=0, description="Solde du destinataire avant transaction.", example=0.0)
    newbalanceDest: float = Field(..., ge=0, description="Solde du destinataire après transaction.", example=250000.0)
 
 
# ---------------------------------------------------------------------------
# Réponse d'une prédiction de fraude
# ---------------------------------------------------------------------------
class PredictionResponse(BaseModel):
    """Corps de la réponse POST /predict."""
 
    is_fraud: bool = Field(..., description="True si la transaction est prédite frauduleuse.")
    fraud_probability: float = Field(..., ge=0.0, le=1.0, description="Probabilité de fraude [0, 1].")
    risk_level: Literal["HIGH", "SUSPECT", "NORMAL"] = Field(
        ..., description="Niveau de risque : HIGH >80%, SUSPECT 50-80%, NORMAL <50%."
    )
    feature_importance: dict[str, float] = Field(
        ..., description="Contribution normalisée de chaque feature à la décision."
    )
    transaction_vs_avg: dict[str, float] = Field(
        ..., description="Ratio valeur_transaction / moyenne_historique (pour le Radar Chart)."
    )
 
 
# ---------------------------------------------------------------------------
# Réponse des statistiques globales (endpoint /stats)
# ---------------------------------------------------------------------------
class GlobalStats(BaseModel):
    """Corps de la réponse GET /stats."""
 
    total_transactions: int
    total_frauds: int
    total_amount_secured: float          # somme des montants frauduleux bloqués
    fraud_rate_pct: float                # pourcentage de fraude
    type_risk: list[dict]                # [{type, fraud_count, total_count}]
    recent_transactions: list[dict]      # 20 dernières transactions analysées
 