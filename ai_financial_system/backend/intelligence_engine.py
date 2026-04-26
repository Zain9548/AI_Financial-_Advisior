"""
AI Financial Intelligence & Risk Detection System
Core Engine — All 9 Features
"""

import numpy as np
import joblib
import os

MODEL_DIR = os.path.join(os.path.dirname(__file__), "../models")

# ─────────────────────────────────────────────
# LOAD MODELS (lazy, once)
# ─────────────────────────────────────────────
_models = {}

def _load():
    if _models:
        return
    try:
        _models["scaler"]    = joblib.load(f"{MODEL_DIR}/scaler.pkl")
        _models["rf"]        = joblib.load(f"{MODEL_DIR}/risk_classifier.pkl")
        _models["xgb"]       = joblib.load(f"{MODEL_DIR}/expense_forecaster.pkl")
        _models["iso"]       = joblib.load(f"{MODEL_DIR}/anomaly_detector.pkl")
        _models["le"]        = joblib.load(f"{MODEL_DIR}/risk_label_encoder.pkl")
        _models["feat_cols"] = joblib.load(f"{MODEL_DIR}/feature_cols.pkl")
        _models["exp_cols"]  = joblib.load(f"{MODEL_DIR}/expense_cols.pkl")
    except FileNotFoundError:
        raise RuntimeError(
            "Models not found. Run  python backend/train_models.py  first."
        )

# ─────────────────────────────────────────────
# HELPER — build feature vector
# ─────────────────────────────────────────────
def _build_vector(d: dict) -> np.ndarray:
    _load()
    cols = _models["feat_cols"]
    return np.array([[float(d.get(c, 0)) for c in cols]])

# ─────────────────────────────────────────────
# FEATURE 1 — Financial Health Score
# ─────────────────────────────────────────────
def calc_financial_health_score(d: dict) -> dict:
    income   = float(d.get("monthly_income", 1))
    expenses = float(d.get("monthly_expenses", 0))
    savings  = float(d.get("savings", 0))
    emi      = float(d.get("monthly_emi", 0))
    credit   = float(d.get("credit_score", 300))
    dti      = float(d.get("debt_to_income_ratio", 0))

    # Component scores (0–100 each)
    savings_ratio  = savings / income if income else 0
    expense_ratio  = expenses / income if income else 1

    s_score  = min(savings_ratio  / 0.30 * 30, 30)   # max 30 pts
    e_score  = max(30 - (expense_ratio - 0.50) * 60, 0) if expense_ratio > 0.50 else 30
    c_score  = min((credit - 300) / 550 * 25, 25)    # max 25 pts
    d_score  = max(15 - dti * 30, 0)                 # max 15 pts

    total = round(s_score + e_score + c_score + d_score, 1)
    total = max(0, min(100, total))

    if total >= 80:
        grade, color = "Excellent 🟢", "#22c55e"
    elif total >= 60:
        grade, color = "Good 🟡", "#eab308"
    elif total >= 40:
        grade, color = "Fair 🟠", "#f97316"
    else:
        grade, color = "Poor 🔴", "#ef4444"

    return {
        "score": total,
        "grade": grade,
        "color": color,
        "breakdown": {
            "Savings Component":  round(s_score, 1),
            "Expense Component":  round(e_score, 1),
            "Credit Component":   round(c_score, 1),
            "Debt Component":     round(d_score, 1),
        }
    }

# ─────────────────────────────────────────────
# FEATURE 2 — Expense Forecasting
# ─────────────────────────────────────────────
def forecast_expense(d: dict) -> dict:
    _load()
    X_raw    = _build_vector(d)
    X_scaled = _models["scaler"].transform(X_raw)
    pred     = float(_models["xgb"].predict(X_scaled)[0])
    current  = float(d.get("monthly_expenses", 0))
    change   = pred - current
    pct      = (change / current * 100) if current else 0

    months = []
    for i in range(1, 7):
        months.append({
            "month": f"Month +{i}",
            "predicted": round(pred * (1 + pct/100 * i * 0.15), 0)
        })

    return {
        "next_month_expense":  round(pred, 0),
        "current_expense":     current,
        "change":              round(change, 0),
        "change_pct":          round(pct, 1),
        "trend":               "Rising ↑" if change > 0 else "Falling ↓",
        "six_month_forecast":  months
    }

