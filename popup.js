// ---- Site context ----
let currentTab = null;
let siteKey = "site:unknown";
let siteLabel = "this page";
let site = { tasks: [], notes: [], colors: [], designs: [], snaps: [] };

// ---- Elements ----
const tabs = document.querySelectorAll(".tab");
const panels = {
  tasks: document.getElementById("panel-tasks"),
  notes: document.getElementById("panel-notes"),
  colors: document.getElementById("panel-colors"),
  snap: document.getElementById("panel-snap"),
  design: document.getElementById("panel-design"),
  focus: document.getElementById("panel-focus"),
};
const siteChip = document.getElementById("site-chip");

init();

async function init() {
  await resolveSite();
  await loadSite();
  setActiveTab("tasks");
  renderAll();
  wireTasks();
  wireNotes();
  wireColors();
  wireSnaps();
  wireDesign();
  wireFocusTimer();
}

async function resolveSite() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    currentTab = tab;
    const url = new URL(tab.url);
    if (["http:", "https:", "file:"].includes(url.protocol)) {
      siteKey = "site:" + url.hostname;
      siteLabel = url.hostname;
    } else {
      siteKey = "site:special";
      siteLabel = url.protocol.replace(":", "") + " page";
    }
  } catch {
    siteKey = "site:unknown";
    siteLabel = "this page";
  }
  siteChip.textContent = siteLabel;
  siteChip.title = siteLabel;
}

async function loadSite() {
  const stored = await chrome.storage.local.get(siteKey);
  site = stored[siteKey] || { tasks: [], notes: [], colors: [], designs: [], snaps: [] };
}

function persistSite() {
  chrome.storage.local.set({ [siteKey]: site });
}

function renderAll() {
  renderTasks();
  renderNotes();
  renderColors();
  renderSnaps();
  renderDesigns();
}

// ---- Tabs ----
tabs.forEach((tab) => tab.addEventListener("click", () => setActiveTab(tab.dataset.tab)));

function setActiveTab(name) {
  tabs.forEach((t) => t.setAttribute("aria-selected", t.dataset.tab === name ? "true" : "false"));
  Object.entries(panels).forEach(([key, el]) => (el.hidden = key !== name));
}

// ---- Utility ----
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function uid() {
  return crypto.randomUUID();
}

async function copyToClipboard(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
    if (btn) {
      const original = btn.textContent;
      btn.textContent = "Copied";
      btn.classList.add("copied");
      setTimeout(() => {
        btn.textContent = original;
        btn.classList.remove("copied");
      }, 1200);
    }
  } catch (err) {
    console.error("Clipboard write failed", err);
  }
}

// ================= TASKS =================
function wireTasks() {
  const form = document.getElementById("task-form");
  const input = document.getElementById("task-input");
  const list = document.getElementById("task-list");
  const clearDoneBtn = document.getElementById("clear-done");

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    site.tasks.unshift({ id: uid(), text, done: false, createdAt: Date.now() });
    input.value = "";
    persistSite();
    renderTasks();
  });

  list.addEventListener("click", (e) => {
    const row = e.target.closest(".item-row");
    if (!row) return;
    const id = row.dataset.id;
    if (e.target.classList.contains("item-check")) {
      const task = site.tasks.find((t) => t.id === id);
      if (task) task.done = !task.done;
      persistSite();
      renderTasks();
    }
    if (e.target.classList.contains("item-delete")) {
      site.tasks = site.tasks.filter((t) => t.id !== id);
      persistSite();
      renderTasks();
    }
  });

  clearDoneBtn.addEventListener("click", () => {
    site.tasks = site.tasks.filter((t) => !t.done);
    persistSite();
    renderTasks();
  });
}

function renderTasks() {
  const list = document.getElementById("task-list");
  const empty = document.getElementById("task-empty");
  const count = document.getElementById("task-count");
  const clearDoneBtn = document.getElementById("clear-done");

  list.innerHTML = "";
  empty.hidden = site.tasks.length !== 0;

  site.tasks.forEach((task) => {
    const li = document.createElement("li");
    li.className = "item-row" + (task.done ? " done" : "");
    li.dataset.id = task.id;
    li.innerHTML = `
      <button class="item-check${task.done ? " checked" : ""}" aria-label="Toggle done">${task.done ? "✓" : ""}</button>
      <span class="item-text">${escapeHtml(task.text)}</span>
      <button class="item-delete" aria-label="Delete task">×</button>
    `;
    list.appendChild(li);
  });

  count.textContent = `${site.tasks.filter((t) => !t.done).length} open`;
  clearDoneBtn.hidden = site.tasks.every((t) => !t.done);
}

// ================= NOTES =================
function wireNotes() {
  const form = document.getElementById("note-form");
  const input = document.getElementById("note-input");
  const list = document.getElementById("note-list");

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    site.notes.unshift({ id: uid(), text, createdAt: Date.now() });
    input.value = "";
    persistSite();
    renderNotes();
  });

  list.addEventListener("click", (e) => {
    if (!e.target.classList.contains("item-delete")) return;
    const id = e.target.closest(".item-row").dataset.id;
    site.notes = site.notes.filter((n) => n.id !== id);
    persistSite();
    renderNotes();
  });
}

