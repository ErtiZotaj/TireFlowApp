// OPTION B: Frontend on :5173, Backend on :3000
// This file assumes backend is reachable at API_BASE.
// IMPORTANT: backend must have CORS enabled with credentials for http://localhost:5173

const API_BASE = "http://localhost:3000";

const state = {
  rows: [],
  adjustedCount: 0,
  totalWarehouseQty: 0,
  totalTruckQty: 0,
  sessionName: "",
  warehouseId: null,
  user: null,
  backendOnline: false,
  _authMode: "login",
};

const els = {};

document.addEventListener("DOMContentLoaded", async () => {
  cacheDom();
  bindEvents();

  // Warm-up: check backend + user + warehouses
  await bootstrap();
  renderTable();
});

function cacheDom() {
  els.form = document.getElementById("pasteForm");
  els.rawInput = document.getElementById("rawInput");
  els.tableBody = document.getElementById("tableBody");
  els.toast = document.getElementById("toast");
  els.statLines = document.getElementById("statLines");
  els.statQuantity = document.getElementById("statQuantity");
  els.statAdjusted = document.getElementById("statAdjusted");
  els.connectionStatus = document.getElementById("connectionStatus");
  els.resetTable = document.getElementById("resetTable");
  els.loadSample = document.getElementById("loadSample");
  els.saveChanges = document.getElementById("saveChanges");
  els.sessionName = document.getElementById("sessionName");
  els.warehouseSelect = document.getElementById("warehouseSelect");
  els.newWarehouse = document.getElementById("newWarehouse");
  els.exportExcel = document.getElementById("exportExcel");
  els.parseNotes = document.getElementById("parseNotes");

  // auth
  els.userHint = document.getElementById("userHint");
  els.loginBtn = document.getElementById("loginBtn");
  els.registerBtn = document.getElementById("registerBtn");
  els.logoutBtn = document.getElementById("logoutBtn");
  els.authModal = document.getElementById("authModal");
  els.authTitle = document.getElementById("authTitle");
  els.authForm = document.getElementById("authForm");
  els.authEmail = document.getElementById("authEmail");
  els.authPassword = document.getElementById("authPassword");
  els.authSubmit = document.getElementById("authSubmit");
  els.authCancel = document.getElementById("authCancel");
}

function bindEvents() {
  els.form.addEventListener("submit", async (e) => {
    e.preventDefault();
    await handleParse();
  });

  els.resetTable.addEventListener("click", () => {
    state.rows = [];
    state.totalWarehouseQty = 0;
    state.totalTruckQty = 0;
    state.adjustedCount = 0;
    renderTable();
    showToast("Cleared current table.");
  });

  els.loadSample.addEventListener("click", () => {
    els.rawInput.value = sampleText;
    showToast("Sample data loaded. Click Parse to build the table.");
  });

  els.saveChanges.addEventListener("click", () => {
    syncSave();
  });

  els.exportExcel.addEventListener("click", () => {
    exportExcel();
  });

  els.warehouseSelect.addEventListener("change", () => {
    state.warehouseId = Number(els.warehouseSelect.value);
    showToast("Warehouse selected.");
  });

  els.newWarehouse.addEventListener("click", async () => {
    const name = prompt("Warehouse name (e.g. Warehouse 2):", "Warehouse 2");
    if (!name) return;
    await createWarehouse(name.trim());
  });

  // auth UI
  els.loginBtn.addEventListener("click", () => openAuthModal("login"));
  els.registerBtn.addEventListener("click", () => openAuthModal("register"));
  els.logoutBtn.addEventListener("click", () => logout());
  els.authCancel.addEventListener("click", closeAuthModal);
  els.authModal.addEventListener("click", (e) => {
    if (e.target === els.authModal) closeAuthModal();
  });
  els.authForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    await submitAuth();
  });
}

async function bootstrap() {
  setStatus("Checking backend...");
  try {
    const res = await fetch(`${API_BASE}/api/health`, {
      credentials: "include",
    });
    if (!res.ok) throw new Error("Health check failed");
    state.backendOnline = true;
    setStatus("Backend online.");
  } catch (e) {
    state.backendOnline = false;
    setStatus("Backend unavailable. Start the backend on port 3000.");
  }

  await refreshMe();
  await loadWarehouses();
}

