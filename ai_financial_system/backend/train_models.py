"""
AI Financial Intelligence & Risk Detection System
Model Training Script
Run this ONCE to train and save all ML models.
"""

import pandas as pd
import numpy as np
import joblib
import os
from sklearn.ensemble import RandomForestClassifier, IsolationForest
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, accuracy_score
from xgboost import XGBRegressor

# ─────────────────────────────────────────────
# CONFIG
# ─────────────────────────────────────────────
DATA_PATH  = os.path.join(os.path.dirname(__file__), "../data/indian_financial_dataset.csv")
MODEL_DIR  = os.path.join(os.path.dirname(__file__), "../models")
os.makedirs(MODEL_DIR, exist_ok=True)

FEATURE_COLS = [
    "monthly_income", "monthly_expenses", "savings",
    "loan_amount", "monthly_emi", "interest_rate",
    "credit_score", "debt_to_income_ratio",
    "food_expense", "rent_expense", "transport_expense",
    "shopping_expense", "bills_expense", "healthcare_expense",
    "entertainment_expense", "expense_ratio", "savings_ratio",
    "expense_trend", "spending_volatility",
    "rolling_avg_expense", "avg_monthly_expense"
]

EXPENSE_COLS = [
    "food_expense", "rent_expense", "transport_expense",
    "shopping_expense", "bills_expense",
    "healthcare_expense", "entertainment_expense"
]

# ─────────────────────────────────────────────
# LOAD & CLEAN DATA
# ─────────────────────────────────────────────
print("📂 Loading dataset...")
df = pd.read_csv(DATA_PATH)
print(f"   Shape: {df.shape}")

# Keep only needed columns
keep_cols = FEATURE_COLS + ["financial_health_score", "risk_level",
                             "anomaly_flag", "predicted_expense"]
df = df[keep_cols].copy()
df.dropna(subset=FEATURE_COLS, inplace=True)
print(f"   After clean: {df.shape}")

X = df[FEATURE_COLS]

# ─────────────────────────────────────────────
# 1. SCALER  (save for inference)
# ─────────────────────────────────────────────
print("\n⚙️  Fitting StandardScaler...")
scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)
joblib.dump(scaler, f"{MODEL_DIR}/scaler.pkl")
print("   ✅ scaler.pkl saved")

# ─────────────────────────────────────────────
# 2. RISK LEVEL — Random Forest Classifier
# ─────────────────────────────────────────────
print("\n🌲 Training Risk Level Classifier (Random Forest)...")
le = LabelEncoder()
y_risk = le.fit_transform(df["risk_level"])          # Low=0 Med=1 High=2
joblib.dump(le, f"{MODEL_DIR}/risk_label_encoder.pkl")

X_tr, X_te, y_tr, y_te = train_test_split(
    X_scaled, y_risk, test_size=0.2, random_state=42, stratify=y_risk
)
rf = RandomForestClassifier(
    n_estimators=200, max_depth=12, class_weight="balanced",
    random_state=42, n_jobs=-1
)
rf.fit(X_tr, y_tr)
y_pred = rf.predict(X_te)
print(f"   Accuracy: {accuracy_score(y_te, y_pred):.4f}")
print(classification_report(y_te, y_pred, target_names=le.classes_))
joblib.dump(rf, f"{MODEL_DIR}/risk_classifier.pkl")
print("   ✅ risk_classifier.pkl saved")

# ─────────────────────────────────────────────
# 3. EXPENSE FORECAST — XGBoost Regressor
# ─────────────────────────────────────────────
print("\n📈 Training Expense Forecaster (XGBoost)...")
y_expense = df["predicted_expense"].values
X_tr2, X_te2, y_tr2, y_te2 = train_test_split(
    X_scaled, y_expense, test_size=0.2, random_state=42
)
xgb = XGBRegressor(
    n_estimators=300, max_depth=6, learning_rate=0.05,
    subsample=0.8, colsample_bytree=0.8,
    random_state=42, n_jobs=-1, verbosity=0
)
xgb.fit(X_tr2, y_tr2,
        eval_set=[(X_te2, y_te2)],
        verbose=False)
from sklearn.metrics import mean_absolute_error, r2_score
y_pred2 = xgb.predict(X_te2)
print(f"   MAE: ₹{mean_absolute_error(y_te2, y_pred2):,.0f}")
print(f"   R²:  {r2_score(y_te2, y_pred2):.4f}")
joblib.dump(xgb, f"{MODEL_DIR}/expense_forecaster.pkl")
print("   ✅ expense_forecaster.pkl saved")

# ─────────────────────────────────────────────
# 4. ANOMALY DETECTION — Isolation Forest
# ─────────────────────────────────────────────
print("\n🔍 Training Anomaly Detector (Isolation Forest)...")
X_expense = df[EXPENSE_COLS].values
iso = IsolationForest(
    n_estimators=200, contamination=0.10,
    random_state=42, n_jobs=-1
)
iso.fit(X_expense)

# Validate against existing anomaly_flag
iso_preds = iso.predict(X_expense)           # -1 = anomaly, 1 = normal
iso_binary = np.where(iso_preds == -1, 1, 0) # 1 = anomaly
if "anomaly_flag" in df.columns:
    from sklearn.metrics import f1_score
    f1 = f1_score(df["anomaly_flag"], iso_binary, zero_division=0)
    print(f"   F1 vs existing flag: {f1:.4f}")
joblib.dump(iso, f"{MODEL_DIR}/anomaly_detector.pkl")
print("   ✅ anomaly_detector.pkl saved")

# ─────────────────────────────────────────────
# 5. SAVE FEATURE NAMES & EXPENSE COLS
# ─────────────────────────────────────────────
joblib.dump(FEATURE_COLS,  f"{MODEL_DIR}/feature_cols.pkl")
joblib.dump(EXPENSE_COLS,  f"{MODEL_DIR}/expense_cols.pkl")
print("\n✅ feature_cols.pkl & expense_cols.pkl saved")

print("\n" + "="*50)
print("🎉 ALL MODELS TRAINED AND SAVED SUCCESSFULLY!")
print(f"   Models location: {os.path.abspath(MODEL_DIR)}")
print("="*50)