# ─────────────────────────────────────────────
# FEATURE 3 — Anomaly Detection
# ─────────────────────────────────────────────
def detect_anomaly(d: dict) -> dict:
    _load()
    exp_cols = _models["exp_cols"]
    X_exp    = np.array([[float(d.get(c, 0)) for c in exp_cols]])
    result   = _models["iso"].predict(X_exp)[0]
    score    = _models["iso"].decision_function(X_exp)[0]
    is_anomaly = bool(result)== -1

    # Find which category is highest
    expenses = {c: float(d.get(c, 0)) for c in exp_cols}
    top_cat  = max(expenses, key=expenses.get)

    alerts = []
    total_expense = float(d.get("monthly_expenses", 1))
    for cat, val in expenses.items():
        ratio = val / total_expense if total_expense else 0
        safe  = {"food_expense": 0.30, "rent_expense": 0.35,
                 "transport_expense": 0.10, "shopping_expense": 0.10,
                 "bills_expense": 0.10, "healthcare_expense": 0.08,
                 "entertainment_expense": 0.07}
        limit = safe.get(cat, 0.15)
        if ratio > limit:
            alerts.append({
                "category": cat.replace("_expense", "").title(),
                "amount":   round(val, 0),
                "ratio":    round(ratio * 100, 1),
                "limit":    round(limit * 100, 1),
                "excess":   round((ratio - limit) * 100, 1)
            })

    return {
        "is_anomaly":    is_anomaly,
        "anomaly_score": round(float(score), 4),
        "status":        "⚠️ Anomaly Detected" if is_anomaly else "✅ Normal Spending",
        "top_category":  top_cat.replace("_expense", "").title(),
        "alerts":        alerts,
        "expense_breakdown": {
            c.replace("_expense", "").title(): float(d.get(c, 0))
            for c in exp_cols
        }
    }

# ─────────────────────────────────────────────
# FEATURE 4 — Risk Level Detection
# ─────────────────────────────────────────────
def detect_risk_level(d: dict) -> dict:
    _load()
    X_raw    = _build_vector(d)
    X_scaled = _models["scaler"].transform(X_raw)
    pred_idx = _models["rf"].predict(X_scaled)[0]
    proba    = _models["rf"].predict_proba(X_scaled)[0]
    label    = _models["le"].inverse_transform([pred_idx])[0]
    classes  = _models["le"].classes_

    risk_colors = {"Low": "#22c55e", "Medium": "#eab308", "High": "#ef4444"}
    risk_icons  = {"Low": "🟢", "Medium": "🟡", "High": "🔴"}

    return {
        "risk_level":   label,
        "color":        risk_colors.get(label, "#999"),
        "icon":         risk_icons.get(label, "⚪"),
        "probabilities": {
            classes[i]: round(float(proba[i]) * 100, 1)
            for i in range(len(classes))
        },
        "confidence":   round(float(max(proba)) * 100, 1)
    }