async function refreshMe() {
  try {
    const res = await fetch(`${API_BASE}/api/auth/me`, {
      credentials: "include",
    });
    const data = await res.json();
    state.user = data.user;

    if (data.user) {
      els.userHint.textContent = `Logged in as ${data.user.email}`;
      els.loginBtn.style.display = "none";
      els.registerBtn.style.display = "none";
      els.logoutBtn.style.display = "inline-block";
    } else {
      els.userHint.textContent = "Not signed in.";
      els.loginBtn.style.display = "inline-block";
      els.registerBtn.style.display = "inline-block";
      els.logoutBtn.style.display = "none";
    }
  } catch {
    // ignore
  }
}

async function createWarehouse(name) {
  if (!state.backendOnline) {
    showToast("Backend unavailable. Cannot create warehouse.", true);
    return;
  }
  try {
    const res = await fetch(`${API_BASE}/api/warehouses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ name }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Failed to create warehouse");
    await loadWarehouses();
    // Select the newest one if returned
    state.warehouseId = data.warehouse?.id || state.warehouseId;
    if (state.warehouseId) els.warehouseSelect.value = String(state.warehouseId);
    showToast("Warehouse created.");
  } catch (e) {
    showToast(e.message || "Failed to create warehouse.", true);
  }
}

async function loadWarehouses() {
  try {
    const res = await fetch(`${API_BASE}/api/warehouses`, {
      credentials: "include",
    });
    const data = await res.json();
    const list = data.warehouses || [];
    els.warehouseSelect.innerHTML = "";

    list.forEach((w) => {
      const opt = document.createElement("option");
      opt.value = w.id;
      opt.textContent = w.name;
      els.warehouseSelect.appendChild(opt);
    });

    if (list.length) {
      state.warehouseId = list[0].id;
      els.warehouseSelect.value = String(list[0].id);
    }
  } catch (e) {
    // keep empty
  }
}

function openAuthModal(mode) {
  state._authMode = mode;
  els.authTitle.textContent = mode === "register" ? "Sign up" : "Log in";
  els.authSubmit.textContent = mode === "register" ? "Create account" : "Log in";
  els.authEmail.value = "";
  els.authPassword.value = "";
  els.authModal.style.display = "flex";
  setTimeout(() => els.authEmail.focus(), 0);
}

function closeAuthModal() {
  els.authModal.style.display = "none";
}

async function submitAuth() {
  const mode = state._authMode || "login";
  const email = els.authEmail.value.trim();
  const password = els.authPassword.value;

  try {
    const endpoint = mode === "register" ? "register" : "login";
    const res = await fetch(`${API_BASE}/api/auth/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Auth failed");

    closeAuthModal();
    await refreshMe();
    await loadWarehouses();
    showToast(mode === "register" ? "Account created." : "Logged in.");
  } catch (e) {
    showToast(e.message || "Auth failed.", true);
  }
}

async function logout() {
  try {
    await fetch(`${API_BASE}/api/auth/logout`, {
      method: "POST",
      credentials: "include",
    });
    await refreshMe();
    await loadWarehouses();
    showToast("Logged out.");
  } catch {
    showToast("Logout failed.", true);
  }
}

async function handleParse() {
  const raw = els.rawInput.value.trim();
  state.sessionName = (els.sessionName.value || "").trim() || buildSessionName();

  if (!raw) {
    showToast("Paste tire text before parsing.", true);
    return;
  }

  if (!state.backendOnline) {
    showToast("Backend unavailable. Start the backend first.", true);
    return;
  }

  setStatus("Parsing...");
  els.parseNotes.style.display = "none";
  els.parseNotes.innerHTML = "";

  let response;
  try {
    response = await parseViaBackend(raw, state.sessionName, state.warehouseId);
  } catch (e) {
    setStatus("Parse failed.");
    showToast(e.message || "Parse failed", true);
    return;
  }

  setStatus("Parsed.");

  state.rows = normalizeRows(response.rows);
  state.adjustedCount = 0;
  computeTotals();
  renderTable();

  if (response.warnings?.length || response.corrections?.length) {
    renderNotes(response);
  }

  showToast(`Table built for ${state.sessionName}`);
}

function renderNotes({ warnings = [], corrections = [] }) {
  const parts = [];
  if (corrections.length) {
    const items = corrections
      .map(
        (c) =>
          `Line ${c.line}: <b>${c.field}</b> “${escapeHtml(c.from)}” → “${escapeHtml(
            c.to
          )}”`
      )
      .join("<br/>");
    parts.push(`<b>Auto-corrections</b><br/>${items}`);
  }
  if (warnings.length) {
    const items = warnings
      .map(
        (w) =>
          `Line ${w.line}: ${escapeHtml(w.message)}<br/><span style="opacity:.8">${escapeHtml(
            w.input || ""
          )}</span>`
      )
      .join("<br/><br/>");
    parts.push(`<b>Warnings</b><br/>${items}`);
  }
  els.parseNotes.innerHTML = parts.join(
    '<hr style="border:none;border-top:1px solid var(--border);margin:10px 0"/>'
  );
  els.parseNotes.style.display = "block";
}

async function parseViaBackend(raw, sessionName, warehouseId) {
  const res = await fetch(`${API_BASE}/api/parse`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ raw, sessionName, warehouseId }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Backend parse failed: ${res.status}`);
  }
  if (!Array.isArray(data.rows)) {
    throw new Error("Malformed backend response.");
  }
  return data;
}

function normalizeRows(rows) {
  return rows.map((row) => ({
    id:
      row.id ??
      (crypto.randomUUID?.() ||
        `row-${Date.now()}-${Math.random().toString(16).slice(2)}`),
    brand: row.brand || "Unknown",
    size: row.size || "N/A",
    extra_info: row.extra_info || "",
    truck_quantity: Number(row.truck_quantity) || 0,
    quantity: Number(row.quantity) || 0,
    adjusted: 0,
  }));
}

function renderTable() {
  els.tableBody.innerHTML = "";

  if (!state.rows.length) {
    els.tableBody.innerHTML =
      '<tr class="empty"><td colspan="6">No data yet. Paste supplier text to build the table.</td></tr>';
    renderStats();
    return;
  }

  const fragment = document.createDocumentFragment();

  state.rows.forEach((row) => {
    const tr = document.createElement("tr");

    const brand = document.createElement("td");
    brand.textContent = row.brand;
    tr.appendChild(brand);

    const size = document.createElement("td");
    size.textContent = row.size;
    tr.appendChild(size);

    const extra = document.createElement("td");
    extra.textContent = row.extra_info || "";
    tr.appendChild(extra);

    const truckQty = document.createElement("td");
    truckQty.textContent = String(row.truck_quantity ?? 0);
    tr.appendChild(truckQty);

    const whQty = document.createElement("td");
    whQty.innerHTML = `<input class="qty-input" type="number" min="0" value="${row.quantity}" data-id="${row.id}" inputmode="numeric" />`;
    tr.appendChild(whQty);

    const adjustTd = document.createElement("td");
    adjustTd.innerHTML = `
      <div class="controls">
        <button class="qty-btn dec" aria-label="decrease" data-id="${row.id}" data-delta="-1">-</button>
        <button class="qty-btn inc" aria-label="increase" data-id="${row.id}" data-delta="1">+</button>
      </div>
    `;
    tr.appendChild(adjustTd);

    fragment.appendChild(tr);
  });

  els.tableBody.appendChild(fragment);
  attachHandlers();
  renderStats();
}

function attachHandlers() {
  // +/- buttons
  els.tableBody.querySelectorAll(".qty-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const delta = Number(btn.dataset.delta || 0);
      const id = btn.dataset.id;
      adjustQuantity(id, delta);
    });
  });

  // direct input
  els.tableBody.querySelectorAll(".qty-input").forEach((inp) => {
    inp.addEventListener("change", () => {
      const id = inp.dataset.id;
      const v = Math.max(0, parseInt(inp.value || "0", 10) || 0);
      setQuantity(id, v);
    });
  });
}

function adjustQuantity(id, delta) {
  const row = state.rows.find((r) => String(r.id) === String(id));
  if (!row) return;

  const nextQty = Math.max(0, row.quantity + delta);
  if (nextQty === row.quantity) return;

  row.quantity = nextQty;
  row.adjusted += delta;
  state.adjustedCount += 1;

  computeTotals();
  renderTable();

  syncUpdate(row).catch((err) => console.warn("Sync update failed", err));
}

function setQuantity(id, value) {
  const row = state.rows.find((r) => String(r.id) === String(id));
  if (!row) return;
  if (value === row.quantity) return;

  row.quantity = value;
  state.adjustedCount += 1;

  computeTotals();
  renderTable();

  syncUpdate(row).catch((err) => console.warn("Sync update failed", err));
}

function computeTotals() {
  state.totalWarehouseQty = state.rows.reduce(
    (sum, r) => sum + (Number(r.quantity) || 0),
    0
  );
  state.totalTruckQty = state.rows.reduce(
    (sum, r) => sum + (Number(r.truck_quantity) || 0),
    0
  );
}

function renderStats() {
  els.statLines.textContent = state.rows.length;
  els.statQuantity.textContent = state.totalWarehouseQty;
  els.statQuantity.title = `Truck total: ${state.totalTruckQty}`;
  els.statAdjusted.textContent = state.adjustedCount;
}

async function syncUpdate(row) {
  if (!state.backendOnline) {
    showToast("Backend unavailable. Changes are not saved.", true);
    return;
  }
  try {
    const res = await fetch(`${API_BASE}/api/update`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        sessionName: state.sessionName,
        row,
        warehouseId: state.warehouseId,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Update failed ${res.status}`);
  } catch (err) {
    showToast("Backend unreachable. Changes are not saved.", true);
    throw err;
  }
}

