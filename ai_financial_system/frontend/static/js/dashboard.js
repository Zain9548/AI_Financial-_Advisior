/**
 * FinAI — Financial Intelligence System
 * Dashboard Controller v2.0 — Professional UI
 */

const API = "http://localhost:5000/api";
const charts = {};

const EXPENSE_META = [
  { id: "food_expense",          label: "Food",          color: "#00e5ff" },
  { id: "rent_expense",          label: "Rent",          color: "#8b5cf6" },
  { id: "transport_expense",     label: "Transport",     color: "#00d68f" },
  { id: "shopping_expense",      label: "Shopping",      color: "#fbbf24" },
  { id: "bills_expense",         label: "Bills",         color: "#f97316" },
  { id: "healthcare_expense",    label: "Healthcare",    color: "#ec4899" },
  { id: "entertainment_expense", label: "Entertainment", color: "#6366f1" },
];

/* ════════════════════════════════
   INIT
════════════════════════════════ */
window.addEventListener("DOMContentLoaded", () => {
  initNavTabs();
  initLiveCalc();
  updateCreditVisual();
  updateExpenseBars();
  document.getElementById("credit_score").addEventListener("input", updateCreditVisual);
  document.getElementById("monthly_income").addEventListener("input", updateLiveCalc);
  document.getElementById("monthly_expenses").addEventListener("input", updateLiveCalc);
  document.getElementById("savings").addEventListener("input", updateLiveCalc);
});

/* ════════════════════════════════
   NAV TABS
════════════════════════════════ */
function initNavTabs() {
  document.querySelectorAll(".nav-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".nav-tab").forEach(t => t.classList.remove("active"));
      document.querySelectorAll(".input-panel").forEach(p => p.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById("panel-" + tab.dataset.tab).classList.add("active");
    });
  });
}

/* ════════════════════════════════
   LIVE CALC
════════════════════════════════ */
function initLiveCalc() { updateLiveCalc(); }

function updateLiveCalc() {
  const inc  = parseFloat(v("monthly_income"))  || 1;
  const exp  = parseFloat(v("monthly_expenses")) || 0;
  const sav  = parseFloat(v("savings"))          || 0;
  const savRate = (sav / inc * 100).toFixed(1);
  const expRate = (exp / inc * 100).toFixed(1);
  const surplus = inc - exp;
  el("calcSavRate").textContent  = savRate + "%";
  el("calcExpRate").textContent  = expRate + "%";
  el("calcSurplus").textContent  = "₹" + fmt(surplus);
  el("calcSavRate").style.color  = sav/inc >= 0.20 ? "var(--green)" : sav/inc >= 0.10 ? "var(--yellow)" : "var(--red)";
  el("calcExpRate").style.color  = exp/inc <= 0.60 ? "var(--green)" : exp/inc <= 0.80 ? "var(--yellow)" : "var(--red)";
  el("calcSurplus").style.color  = surplus > 0 ? "var(--cyan)" : "var(--red)";
}

/* ════════════════════════════════
   CREDIT VISUAL
════════════════════════════════ */
function updateCreditVisual() {
  const score = parseFloat(v("credit_score")) || 300;
  const pct   = Math.max(0, Math.min(100, ((score - 300) / 600) * 100));
  el("creditFill").style.width = pct + "%";
  el("creditThumb").style.left = pct + "%";
}

/* ════════════════════════════════
   EXPENSE BARS
════════════════════════════════ */
function updateExpenseBars() {
  const vals  = EXPENSE_META.map(m => ({ ...m, val: parseFloat(v(m.id)) || 0 }));
  const total = vals.reduce((s, v) => s + v.val, 0);
  el("etdVal").textContent = "₹" + fmt(total);

  const container = el("expenseBars");
  container.innerHTML = vals.map(item => {
    const pct = total ? (item.val / total * 100).toFixed(1) : 0;
    return `
      <div class="ebar-row">
        <span class="ebar-label">${item.label}</span>
        <div class="ebar-track">
          <div class="ebar-fill" style="width:${pct}%;background:${item.color}"></div>
        </div>
        <span class="ebar-pct">${pct}%</span>
      </div>
    `;
  }).join("");
}