# ─────────────────────────────────────────────
# FEATURE 5 — Recommendation Engine
# ─────────────────────────────────────────────
def generate_recommendations(d: dict, score_result: dict, risk_result: dict) -> dict:
    income  = float(d.get("monthly_income", 1))
    expense = float(d.get("monthly_expenses", 0))
    savings = float(d.get("savings", 0))
    emi     = float(d.get("monthly_emi", 0))
    credit  = float(d.get("credit_score", 300))
    dti     = float(d.get("debt_to_income_ratio", 0))
    score   = score_result.get("score", 0)
    risk    = risk_result.get("risk_level", "High")

    recs = []

    # Savings
    sv_ratio = savings / income if income else 0
    if sv_ratio < 0.10:
        recs.append({
            "priority": "🔴 Critical",
            "category": "Savings",
            "advice":   f"Save at least ₹{income*0.20:,.0f}/month (20% rule). Currently saving only ₹{savings:,.0f}.",
            "impact":   "Score +12 pts"
        })
    elif sv_ratio < 0.20:
        recs.append({
            "priority": "🟡 Important",
            "category": "Savings",
            "advice":   f"Increase savings to ₹{income*0.20:,.0f}/month. You're at {sv_ratio*100:.1f}%.",
            "impact":   "Score +6 pts"
        })

    # EMI / Loan
    if emi / income > 0.40:
        recs.append({
            "priority": "🔴 Critical",
            "category": "Loan",
            "advice":   f"EMI is {emi/income*100:.1f}% of income — dangerously high. Avoid new loans.",
            "impact":   "Reduces risk to Medium"
        })
    elif emi / income > 0.25:
        recs.append({
            "priority": "🟡 Important",
            "category": "Loan",
            "advice":   "Consider prepaying loans to reduce EMI burden below 25% of income.",
            "impact":   "Score +8 pts"
        })

    # Credit
    if credit < 600:
        recs.append({
            "priority": "🔴 Critical",
            "category": "Credit Score",
            "advice":   f"Credit score {credit} is poor. Pay all EMIs on time. Avoid new credit cards.",
            "impact":   "Score +10 pts in 6 months"
        })
    elif credit < 700:
        recs.append({
            "priority": "🟡 Important",
            "category": "Credit Score",
            "advice":   f"Credit score {credit} is average. Clear outstanding dues to reach 750+.",
            "impact":   "Unlock better loan rates"
        })

    # Expense ratio
    exp_r = expense / income if income else 1
    if exp_r > 0.80:
        recs.append({
            "priority": "🔴 Critical",
            "category": "Expenses",
            "advice":   f"Spending {exp_r*100:.1f}% of income. Cut non-essential expenses by ₹{(exp_r-0.70)*income:,.0f}.",
            "impact":   "Score +15 pts"
        })

    # Shopping
    shop = float(d.get("shopping_expense", 0))
    ent  = float(d.get("entertainment_expense", 0))
    if (shop + ent) / income > 0.15:
        recs.append({
            "priority": "🟢 Suggestion",
            "category": "Lifestyle",
            "advice":   f"Shopping + Entertainment = ₹{shop+ent:,.0f}. Reduce by 30% to free up cash.",
            "impact":   f"Save ₹{(shop+ent)*0.30:,.0f}/month"
        })

    # Investment
    if score >= 60 and savings > 0:
        recs.append({
            "priority": "🟢 Suggestion",
            "category": "Investment",
            "advice":   "Start SIP in mutual funds with ₹500–₹2,000/month for long-term wealth.",
            "impact":   "Wealth growth 12–15% annually"
        })

    # Emergency fund
    if risk == "High":
        recs.append({
            "priority": "🔴 Critical",
            "category": "Emergency Fund",
            "advice":   f"Build emergency fund = 6× monthly expenses (₹{expense*6:,.0f}). Start now.",
            "impact":   "Financial safety net"
        })

    return {
        "total_recommendations": len(recs),
        "recommendations": recs
    }

# ─────────────────────────────────────────────
# FEATURE 7 — Future Financial Projection
# ─────────────────────────────────────────────
def project_future(d: dict) -> dict:
    income   = float(d.get("monthly_income", 0))
    expense  = float(d.get("monthly_expenses", 0))
    savings  = float(d.get("savings", 0))
    exp_tr   = float(d.get("expense_trend", 0))
    sav_tr   = float(d.get("savings_trend", 0))

    monthly_net = income - expense
    projections = []
    cum_savings = savings

    for m in range(1, 25):
        adj_expense = expense * (1 + exp_tr * m * 0.01)
        adj_savings = monthly_net - (adj_expense - expense)
        cum_savings += max(adj_savings, 0)
        if m in [3, 6, 12, 18, 24]:
            projections.append({
                "months":          m,
                "label":           f"{m} Months",
                "projected_savings": round(cum_savings, 0),
                "monthly_surplus": round(adj_savings, 0)
            })

    # Annual income growth scenario (5% raise)
    bonus_savings = savings + (income * 1.05 - expense) * 12
    return {
        "current_savings":    savings,
        "monthly_surplus":    round(monthly_net, 0),
        "projections":        projections,
        "with_5pct_raise":    round(bonus_savings, 0),
        "expense_trend_pct":  round(exp_tr, 2)
    }

# ─────────────────────────────────────────────
# FEATURE 8 — Scenario Simulation
# ─────────────────────────────────────────────
def simulate_scenario(d: dict, scenarios: list) -> list:
    results = []
    for sc in scenarios:
        modified = dict(d)
        label    = sc.get("label", "Scenario")
        changes  = sc.get("changes", {})
        for key, val in changes.items():
            modified[key] = float(modified.get(key, 0)) + float(val)

        # Recalc derived fields
        inc  = float(modified.get("monthly_income", 1))
        exp  = float(modified.get("monthly_expenses", 0))
        sav  = float(modified.get("savings", 0))
        emi  = float(modified.get("monthly_emi", 0))
        modified["expense_ratio"]        = exp / inc if inc else 1
        modified["savings_ratio"]        = sav / inc if inc else 0
        modified["debt_to_income_ratio"] = emi / inc if inc else 0

        score  = calc_financial_health_score(modified)
        risk   = detect_risk_level(modified)

        results.append({
            "label":       label,
            "score":       score["score"],
            "grade":       score["grade"],
            "risk_level":  risk["risk_level"],
            "confidence":  risk["confidence"],
            "changes":     changes
        })

    return results

