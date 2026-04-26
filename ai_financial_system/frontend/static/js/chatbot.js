/**
 * FinAI — Gemini Chatbot
 * Uses Gemini 1.5 Flash API directly from browser
 * Injects user's financial data as context for personalized answers
 */

// ════════════════════════════════
// STATE
// ════════════════════════════════
let chatOpen       = false;
let isTyping       = false;
let geminiApiKey   = localStorage.getItem("finai_gemini_key") || "";
let chatHistory    = [];         // Gemini multi-turn history
let lastAnalysisData = null;     // Store last AI analysis result
let unreadCount    = 0;

// ════════════════════════════════
// INIT
// ════════════════════════════════
window.addEventListener("DOMContentLoaded", () => {
  // Show API key prompt if not set
  if (!geminiApiKey) {
    showApiKeyPrompt();
  }

  // Hook into dashboard's analyzeFinances to capture results
  const originalAnalyze = window.analyzeFinances;
  if (typeof originalAnalyze === "function") {
    window.analyzeFinances = async function() {
      await originalAnalyze();
      // After analysis, grab the data from DOM or re-fetch
      // We'll capture it via a global set in dashboard
    };
  }

  // Keyboard shortcut: Ctrl+/ to open chat
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "/") {
      e.preventDefault();
      toggleChat();
    }
  });

  // Show welcome badge after 3s
  setTimeout(() => {
    if (!chatOpen) {
      document.getElementById("chatBadge").style.display = "flex";
      unreadCount = 1;
    }
  }, 3000);
});

// ════════════════════════════════
// TOGGLE CHAT
// ════════════════════════════════
function toggleChat() {
  chatOpen = !chatOpen;
  const win  = document.getElementById("chatWindow");
  const icon = document.getElementById("chatFabIcon");
  const badge = document.getElementById("chatBadge");

  win.classList.toggle("open", chatOpen);
  icon.textContent = chatOpen ? "✕" : "💬";

  if (chatOpen) {
    badge.style.display = "none";
    unreadCount = 0;
    setTimeout(() => document.getElementById("chatInput")?.focus(), 300);
    // Hide quick prompts after first interaction
    if (chatHistory.length > 2) {
      const qp = document.getElementById("quickPrompts");
      if (qp) qp.style.display = "none";
    }
  }
}

// ════════════════════════════════
// API KEY PROMPT
// ════════════════════════════════
function showApiKeyPrompt() {
  const msgs = document.getElementById("chatMessages");
  const prompt = document.createElement("div");
  prompt.className = "api-key-prompt";
  prompt.id = "apiKeyPrompt";
  prompt.innerHTML = `
    <strong>⚙️ Gemini API Key Required</strong><br>
    Enter your Gemini API key to activate AI chat.<br>
    <small>Get free key → <a href="https://aistudio.google.com/app/apikey" target="_blank" style="color:var(--cyan)">aistudio.google.com</a></small>
    <input type="password" id="apiKeyInput" placeholder="AIzaSy..." onkeydown="if(event.key==='Enter') saveApiKey()">
    <button onclick="saveApiKey()">✓ Save & Activate</button>
  `;
  msgs.appendChild(prompt);
}

function saveApiKey() {
  const key = document.getElementById("apiKeyInput")?.value?.trim();
  if (!key || !key.startsWith("AIza")) {
    alert("⚠️ Please enter a valid Gemini API key (starts with AIza...)");
    return;
  }
  geminiApiKey = key;
  localStorage.setItem("finai_gemini_key", key);
  const prompt = document.getElementById("apiKeyPrompt");
  if (prompt) prompt.remove();
  addBotMessage("✅ **API Key saved!** I'm now fully activated. Ask me anything about your finances — in Hindi or English!");
}

// ════════════════════════════════
// SEND MESSAGE
// ════════════════════════════════
async function sendChat() {
  if (isTyping) return;

  const input = document.getElementById("chatInput");
  const msg   = input.value.trim();
  if (!msg) return;

  if (!geminiApiKey) {
    showApiKeyPrompt();
    toggleChat();
    setTimeout(() => toggleChat(), 100);
    return;
  }

  input.value = "";
  addUserMessage(msg);

  // Hide quick prompts after first message
  const qp = document.getElementById("quickPrompts");
  if (qp) qp.style.display = "none";

  await callGemini(msg);
}

function quickAsk(msg) {
  document.getElementById("chatInput").value = msg;
  sendChat();
}