function renderNotes() {
  const list = document.getElementById("note-list");
  const empty = document.getElementById("note-empty");
  list.innerHTML = "";
  empty.hidden = site.notes.length !== 0;

  site.notes.forEach((note) => {
    const li = document.createElement("li");
    li.className = "item-row";
    li.dataset.id = note.id;
    li.innerHTML = `
      <span class="item-note-text">${escapeHtml(note.text)}</span>
      <button class="item-delete" aria-label="Delete note">×</button>
    `;
    list.appendChild(li);
  });
}

// ================= COLORS =================
function wireColors() {
  const pickBtn = document.getElementById("pick-color");
  const list = document.getElementById("color-list");

  pickBtn.addEventListener("click", async () => {
    if (!("EyeDropper" in window)) {
      alert("Your Chrome version doesn't support the eyedropper yet. Update Chrome to use this.");
      return;
    }
    try {
      const eyeDropper = new EyeDropper();
      const result = await eyeDropper.open();
      site.colors.unshift({ id: uid(), hex: result.sRGBHex, createdAt: Date.now() });
      persistSite();
      renderColors();
    } catch {
      // user cancelled the pick — no-op
    }
  });

  list.addEventListener("click", (e) => {
    const row = e.target.closest(".swatch-row");
    if (!row) return;
    const id = row.dataset.id;
    if (e.target.classList.contains("copy-btn")) {
      const color = site.colors.find((c) => c.id === id);
      if (color) copyToClipboard(color.hex, e.target);
    }
    if (e.target.classList.contains("item-delete")) {
      site.colors = site.colors.filter((c) => c.id !== id);
      persistSite();
      renderColors();
    }
  });
}

function renderColors() {
  const list = document.getElementById("color-list");
  const empty = document.getElementById("color-empty");
  list.innerHTML = "";
  empty.hidden = site.colors.length !== 0;

  site.colors.forEach((color) => {
    const li = document.createElement("li");
    li.className = "swatch-row";
    li.dataset.id = color.id;
    li.innerHTML = `
      <span class="swatch-dot" style="background:${color.hex}"></span>
      <span class="swatch-hex">${color.hex.toUpperCase()}</span>
      <button class="copy-btn" type="button">Copy</button>
      <button class="item-delete" aria-label="Delete color">×</button>
    `;
    list.appendChild(li);
  });
}

// ================= SNAPSHOTS =================
function wireSnaps() {
  const takeBtn = document.getElementById("take-snap");
  const list = document.getElementById("snap-list");

  takeBtn.addEventListener("click", async () => {
    try {
      const dataUrl = await chrome.tabs.captureVisibleTab({ format: "png" });

      // Full-resolution download to the user's Downloads folder.
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      chrome.downloads.download({
        url: dataUrl,
        filename: `PagePad/${siteLabel}-${stamp}.png`,
        saveAs: false,
      });

      // Small thumbnail kept in the popup gallery.
      const thumb = await resizeDataUrl(dataUrl, 240);
      site.snaps.unshift({ id: uid(), thumb, createdAt: Date.now() });
      site.snaps = site.snaps.slice(0, 12); // cap gallery size
      persistSite();
      renderSnaps();
    } catch (err) {
      console.error("Capture failed", err);
      alert("Couldn't capture this tab. Some pages (like chrome:// or the Web Store) block screenshots.");
    }
  });

  list.addEventListener("click", (e) => {
    if (!e.target.classList.contains("snap-delete")) return;
    const id = e.target.closest(".snap-cell").dataset.id;
    site.snaps = site.snaps.filter((s) => s.id !== id);
    persistSite();
    renderSnaps();
  });
}

function resizeDataUrl(dataUrl, maxWidth) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.7));
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

function renderSnaps() {
  const list = document.getElementById("snap-list");
  const empty = document.getElementById("snap-empty");
  list.innerHTML = "";
  empty.hidden = site.snaps.length !== 0;

  site.snaps.forEach((snap) => {
    const li = document.createElement("li");
    li.className = "snap-cell";
    li.dataset.id = snap.id;
    li.innerHTML = `
      <img src="${snap.thumb}" alt="Screenshot" />
      <button class="snap-delete" aria-label="Delete screenshot">×</button>
    `;
    list.appendChild(li);
  });
}

