const DEFAULT_API = "http://127.0.0.1:8000/api";

const el = (id) => document.getElementById(id);

function setStatus(message, kind = "") {
  const status = el("status");
  status.textContent = message;
  status.className = kind;
}

function guessJobFields(title, url) {
  let company = "";
  let role = title || "";

  if (url.includes("linkedin.com") && title.includes(" | ")) {
    const parts = title.split(" | ");
    role = parts[0].trim();
    const match = parts[0].match(/^(.*?) at (.*)$/i);
    if (match) {
      role = match[1].trim();
      company = match[2].trim();
    }
  } else if (title.includes(" - ")) {
    const parts = title.split(" - ");
    role = parts[0].trim();
    company = parts[1].replace(/\b(Indeed|Glassdoor|Careers|Jobs)\b/gi, "").trim();
  } else if (title.includes(" at ")) {
    const [r, c] = title.split(" at ");
    role = r.trim();
    company = c.split("|")[0].trim();
  }

  return { company, role };
}

async function init() {
  const stored = await chrome.storage.local.get(["apiUrl", "token"]);
  el("apiUrl").value = stored.apiUrl || DEFAULT_API;
  el("token").value = stored.token || "";

  if (!stored.token) {
    el("config-panel").open = true;
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) {
    el("sourceUrl").value = tab.url || "";
    const guessed = guessJobFields(tab.title || "", tab.url || "");
    if (guessed.company) el("company").value = guessed.company;
    if (guessed.role) el("role").value = guessed.role;
  }
}

el("saveConfig").addEventListener("click", async () => {
  const apiUrl = el("apiUrl").value.trim().replace(/\/+$/, "") || DEFAULT_API;
  const token = el("token").value.trim();
  await chrome.storage.local.set({ apiUrl, token });
  setStatus("API settings saved.", "ok");
});

el("jobForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const stored = await chrome.storage.local.get(["apiUrl", "token"]);
  const apiUrl = (stored.apiUrl || DEFAULT_API).replace(/\/+$/, "");
  const token = stored.token;

  if (!token) {
    el("config-panel").open = true;
    setStatus("Please save your Bearer token first.", "error");
    return;
  }

  const payload = {
    company: el("company").value.trim(),
    role: el("role").value.trim(),
    location: el("location").value.trim() || null,
    source_url: el("sourceUrl").value.trim() || null,
    notes: el("notes").value.trim() || null,
    status: "Applied",
    applied_at: new Date().toISOString().slice(0, 10),
  };

  el("submitBtn").disabled = true;
  setStatus("Saving...");

  try {
    const res = await fetch(`${apiUrl}/jobs`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(body.message || `Request failed (${res.status})`);
    }

    setStatus(`Saved "${payload.company}"!`, "ok");
    el("jobForm").reset();
  } catch (err) {
    setStatus(err.message || "Could not save job.", "error");
  } finally {
    el("submitBtn").disabled = false;
  }
});

init();
