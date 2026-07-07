// ---- Install ----
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    chrome.storage.local.set({
      timer: {
        mode: "focus",
        running: false,
        endsAt: null,
        focusMin: 25,
        breakMin: 5,
      },
    });
  }
});

const ALARM_NAME = "pagepad-timer";

// ---- Timer alarm ----
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== ALARM_NAME) return;

  const { timer } = await chrome.storage.local.get("timer");
  if (!timer) return;

  const finishedMode = timer.mode;
  const nextMode = finishedMode === "focus" ? "break" : "focus";
  const nextMinutes = nextMode === "focus" ? timer.focusMin : timer.breakMin;
  const nextEndsAt = Date.now() + nextMinutes * 60 * 1000;

  await chrome.storage.local.set({
    timer: { ...timer, mode: nextMode, endsAt: nextEndsAt, running: true },
  });
  chrome.alarms.create(ALARM_NAME, { when: nextEndsAt });

  chrome.notifications.create({
    type: "basic",
    iconUrl: "icons/icon128.png",
    title: finishedMode === "focus" ? "Focus session done" : "Break's over",
    message:
      finishedMode === "focus"
        ? `Nice work. Time for a ${timer.breakMin}-minute break.`
        : `Back to it — ${timer.focusMin} minutes on the clock.`,
    priority: 1,
  });
});

// ---- Messages from the popup (start/stop/reset timer, so the alarm stays in sync) ----
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === "timer:schedule") {
    chrome.alarms.create(ALARM_NAME, { when: msg.endsAt });
    sendResponse({ ok: true });
  }
  if (msg?.type === "timer:clear") {
    chrome.alarms.clear(ALARM_NAME);
    sendResponse({ ok: true });
  }

  // The popup closes itself right before the element picker runs (so the user can
  // click the actual page), so the picker's result has to be saved here instead.
  if (msg?.type === "picker:result") {
    saveDesignGrab(msg.payload);
  }

  return true;
});

async function saveDesignGrab(payload) {
  let siteKey = "site:special";
  try {
    const url = new URL(payload.pageUrl);
    if (["http:", "https:", "file:"].includes(url.protocol)) {
      siteKey = "site:" + url.hostname;
    }
  } catch {
    // keep default
  }

  const stored = await chrome.storage.local.get(siteKey);
  const site = stored[siteKey] || { tasks: [], notes: [], colors: [], designs: [], snaps: [] };
  site.designs.unshift({
    id: crypto.randomUUID(),
    selector: payload.selector,
    html: payload.html,
    css: payload.css,
    createdAt: Date.now(),
  });
  await chrome.storage.local.set({ [siteKey]: site });

  chrome.notifications.create({
    type: "basic",
    iconUrl: "icons/icon128.png",
    title: "Element saved",
    message: `Grabbed ${payload.selector} — reopen PagePad → Design to copy it.`,
    priority: 0,
  });
}