// ════════════════════════════════
// GEMINI API CALL
// ════════════════════════════════
async function callGemini(userMsg) {
  isTyping = true;
  setSendBtn(false);
  const typingId = showTyping();

  // Build context from last analysis
  const financialContext = buildFinancialContext();

  // System prompt
  const systemPrompt = `You are FinAI Assistant — an expert AI financial advisor embedded in an AI Financial Intelligence & Risk Detection System built as a B.Tech Final Year Data Science project.

Your role:
- Answer financial questions in simple, clear language
- Respond in the same language the user writes (Hindi or English)
- Be specific, actionable, and encouraging
- Reference the user's actual financial data when available
- Keep responses concise but complete (max 4-5 short paragraphs)
- Use bullet points for lists
- Use bold for key numbers and important terms
- Never give legal or investment advice — suggest consulting professionals for major decisions

${financialContext}

Important formatting:
- Use **bold** for numbers and key terms
- Use bullet points with •
- Keep responses focused and not too long
- If user writes in Hinglish or Hindi, respond in the same style`;

  // Build messages array for Gemini
  const contents = [];

  // Add history (last 6 turns to stay within context)
  const recentHistory = chatHistory.slice(-12);
  recentHistory.forEach(h => contents.push(h));

  // Add current user message
  contents.push({ role: "user", parts: [{ text: userMsg }] });

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiApiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents: contents,
          generationConfig: {
            temperature:     0.7,
            maxOutputTokens: 600,
            topP:            0.9,
          },
          safetySettings: [
            { category: "HARM_CATEGORY_HARASSMENT",        threshold: "BLOCK_NONE" },
            { category: "HARM_CATEGORY_HATE_SPEECH",       threshold: "BLOCK_NONE" },
            { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
            { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
          ]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      const errMsg = data?.error?.message || "API error";
      if (errMsg.includes("API_KEY_INVALID") || errMsg.includes("API key not valid")) {
        removeTyping(typingId);
        addBotMessage("❌ **Invalid API Key.** Please update your Gemini API key.\n\nGet a free key at [aistudio.google.com](https://aistudio.google.com/app/apikey)");
        localStorage.removeItem("finai_gemini_key");
        geminiApiKey = "";
        isTyping = false;
        setSendBtn(true);
        return;
      }
      throw new Error(errMsg);
    }

    const botReply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!botReply) throw new Error("Empty response from Gemini");

    // Save to history
    chatHistory.push({ role: "user",  parts: [{ text: userMsg  }] });
    chatHistory.push({ role: "model", parts: [{ text: botReply }] });

    removeTyping(typingId);
    addBotMessage(botReply);

  } catch (err) {
    removeTyping(typingId);
    const isNetwork = err.message.includes("Failed to fetch") || err.message.includes("NetworkError");
    addBotMessage(
      isNetwork
        ? "⚠️ **Network Error.** Check your internet connection and try again."
        : `⚠️ **Error:** ${err.message}\n\nPlease check your API key or try again.`
    );
  } finally {
    isTyping = false;
    setSendBtn(true);
  }
}

// ════════════════════════════════
// FINANCIAL CONTEXT BUILDER
// ════════════════════════════════
function buildFinancialContext() {
  // Try to get data from global window set by dashboard.js
  const d = window._lastAnalysisData;
  if (!d) {
    // Fallback: read from form inputs
    const inc  = parseFloat(document.getElementById("monthly_income")?.value)  || 0;
    const exp  = parseFloat(document.getElementById("monthly_expenses")?.value) || 0;
    const sav  = parseFloat(document.getElementById("savings")?.value)          || 0;
    const cred = parseFloat(document.getElementById("credit_score")?.value)     || 0;
    const emi  = parseFloat(document.getElementById("monthly_emi")?.value)      || 0;

    if (!inc) return "No financial data has been entered yet. Ask the user to fill in their financial details and run the analysis.";

    return `
USER'S FINANCIAL DATA (from input form):
- Monthly Income: ₹${inc.toLocaleString("en-IN")}
- Monthly Expenses: ₹${exp.toLocaleString("en-IN")}
- Monthly Savings: ₹${sav.toLocaleString("en-IN")}
- Savings Rate: ${(sav/inc*100).toFixed(1)}%
- Expense Rate: ${(exp/inc*100).toFixed(1)}%
- Monthly EMI: ₹${emi.toLocaleString("en-IN")}
- Credit Score: ${cred}
- Monthly Surplus: ₹${(inc-exp).toLocaleString("en-IN")}

Note: Full AI analysis has not been run yet. Encourage the user to click "Run AI Analysis".`;
  }

  const h  = d.financial_health;
  const r  = d.risk_level;
  const f  = d.expense_forecast;
  const an = d.anomaly_detection;
  const pr = d.future_projection;
  const ins = d.explainable_insights;
  const recs = d.recommendations?.recommendations || [];

  return `
USER'S COMPLETE FINANCIAL ANALYSIS RESULTS:

FINANCIAL HEALTH:
- Score: ${h.score}/100 (${h.grade})
- Savings Component: ${h.breakdown["Savings Component"]} pts
- Expense Component: ${h.breakdown["Expense Component"]} pts  
- Credit Component: ${h.breakdown["Credit Component"]} pts
- Debt Component: ${h.breakdown["Debt Component"]} pts

RISK LEVEL: ${r.risk_level} (${r.confidence}% confidence)
- Low risk probability: ${r.probabilities?.Low || 0}%
- Medium risk probability: ${r.probabilities?.Medium || 0}%
- High risk probability: ${r.probabilities?.High || 0}%

EXPENSE FORECAST:
- Current monthly expense: ₹${f.current_expense?.toLocaleString("en-IN")}
- Predicted next month: ₹${f.next_month_expense?.toLocaleString("en-IN")}
- Trend: ${f.trend} (${f.change_pct}% change)

ANOMALY DETECTION: ${an.is_anomaly ? "ANOMALY DETECTED" : "Normal spending pattern"}
${an.alerts?.length ? "Alerts: " + an.alerts.map(a => `${a.category} at ${a.ratio}%`).join(", ") : "No spending alerts"}

FUTURE PROJECTION (current savings: ₹${pr.current_savings?.toLocaleString("en-IN")}):
${pr.projections?.map(p => `- ${p.label}: ₹${p.projected_savings?.toLocaleString("en-IN")}`).join("\n")}

TOP INSIGHTS:
- Strength: ${ins?.top_strength}
- Weakness: ${ins?.top_weakness}
- Why score: ${ins?.why_score?.[0] || "N/A"}
- Why risk: ${ins?.why_risk || "N/A"}

TOP RECOMMENDATIONS:
${recs.slice(0,3).map(r => `- [${r.priority}] ${r.category}: ${r.advice}`).join("\n")}

Use this data to give personalized, specific advice. Reference actual numbers in your answers.`;
}

