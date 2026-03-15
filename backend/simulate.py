"""
simulate.py — Simulateur de transactions en temps réel
=======================================================
Génère des appels API vers /predict pour animer les graphiques du dashboard.
 
Utilisation :
    python simulate.py                        # 50 transactions, délai 1 s
    python simulate.py --count 200 --delay 0.5
    python simulate.py --fraud-rate 0.3       # 30 % de transactions frauduleuses
 
Le script simule les deux scénarios frauduleux connus de PaySim :
    - TRANSFER : vider le compte d'origine vers un nouveau compte (newbalanceDest ≈ amount)
    - CASH_OUT : retirer en espèces, solde destination reste 0
"""
 
import argparse
import random
import time
 
import httpx
 
API_BASE = "http://localhost:8000"
 
# ---------------------------------------------------------------------------
# Gabarits de transactions normales et frauduleuses
# ---------------------------------------------------------------------------
 
def _normal_transaction() -> dict:
    """Génère une transaction normale aléatoire."""
    tx_type = random.choices(
        ["TRANSFER", "CASH_OUT", "PAYMENT", "CASH_IN", "DEBIT"],
        weights=[0.25, 0.25, 0.30, 0.15, 0.05],
    )[0]
    amount = round(random.uniform(100, 50_000), 2)
    old_orig = round(random.uniform(amount, amount * 5), 2)
    new_orig = round(old_orig - amount, 2)
    old_dest = round(random.uniform(0, 100_000), 2)
    new_dest = round(old_dest + amount, 2)
    return {
        "type": tx_type,
        "amount": amount,
        "oldbalanceOrg": old_orig,
        "newbalanceOrig": new_orig,
        "oldbalanceDest": old_dest,
        "newbalanceDest": new_dest,
    }
 
 
def _fraud_transaction() -> dict:
    """
    Génère une transaction frauduleuse réaliste basée sur les patterns PaySim.
    Pattern 1 (TRANSFER) : transfert du solde entier, destination vierge.
    Pattern 2 (CASH_OUT) : retrait du solde entier, destination reste à 0.
    """
    pattern = random.choice(["TRANSFER", "CASH_OUT"])
    old_orig = round(random.uniform(100_000, 2_000_000), 2)
    amount = round(old_orig * random.uniform(0.85, 1.0), 2)  # vider presque tout
    new_orig = round(old_orig - amount, 2)
 
    if pattern == "TRANSFER":
        old_dest = 0.0
        new_dest = amount  # destination passe de 0 → montant (caractéristique de fraude)
    else:  # CASH_OUT
        old_dest = round(random.uniform(0, 5000), 2)
        new_dest = 0.0  # le destinataire ne reçoit rien (cash out via mule)
 
    return {
        "type": pattern,
        "amount": amount,
        "oldbalanceOrg": old_orig,
        "newbalanceOrig": new_orig,
        "oldbalanceDest": old_dest,
        "newbalanceDest": new_dest,
    }
 
 
# ---------------------------------------------------------------------------
# Runner principal
# ---------------------------------------------------------------------------
 
def run_simulation(count: int, delay: float, fraud_rate: float) -> None:
    print(f"🚀  Simulation démarrée — {count} transactions, délai {delay}s, taux fraude {fraud_rate*100:.0f}%")
    print(f"📡  API cible : {API_BASE}/predict\n")
 
    fraud_count = 0
    errors = 0
 
    with httpx.Client(base_url=API_BASE, timeout=10) as client:
        for i in range(1, count + 1):
            is_fraud_target = random.random() < fraud_rate
            payload = _fraud_transaction() if is_fraud_target else _normal_transaction()
 
            try:
                response = client.post("/predict", json=payload)
                response.raise_for_status()
                result = response.json()
 
                risk_emoji = {"HIGH": "🔴", "SUSPECT": "🟡", "NORMAL": "🟢"}.get(
                    result["risk_level"], "⚪"
                )
                if result["is_fraud"]:
                    fraud_count += 1
 
                print(
                    f"[{i:>4}/{count}] {risk_emoji} {payload['type']:<10} "
                    f"amount={payload['amount']:>12,.2f}  "
                    f"prob={result['fraud_probability']:.3f}  "
                    f"risk={result['risk_level']}"
                )
 
            except httpx.ConnectError:
                print(f"[{i:>4}] ❌  Connexion refusée — le serveur FastAPI est-il démarré ?")
                errors += 1
                if errors >= 3:
                    print("Trop d'erreurs consécutives. Arrêt de la simulation.")
                    break
            except httpx.HTTPStatusError as exc:
                print(f"[{i:>4}] ⚠️  HTTP {exc.response.status_code} : {exc.response.text[:120]}")
 
            time.sleep(delay)
 
    print(f"\n✅  Simulation terminée — {fraud_count} fraudes détectées sur {count} transactions.")
 
 
if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Simulateur de transactions PaySim → API Fraud Detection")
    parser.add_argument("--count", type=int, default=50, help="Nombre de transactions à envoyer")
    parser.add_argument("--delay", type=float, default=1.0, help="Délai entre les requêtes (secondes)")
    parser.add_argument("--fraud-rate", type=float, default=0.15, help="Proportion de transactions frauduleuses (0.0 → 1.0)")
    parser.add_argument("--api", type=str, default="http://localhost:8000", help="URL de base de l'API")
    args = parser.parse_args()
 
    API_BASE = args.api
    run_simulation(args.count, args.delay, args.fraud_rate)