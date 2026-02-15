import "./style.css";

const chatEl = document.getElementById("chat");
const formEl = document.getElementById("form");
const inputEl = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");
const seqValueEl = document.getElementById("sequenceValue");
const resetSeqBtn = document.getElementById("resetSequenceBtn");

function createSequenceId() {
  if (typeof crypto?.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return String(Date.now());
}

function getOrCreateSequenceId() {
  const key = "bb_sequence_id";
  let value = localStorage.getItem(key);
  if (!value) {
    value = createSequenceId();
    localStorage.setItem(key, value);
  }
  return value;
}

function resetSequenceId() {
  const key = "bb_sequence_id";
  const value = createSequenceId();
  localStorage.setItem(key, value);
  return value;
}

let sequenceId = getOrCreateSequenceId();
seqValueEl.textContent = sequenceId;

resetSeqBtn.addEventListener("click", () => {
  sequenceId = resetSequenceId();
  seqValueEl.textContent = sequenceId;
  addSystemLine("Sequence reset.");
});

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function severityDotClass(severity) {
  const normalized = String(severity || "").toLowerCase();
  if (normalized === "mild") {
    return "mild";
  }
  if (normalized === "severe") {
    return "severe";
  }
  return "neutral";
}

function scrollToBottom() {
  chatEl.scrollTop = chatEl.scrollHeight;
}

function addMessage({ role, text, meta }) {
  const wrap = document.createElement("div");
  wrap.className = `msg ${role}`;

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.innerHTML = escapeHtml(text).replaceAll("\n", "<br />");

  if (meta) {
    const metaRow = document.createElement("div");
    metaRow.className = "rowMeta";

    const severityBadge = document.createElement("span");
    severityBadge.className = "badge";
    severityBadge.innerHTML = `<span class="dot ${severityDotClass(meta.severity)}"></span><span>Severity: ${escapeHtml(meta.severity)}</span>`;

    const boundaryBadge = document.createElement("span");
    boundaryBadge.className = "badge";
    boundaryBadge.textContent = `Boundary applied: ${meta.boundaryApplied ? "Yes" : "No"}`;

    metaRow.appendChild(severityBadge);
    metaRow.appendChild(boundaryBadge);
    bubble.appendChild(metaRow);
  }

  wrap.appendChild(bubble);
  chatEl.appendChild(wrap);
  scrollToBottom();
}

function addSystemLine(text) {
  const wrap = document.createElement("div");
  wrap.className = "msg assistant";

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.style.background = "rgba(255, 255, 255, 0.01)";
  bubble.style.borderStyle = "dashed";
  bubble.innerHTML = `<span style="color: rgba(232, 238, 252, 0.75); font-size: 12px;">${escapeHtml(text)}</span>`;

  wrap.appendChild(bubble);
  chatEl.appendChild(wrap);
  scrollToBottom();
}

addSystemLine("Ready. Messages are sent with a stable sequenceId until you reset it.");

async function callRespond(message) {
  const response = await fetch("/respond", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, sequenceId }),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const errorHint = data ? JSON.stringify(data) : `HTTP ${response.status}`;
    throw new Error(`Request failed: ${errorHint}`);
  }

  return data;
}

formEl.addEventListener("submit", async (event) => {
  event.preventDefault();

  const message = inputEl.value.trim();
  if (!message) {
    return;
  }

  inputEl.value = "";
  inputEl.focus();
  addMessage({ role: "user", text: message });

  sendBtn.disabled = true;
  inputEl.disabled = true;

  try {
    const data = await callRespond(message);
    addMessage({
      role: "assistant",
      text: typeof data?.responseText === "string" ? data.responseText : "",
      meta: {
        severity: typeof data?.severity === "string" ? data.severity : "Neutral",
        boundaryApplied: Boolean(data?.boundaryApplied),
      },
    });
  } catch (error) {
    addSystemLine(error instanceof Error ? error.message : "Unknown error calling /respond");
  } finally {
    sendBtn.disabled = false;
    inputEl.disabled = false;
    inputEl.focus();
  }
});