// ════════════════════════════════
// DOM HELPERS
// ════════════════════════════════
function addUserMessage(text) {
  const msgs = document.getElementById("chatMessages");
  const div  = document.createElement("div");
  div.className = "chat-msg user";
  div.innerHTML = `
    <div class="msg-avatar">👤</div>
    <div class="msg-bubble">${escapeHtml(text)}</div>
  `;
  msgs.appendChild(div);
  scrollToBottom();
}

function addBotMessage(text) {
  const msgs = document.getElementById("chatMessages");
  const div  = document.createElement("div");
  div.className = "chat-msg bot";
  div.innerHTML = `
    <div class="msg-avatar">✦</div>
    <div class="msg-bubble">${formatMarkdown(text)}</div>
  `;
  msgs.appendChild(div);
  scrollToBottom();

  // Show badge if chat is closed
  if (!chatOpen) {
    unreadCount++;
    const badge = document.getElementById("chatBadge");
    badge.textContent = unreadCount;
    badge.style.display = "flex";
  }
}

function showTyping() {
  const msgs = document.getElementById("chatMessages");
  const id   = "typing-" + Date.now();
  const div  = document.createElement("div");
  div.className = "chat-msg bot";
  div.id = id;
  div.innerHTML = `
    <div class="msg-avatar">✦</div>
    <div class="typing-bubble">
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
    </div>
  `;
  msgs.appendChild(div);
  scrollToBottom();
  return id;
}

function removeTyping(id) {
  document.getElementById(id)?.remove();
}

function scrollToBottom() {
  const msgs = document.getElementById("chatMessages");
  msgs.scrollTop = msgs.scrollHeight;
}

function setSendBtn(enabled) {
  const btn = document.getElementById("chatSendBtn");
  if (btn) btn.disabled = !enabled;
}

function clearChat() {
  const msgs = document.getElementById("chatMessages");
  msgs.innerHTML = `
    <div class="chat-msg bot">
      <div class="msg-avatar">✦</div>
      <div class="msg-bubble">
        <p>Chat cleared! Ask me anything about your finances 💬</p>
      </div>
    </div>
  `;
  chatHistory = [];
}

// ════════════════════════════════
// MARKDOWN FORMATTER (simple)
// ════════════════════════════════
function formatMarkdown(text) {
  return text
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/`(.*?)`/g, `<code style="background:var(--bg4);padding:1px 5px;border-radius:4px;font-family:var(--font-mono);font-size:.85em">$1</code>`)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" style="color:var(--cyan)">$1</a>')
    .replace(/^• (.+)$/gm, "<li>$1</li>")
    .replace(/^- (.+)$/gm,  "<li>$1</li>")
    .replace(/(<li>.*<\/li>(\n|$))+/g, m => `<ul style="margin:8px 0 4px 14px">${m}</ul>`)
    .replace(/\n\n/g, "</p><p>")
    .replace(/\n/g, "<br>")
    .replace(/^(.+)$/, "<p>$1</p>");
}

function escapeHtml(text) {
  return text.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

// ════════════════════════════════
// HOOK INTO DASHBOARD ANALYSIS
// Capture analysis results for context
// ════════════════════════════════
(function hookDashboard() {
  const interval = setInterval(() => {
    if (typeof analyzeFinances === "function") {
      const orig = analyzeFinances;
      window.analyzeFinances = async function() {
        // Call original
        const result = await orig.apply(this, arguments);
        return result;
      };
      clearInterval(interval);
    }
  }, 500);
})();