async function syncSave() {
  if (!state.rows.length) {
    showToast("Nothing to save yet.", true);
    return;
  }
  if (!state.backendOnline) {
    showToast("Backend unavailable. Cannot save.", true);
    return;
  }
  try {
    const res = await fetch(`${API_BASE}/api/save`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        sessionName: state.sessionName || buildSessionName(),
        rows: state.rows,
        warehouseId: state.warehouseId,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Save failed");
    showToast("Session saved.");
  } catch (err) {
    showToast(err.message || "Backend unavailable.", true);
  }
}

async function exportExcel() {
  if (!state.backendOnline) {
    showToast("Backend unavailable. Cannot export.", true);
    return;
  }
  if (!state.sessionName) {
    state.sessionName =
      (els.sessionName.value || "").trim() || buildSessionName();
  }
  if (!state.sessionName) {
    showToast("Set a session name first.", true);
    return;
  }

  try {
    const url = new URL(`${API_BASE}/api/export.xlsx`);
    url.searchParams.set("sessionName", state.sessionName);
    if (state.warehouseId) url.searchParams.set("warehouseId", String(state.warehouseId));

    const res = await fetch(url.toString(), {
      credentials: "include",
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Export failed");
    }

    const blob = await res.blob();
    const a = document.createElement("a");
    const cd = res.headers.get("Content-Disposition") || "";
    const match = cd.match(/filename="?([^";]+)"?/i);
    const filename = match ? match[1] : "tireflow-export.xlsx";
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);

    showToast("Excel exported.");
  } catch (e) {
    showToast(e.message || "Export failed", true);
  }
}

function setStatus(text) {
  els.connectionStatus.textContent = text;
}

function showToast(message, danger = false) {
  els.toast.textContent = message;
  els.toast.classList.toggle("show", true);
  els.toast.style.borderColor = danger ? "rgba(239,68,68,0.6)" : "var(--border)";
  clearTimeout(els.toast._hideTimeout);
  els.toast._hideTimeout = setTimeout(() => {
    els.toast.classList.remove("show");
  }, 2400);
}

function buildSessionName() {
  const d = new Date();
  return `Session ${d.toLocaleDateString()} ${d.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

function escapeHtml(str) {
  return String(str || "").replace(/[&<>"']/g, (m) =>
    ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    }[m])
  );
}

const sampleText = `Warehouse 1
Michelin 225 45 17 32
Goodyear 215/60R16 24
Pirelli 245/40r018 16

Warehouse 2
Michlen 205/55 R16 12`;