/* ════════════════════════════════
   AUTO CALC
════════════════════════════════ */
function autoCalc() {
  const inc  = parseFloat(v("monthly_income"))        || 1;
  const exp  = parseFloat(v("monthly_expenses"))       || 0;
  const sav  = parseFloat(v("savings"))                || 0;
  const emi  = parseFloat(v("monthly_emi"))            || 0;
  const roll = parseFloat(v("rolling_avg_expense"))    || exp;
  set("expense_ratio",        (exp / inc).toFixed(3));
  set("savings_ratio",        (sav / inc).toFixed(3));
  set("debt_to_income_ratio", (emi / inc).toFixed(3));
  set("avg_monthly_expense",  Math.round((exp + roll) / 2));
  alert("✅ Ratios auto-calculated!");
}

/* ════════════════════════════════
   MAIN ANALYZE
════════════════════════════════ */
async function analyzeFinances() {
  const data = collectForm();
  if (!data.monthly_income || data.monthly_income <= 0) {
    alert("⚠️ Monthly Income must be greater than 0");
    return;
  }

  showState("loading");

  try {
    const res  = await fetch(`${API}/analyze`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(data)
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || "API Error");
    renderAll(json.data);
    showState("results");
    el("lastUpdated").textContent = new Date().toLocaleTimeString("en-IN");
  } catch (err) {
    showState("empty");
    alert("❌ " + err.message + "\n\nFlask server running? → python backend/app.py");
  }
}

function collectForm() {
  const fields = [
    "monthly_income","monthly_expenses","savings","loan_amount",
    "monthly_emi","interest_rate","credit_score","debt_to_income_ratio",
    "food_expense","rent_expense","transport_expense","shopping_expense",
    "bills_expense","healthcare_expense","entertainment_expense",
    "expense_ratio","savings_ratio","expense_trend","spending_volatility",
    "rolling_avg_expense","avg_monthly_expense"
  ];
  const d = {};
  fields.forEach(f => d[f] = parseFloat(v(f)) || 0);
  return d;
}

function showState(state) {
  el("emptyState").style.display  = state === "empty"   ? "flex"  : "none";
  el("dashLoading").classList.toggle("active", state === "loading");
  el("results").classList.toggle("active", state === "results");
}

/* ════════════════════════════════
   RENDER ALL
════════════════════════════════ */
function renderAll(data) {
  window._lastAnalysisData = data;   // chatbot uses this for context
  renderKPI(data);
  renderScore(data.financial_health);
  renderRisk(data.risk_level);
  renderAnomaly(data.anomaly_detection);
  renderForecast(data.expense_forecast);
  renderProjection(data.future_projection);
  renderScenarios(data.scenario_simulation);
  renderInsights(data.explainable_insights);
  renderRecs(data.recommendations);
}

/* ── KPI ── */
function renderKPI(data) {
  const h  = data.financial_health;
  const r  = data.risk_level;
  const f  = data.expense_forecast;
  const an = data.anomaly_detection;
  const recs = data.recommendations.total_recommendations;

  const riskColorMap = { Low:"c-green", Medium:"c-yellow", High:"c-red" };
  const kpis = [
    { icon:"◈", label:"Health Score",    value: h.score + "/100", sub: h.grade, color:"c-cyan",   delay:"0s" },
    { icon:"⚡", label:"Risk Level",     value: r.risk_level,     sub: `${r.confidence}% confidence`, color: riskColorMap[r.risk_level]||"c-violet", delay:".08s" },
    { icon:"📈", label:"Next Expense",   value: "₹"+fmt(f.next_month_expense), sub: f.trend, color: f.change>0?"c-red":"c-green", delay:".16s" },
    { icon:"🔍", label:"Anomaly",        value: an.is_anomaly?"DETECTED":"NORMAL", sub: an.alerts.length+" alerts", color: an.is_anomaly?"c-red":"c-green", delay:".24s" },
    { icon:"💡", label:"Recommendations",value: recs, sub:"action items", color:"c-violet", delay:".32s" },
  ];

  // Use 4 cols when 4 KPIs, 5 cols when 5
  const grid = el("kpiGrid");
  grid.style.gridTemplateColumns = `repeat(${kpis.length},1fr)`;
  grid.innerHTML = kpis.map(k => `
    <div class="kpi-card ${k.color}" style="animation-delay:${k.delay}">
      <span class="kpi-icon">${k.icon}</span>
      <div class="kpi-label">${k.label}</div>
      <div class="kpi-value">${k.value}</div>
      <div class="kpi-sub">${k.sub}</div>
    </div>
  `).join("");
}

