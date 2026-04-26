# 🤖 AI Financial Intelligence & Risk Detection System
**B.Tech Final Year Project — Data Science**

---

## 📁 Folder Structure

```
ai_financial_system/
│
├── run.py                          ← ONE-CLICK STARTUP (run this)
├── requirements.txt                ← Python packages
│
├── data/
│   └── indian_financial_dataset.csv  ← Dataset (1,00,000 rows)
│
├── backend/
│   ├── train_models.py             ← ML model training script
│   ├── intelligence_engine.py      ← All 9 features logic
│   └── app.py                      ← Flask REST API server
│
├── frontend/
│   ├── index.html                  ← Main dashboard UI
│   └── static/
│       ├── css/
│       │   └── style.css           ← Dark finance theme
│       └── js/
│           └── dashboard.js        ← Charts + API calls
│
├── notebooks/
│   └── AI_Financial_System.ipynb  ← Complete ML notebook
│
└── models/                         ← Auto-created after training
    ├── scaler.pkl
    ├── risk_classifier.pkl
    ├── risk_label_encoder.pkl
    ├── expense_forecaster.pkl
    ├── anomaly_detector.pkl
    ├── feature_cols.pkl
    └── expense_cols.pkl
```

---

## ⚡ Quick Start (3 Steps)

### Step 1 — Install Python (3.9+)
Download from https://python.org

### Step 2 — Put your dataset
Place `indian_financial_dataset.csv` in the `data/` folder.

### Step 3 — Run
```bash
cd ai_financial_system
python run.py
```

Open browser → http://localhost:5000

---

## 🧠 9 Core Features

| # | Feature | Model Used |
|---|---------|-----------|
| 1 | Financial Health Score | Rule-based formula |
| 2 | Expense Forecasting | XGBoost Regressor |
| 3 | Anomaly Detection | Isolation Forest |
| 4 | Risk Level Detection | Random Forest |
| 5 | Recommendation Engine | Rule + ML hybrid |
| 6 | Interactive Dashboard | Chart.js |
| 7 | Future Financial Projection | Statistical projection |
| 8 | Scenario Simulation | What-if recalculation |
| 9 | Explainable Insights | SHAP values |

---

## 📊 Dataset Features Used

```
monthly_income, monthly_expenses, savings,
loan_amount, monthly_emi, interest_rate,
credit_score, debt_to_income_ratio,
food_expense, rent_expense, transport_expense,
shopping_expense, bills_expense, healthcare_expense,
entertainment_expense, expense_ratio, savings_ratio,
expense_trend, spending_volatility,
rolling_avg_expense, avg_monthly_expense
```

---

## 🔌 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | Dashboard UI |
| `/api/analyze` | POST | Run full analysis |
| `/api/simulate` | POST | Custom what-if scenarios |
| `/api/health` | GET | Server health check |

---

## 💻 Tech Stack

- **Backend**: Python, Flask, Scikit-learn, XGBoost, SHAP
- **Frontend**: HTML5, CSS3, JavaScript, Chart.js
- **Data**: Pandas, NumPy
- **Models**: Random Forest, XGBoost, Isolation Forest

---

## 🎓 Viva One-Liner

> "This system is an end-to-end AI pipeline that analyzes a user's financial data using Machine Learning — Random Forest for risk, XGBoost for expense forecasting, Isolation Forest for anomaly detection — and displays results on an interactive dashboard with explainable AI insights."