# ─────────────────────────────────────────────
# FEATURE 9 — Explainable Insights (SHAP-lite)
# ─────────────────────────────────────────────
def explain_insights(d: dict, score_result: dict, risk_result: dict) -> dict:
    income  = float(d.get("monthly_income", 1))
    expense = float(d.get("monthly_expenses", 0))
    savings = float(d.get("savings", 0))
    emi     = float(d.get("monthly_emi", 0))
    credit  = float(d.get("credit_score", 300))
    dti     = float(d.get("debt_to_income_ratio", 0))
    score   = score_result["score"]
    bd      = score_result["breakdown"]

    # Factor contributions (sorted)
    factors = [
        {"factor": "Savings Rate",     "value": f"{savings/income*100:.1f}%", "contribution": bd["Savings Component"],  "status": "✅" if bd["Savings Component"] >= 20 else "⚠️"},
        {"factor": "Expense Control",  "value": f"{expense/income*100:.1f}%", "contribution": bd["Expense Component"],  "status": "✅" if bd["Expense Component"] >= 20 else "⚠️"},
        {"factor": "Credit Score",     "value": str(credit),                  "contribution": bd["Credit Component"],   "status": "✅" if credit >= 700 else "⚠️"},
        {"factor": "Debt Burden",      "value": f"{dti*100:.1f}%",            "contribution": bd["Debt Component"],     "status": "✅" if dti <= 0.30 else "⚠️"},
    ]
    factors.sort(key=lambda x: x["contribution"], reverse=True)

    # Plain-English "why"
    why_lines = []
    if bd["Expense Component"] < 15:
        why_lines.append(f"Your expenses ({expense/income*100:.1f}% of income) are too high — this is pulling your score down the most.")
    if bd["Savings Component"] < 15:
        why_lines.append(f"Low savings rate ({savings/income*100:.1f}%) is a major weakness. Target 20%+.")
    if bd["Credit Component"] < 15:
        why_lines.append(f"Credit score {credit} is below 700 — lenders see you as risky.")
    if bd["Debt Component"] < 8:
        why_lines.append(f"EMI burden ({emi/income*100:.1f}% of income) is straining your finances.")

    if not why_lines:
        why_lines.append("Your finances are well-balanced. Focus on growing investments.")

    risk = risk_result.get("risk_level", "High")
    risk_why = {
        "High":   "High risk is primarily driven by low savings, high expense ratio, or heavy loan burden.",
        "Medium": "Medium risk — your finances are manageable but need improvement in savings or credit.",
        "Low":    "Low risk — you have healthy savings, controlled expenses, and good credit.",
    }

    return {
        "score":        score,
        "factors":      factors,
        "why_score":    why_lines,
        "why_risk":     risk_why.get(risk, ""),
        "risk_level":   risk,
        "top_weakness": factors[-1]["factor"] if factors else "N/A",
        "top_strength": factors[0]["factor"]  if factors else "N/A",
    }

# ─────────────────────────────────────────────
# MASTER — run all features at once
# ─────────────────────────────────────────────
def analyze_all(d: dict) -> dict:
    score    = calc_financial_health_score(d)
    forecast = forecast_expense(d)
    anomaly  = detect_anomaly(d)
    risk     = detect_risk_level(d)
    recs     = generate_recommendations(d, score, risk)
    proj     = project_future(d)
    insights = explain_insights(d, score, risk)

    # Default 4 what-if scenarios
    scenarios = simulate_scenario(d, [
        {"label": "Current State",           "changes": {}},
        {"label": "+₹5,000 Income",          "changes": {"monthly_income": 5000}},
        {"label": "-₹3,000 Expenses",        "changes": {"monthly_expenses": -3000}},
        {"label": "Pay Off Loan (EMI=0)",    "changes": {"monthly_emi": -float(d.get("monthly_emi", 0)),
                                                          "loan_amount":  -float(d.get("loan_amount",  0))}},
    ])

    return {
        "financial_health":   score,
        "expense_forecast":   forecast,
        "anomaly_detection":  anomaly,
        "risk_level":         risk,
        "recommendations":    recs,
        "future_projection":  proj,
        "scenario_simulation":scenarios,
        "explainable_insights": insights,
    }