/* ── SCORE ── */
function renderScore(h) {
  el("scoreOverlay").innerHTML = `
    <div class="s-number" style="color:${h.color}">${h.score}</div>
    <div class="s-grade">${h.grade}</div>
  `;
  destroyChart("gaugeCanvas");
  const ctx = el("gaugeCanvas").getContext("2d");
  charts.gaugeCanvas = new Chart(ctx, {
    type: "doughnut",
    data: {
      datasets: [{
        data: [h.score, 100 - h.score],
        backgroundColor: [h.color, "#1a2538"],
        borderWidth: 0,
        circumference: 200,
        rotation: 260,
      }]
    },
    options: { cutout:"76%", plugins:{ legend:{display:false}, tooltip:{enabled:false} } }
  });

  el("scoreBreakdown").innerHTML = Object.entries(h.breakdown).map(([k,val]) => `
    <div class="sb-item">
      <div class="sb-label">${k}</div>
      <div class="sb-val" style="color:var(--cyan)">${val}</div>
    </div>
  `).join("");
}

/* ── RISK ── */
function renderRisk(r) {
  const rBg  = { Low:"rgba(0,214,143,0.08)", Medium:"rgba(251,191,36,0.08)", High:"rgba(255,71,87,0.08)" };
  const rBrd = { Low:"rgba(0,214,143,0.2)",  Medium:"rgba(251,191,36,0.2)",  High:"rgba(255,71,87,0.2)" };
  el("riskHero").innerHTML = `
    <div class="risk-hero" style="background:${rBg[r.risk_level]};border:1px solid ${rBrd[r.risk_level]}">
      <div class="risk-big" style="color:${r.color}">${r.icon} ${r.risk_level.toUpperCase()} RISK</div>
      <div class="risk-conf">Confidence: ${r.confidence}%</div>
    </div>
  `;

  const probs = r.probabilities;
  destroyChart("riskBar");
  charts.riskBar = new Chart(el("riskBar").getContext("2d"), {
    type: "bar",
    data: {
      labels: Object.keys(probs),
      datasets: [{
        data: Object.values(probs),
        backgroundColor: ["rgba(0,214,143,0.7)","rgba(251,191,36,0.7)","rgba(255,71,87,0.7)"],
        borderColor:     ["#00d68f","#fbbf24","#ff4757"],
        borderWidth: 1.5,
        borderRadius: 8,
      }]
    },
    options: { ...chartBase(), scales: {
      y: { ...yAxis(), max:100, ticks:{ ...tickStyle(), callback: v => v+"%" } },
      x: { ...xAxis() }
    }}
  });
}

/* ── ANOMALY ── */
function renderAnomaly(an) {
  const badge = el("anomalyBadge");
  badge.className  = "anomaly-badge " + (an.is_anomaly ? "ab-warn" : "ab-ok");
  badge.textContent = an.is_anomaly ? "⚠ Anomaly Detected" : "✅ Normal";

  el("anomalyLeft").innerHTML = `
    <div class="anomaly-status-box ${an.is_anomaly ? "asb-warn" : "asb-ok"}">${an.status}</div>
    ${an.alerts.length
      ? an.alerts.map(a => `
          <div class="alert-card">
            <div class="ac-cat">⚠ ${a.category} — ₹${fmt(a.amount)}</div>
            <div class="ac-detail">${a.ratio}% of expenses (limit: ${a.limit}%) — excess: ${a.excess}%</div>
          </div>
        `).join("")
      : `<p style="color:var(--t3);font-size:.8rem;padding:8px 0">All expense categories are within safe limits.</p>`
    }
  `;

  const exp = an.expense_breakdown;
  destroyChart("anomalyDonut");
  charts.anomalyDonut = new Chart(el("anomalyDonut").getContext("2d"), {
    type: "doughnut",
    data: {
      labels: Object.keys(exp),
      datasets: [{
        data: Object.values(exp),
        backgroundColor: EXPENSE_META.map(m => m.color + "cc"),
        borderColor:     EXPENSE_META.map(m => m.color),
        borderWidth: 1.5,
      }]
    },
    options: {
      cutout: "60%",
      plugins: { legend: { position:"bottom", labels:{ color:"#8fa8c8", font:{size:10}, boxWidth:10, padding:8 } } }
    }
  });
}