// ================= DESIGN / ELEMENT PICKER =================
function wireDesign() {
  const pickBtn = document.getElementById("pick-element");
  const list = document.getElementById("design-list");

  pickBtn.addEventListener("click", async () => {
    if (!currentTab || !currentTab.id) return;
    try {
      await chrome.scripting.executeScript({
        target: { tabId: currentTab.id },
        files: ["scripts/elementPicker.js"],
      });
      window.close(); // let the user interact with the page directly
    } catch (err) {
      console.error(err);
      alert("Can't inspect this page (browser system pages don't allow it). Try a regular website.");
    }
  });

  list.addEventListener("click", (e) => {
    const row = e.target.closest(".item-row");
    if (!row) return;
    const id = row.dataset.id;
    if (e.target.classList.contains("copy-btn")) {
      const item = site.designs.find((d) => d.id === id);
      if (item) copyToClipboard(`${item.html}\n\n/* computed styles */\n${item.css}`, e.target);
    }
    if (e.target.classList.contains("item-delete")) {
      site.designs = site.designs.filter((d) => d.id !== id);
      persistSite();
      renderDesigns();
    }
  });
}

// Note: the popup closes itself before the picker runs (see wireDesign above),
// so the result is saved by background.js — it'll show up next time this panel opens.

function renderDesigns() {
  const list = document.getElementById("design-list");
  const empty = document.getElementById("design-empty");
  list.innerHTML = "";
  empty.hidden = site.designs.length !== 0;

  site.designs.forEach((item) => {
    const li = document.createElement("li");
    li.className = "item-row";
    li.dataset.id = item.id;
    li.innerHTML = `
      <span class="item-text"><strong>${escapeHtml(item.selector)}</strong><br/><span style="color:#9a978f;font-size:11.5px;">Element markup + computed styles</span></span>
      <button class="copy-btn" type="button">Copy</button>
      <button class="item-delete" aria-label="Delete grabbed element">×</button>
    `;
    list.appendChild(li);
  });
}

// ================= FOCUS TIMER =================
let timerInterval = null;

function wireFocusTimer() {
  const startBtn = document.getElementById("timer-start");
  const resetBtn = document.getElementById("timer-reset");
  const focusMinInput = document.getElementById("focus-min");
  const breakMinInput = document.getElementById("break-min");

  refreshTimerDisplay();
  timerInterval = setInterval(refreshTimerDisplay, 1000);

  startBtn.addEventListener("click", async () => {
    const { timer } = await chrome.storage.local.get("timer");
    const t = timer || { mode: "focus", running: false, endsAt: null, focusMin: 25, breakMin: 5 };

    if (t.running) {
      // Pause: freeze remaining time.
      const remainingMs = Math.max(0, t.endsAt - Date.now());
      await chrome.storage.local.set({
        timer: { ...t, running: false, endsAt: null, remainingMs },
      });
      chrome.runtime.sendMessage({ type: "timer:clear" });
    } else {
      const focusMin = clampInt(focusMinInput.value, 5, 90, 25);
      const breakMin = clampInt(breakMinInput.value, 1, 30, 5);
      const remainingMs = t.remainingMs ?? (t.mode === "focus" ? focusMin : breakMin) * 60 * 1000;
      const endsAt = Date.now() + remainingMs;
      await chrome.storage.local.set({
        timer: { mode: t.mode || "focus", running: true, endsAt, focusMin, breakMin },
      });
      chrome.runtime.sendMessage({ type: "timer:schedule", endsAt });
    }
    refreshTimerDisplay();
  });

  resetBtn.addEventListener("click", async () => {
    const focusMin = clampInt(focusMinInput.value, 5, 90, 25);
    const breakMin = clampInt(breakMinInput.value, 1, 30, 5);
    await chrome.storage.local.set({
      timer: { mode: "focus", running: false, endsAt: null, focusMin, breakMin },
    });
    chrome.runtime.sendMessage({ type: "timer:clear" });
    refreshTimerDisplay();
  });
}

function clampInt(val, min, max, fallback) {
  const n = parseInt(val, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

async function refreshTimerDisplay() {
  const { timer } = await chrome.storage.local.get("timer");
  const t = timer || { mode: "focus", running: false, endsAt: null, focusMin: 25, breakMin: 5 };

  const modeLabel = document.getElementById("timer-mode");
  const clock = document.getElementById("timer-clock");
  const startBtn = document.getElementById("timer-start");
  const focusMinInput = document.getElementById("focus-min");
  const breakMinInput = document.getElementById("break-min");

  modeLabel.textContent = t.mode === "focus" ? "Focus" : "Break";
  startBtn.textContent = t.running ? "Pause" : "Start";
  focusMinInput.value = t.focusMin ?? 25;
  breakMinInput.value = t.breakMin ?? 5;

  let ms;
  if (t.running && t.endsAt) {
    ms = Math.max(0, t.endsAt - Date.now());
  } else if (t.remainingMs != null) {
    ms = t.remainingMs;
  } else {
    ms = (t.mode === "focus" ? t.focusMin ?? 25 : t.breakMin ?? 5) * 60 * 1000;
  }

  const totalSec = Math.ceil(ms / 1000);
  const mm = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const ss = String(totalSec % 60).padStart(2, "0");
  clock.textContent = `${mm}:${ss}`;
}