/* ── FORECAST ── */
function renderForecast(f) {
  const trendEl = el("forecastTrend");
  trendEl.className = "forecast-trend " + (f.change > 0 ? "ft-up" : "ft-down");
  trendEl.textContent = f.trend + " " + (f.change > 0 ? "+₹" : "-₹") + fmt(Math.abs(f.change));

  el("forecastStats").innerHTML = `
    <div class="fs-stat">
      <div class="fs-val">₹${fmt(f.current_expense)}</div>
      <div class="fs-label">Current</div>
    </div>
    <div class="fs-stat">
      <div class="fs-val" style="color:var(--cyan)">₹${fmt(f.next_month_expense)}</div>
      <div class="fs-label">Predicted</div>
    </div>
    <div class="fs-stat">
      <div class="fs-val" style="color:${f.change>0?"var(--red)":"var(--green)"}">
        ${f.change_pct > 0 ? "+" : ""}${f.change_pct}%
      </div>
      <div class="fs-label">Change</div>
    </div>
  `;

  const months = f.six_month_forecast;
  destroyChart("forecastLine");
  charts.forecastLine = new Chart(el("forecastLine").getContext("2d"), {
    type: "line",
    data: {
      labels: ["Now", ...months.map(m => m.month)],
      datasets: [{
        label: "Predicted Expense",
        data:  [f.current_expense, ...months.map(m => m.predicted)],
        borderColor: "#00e5ff",
        backgroundColor: "rgba(0,229,255,0.05)",
        tension: 0.4, fill: true,
        pointBackgroundColor: "#00e5ff",
        pointRadius: 4, pointHoverRadius: 6,
      }]
    },
    options: { ...chartBase(), scales: {
      y: { ...yAxis(), ticks:{ ...tickStyle(), callback: v => "₹"+fmt(v) } },
      x: { ...xAxis() }
    }}
  });
}

/* ── PROJECTION ── */
function renderProjection(p) {
  el("projStats").innerHTML = `
    <div class="ps-item">
      <div class="ps-label">Current</div>
      <div class="ps-val">₹${fmt(p.current_savings)}</div>
    </div>
    ${p.projections.map(pr => `
      <div class="ps-item">
        <div class="ps-label">${pr.label}</div>
        <div class="ps-val">₹${fmt(pr.projected_savings)}</div>
      </div>
    `).join("")}
  `;

  const pts = [
    { label: "Now", val: p.current_savings },
    ...p.projections.map(pr => ({ label: pr.label, val: pr.projected_savings }))
  ];
  destroyChart("projBar");
  charts.projBar = new Chart(el("projBar").getContext("2d"), {
    type: "bar",
    data: {
      labels: pts.map(p => p.label),
      datasets: [{
        label: "Projected Savings",
        data:  pts.map(p => p.val),
        backgroundColor: pts.map((_, i) => i === 0 ? "#1a2538" : "rgba(0,214,143,0.6)"),
        borderColor:     pts.map((_, i) => i === 0 ? "#243347" : "#00d68f"),
        borderWidth: 1.5, borderRadius: 8,
      }]
    },
    options: { ...chartBase(), scales: {
      y: { ...yAxis(), ticks:{ ...tickStyle(), callback: v => "₹"+fmt(v) } },
      x: { ...xAxis() }
    }}
  });
}

/* ── SCENARIOS ── */
function renderScenarios(scenarios) {
  const rC = { Low:"var(--green)", Medium:"var(--yellow)", High:"var(--red)" };
  el("scenarioCards").innerHTML = scenarios.map(s => `
    <div class="sc-card">
      <div class="sc-label">${s.label}</div>
      <div class="sc-score">${s.score}<span style="font-size:.65rem;color:var(--t3)">/100</span></div>
      <div class="sc-risk" style="color:${rC[s.risk_level]}">${s.risk_level} Risk</div>
    </div>
  `).join("");

  destroyChart("scenarioRadar");
  charts.scenarioRadar = new Chart(el("scenarioRadar").getContext("2d"), {
    type: "radar",
    data: {
      labels: scenarios.map(s => s.label),
      datasets: [{
        label: "Score",
        data:  scenarios.map(s => s.score),
        backgroundColor: "rgba(0,229,255,0.08)",
        borderColor: "#00e5ff",
        pointBackgroundColor: "#00e5ff",
        borderWidth: 2, pointRadius: 4,
      }]
    },
    options: {
      plugins: { legend: { display: false } },
      scales: {
        r: {
          min: 0, max: 100,
          ticks: { color:"#8fa8c8", stepSize:25, backdropColor:"transparent" },
          grid:  { color:"#1e2d42" },
          pointLabels: { color:"#8fa8c8", font:{ size:10, family:"Space Grotesk" } }
        }
      }
    }
  });
}

/* ── INSIGHTS ── */
function renderInsights(ins) {
  el("insightsBody").innerHTML = `
    <div class="factor-list">
      ${ins.factors.map(f => `
        <div class="factor-item">
          <span class="fi-icon">${f.status}</span>
          <div class="fi-body">
            <div class="fi-name">${f.factor}</div>
            <div class="fi-val">${f.value}</div>
            <div class="fi-bar-track">
              <div class="fi-bar-fill" style="width:${(f.contribution/30)*100}%"></div>
            </div>
          </div>
          <span class="fi-pts">${f.contribution} pts</span>
        </div>
      `).join("")}
      <div class="strength-row">
        <div class="sr-item">
          <div class="sr-label" style="color:var(--green)">Top Strength</div>
          <div class="sr-val" style="color:var(--green)">✅ ${ins.top_strength}</div>
        </div>
        <div class="sr-item">
          <div class="sr-label" style="color:var(--red)">Top Weakness</div>
          <div class="sr-val" style="color:var(--red)">⚠ ${ins.top_weakness}</div>
        </div>
      </div>
    </div>
    <div class="why-panel">
      <div class="why-title">Why This Score?</div>
      ${ins.why_score.map(w => `<div class="why-item">${w}</div>`).join("")}
      <div class="why-title" style="margin-top:14px">Why This Risk?</div>
      <div class="why-item">${ins.why_risk}</div>
    </div>
  `;
}

/* ── RECOMMENDATIONS ── */
function renderRecs(recs) {
  const items = recs.recommendations;
  el("recCount").textContent = items.length + " items";

  const dotClass = p => p.includes("Critical") ? "rp-red" : p.includes("Important") ? "rp-yellow" : "rp-green";

  el("recsGrid").innerHTML = items.map((r, i) => `
    <div class="rec-card" style="animation-delay:${i*0.06}s">
      <div class="rec-priority-dot ${dotClass(r.priority)}"></div>
      <div class="rc-body">
        <div class="rc-cat">${r.category}</div>
        <div class="rc-text">${r.advice}</div>
        <div class="rc-impact">📈 ${r.impact}</div>
      </div>
    </div>
  `).join("");
}

/* ════════════════════════════════
   CHART HELPERS
════════════════════════════════ */
const tickStyle  = () => ({ color:"#435672", font:{ family:"JetBrains Mono", size:10 } });
const gridStyle  = () => ({ color:"#1e2d42", drawBorder:false });
const chartBase  = () => ({ plugins:{ legend:{ labels:{ color:"#8fa8c8", font:{family:"Space Grotesk", size:11} } } }, responsive:true });
const yAxis      = () => ({ grid:gridStyle(), ticks:tickStyle(), border:{ display:false } });
const xAxis      = () => ({ grid:{ display:false }, ticks:tickStyle(), border:{ display:false } });

function destroyChart(id) { if(charts[id]){ charts[id].destroy(); delete charts[id]; } }

/* ════════════════════════════════
   UTILS
════════════════════════════════ */
function v(id)      { return document.getElementById(id)?.value || ""; }
function el(id)     { return document.getElementById(id); }
function set(id,val){ const e = el(id); if(e) e.value = val; }
function fmt(n)     { return Number(n).toLocaleString("en-IN"); }
