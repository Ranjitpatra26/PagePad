// Injected on demand via chrome.scripting.executeScript when the user clicks
// "Pick an element" in the popup. Runs once, cleans up after itself.
(() => {
  if (window.__pagepadPickerActive) return;
  window.__pagepadPickerActive = true;

  const overlay = document.createElement("div");
  overlay.style.cssText = `
    position: fixed; pointer-events: none; z-index: 2147483647;
    border: 2px solid #2f6f62; background: rgba(47, 111, 98, 0.12);
    border-radius: 3px; transition: all 0.06s ease-out;
    box-sizing: border-box;
  `;
  document.documentElement.appendChild(overlay);

  const badge = document.createElement("div");
  badge.style.cssText = `
    position: fixed; z-index: 2147483647; pointer-events: none;
    background: #1a1e26; color: #faf9f6; font: 11px/1.4 -apple-system, sans-serif;
    padding: 3px 7px; border-radius: 5px; white-space: nowrap;
  `;
  document.documentElement.appendChild(badge);

  let current = null;

  function describeTarget(el) {
    const tag = el.tagName.toLowerCase();
    const id = el.id ? `#${el.id}` : "";
    const cls = el.classList.length ? "." + [...el.classList].slice(0, 2).join(".") : "";
    return tag + id + cls;
  }

  function onMove(e) {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el || el === overlay || el === badge || el === current) return;
    current = el;
    const r = el.getBoundingClientRect();
    overlay.style.left = r.left + "px";
    overlay.style.top = r.top + "px";
    overlay.style.width = r.width + "px";
    overlay.style.height = r.height + "px";
    badge.textContent = describeTarget(el);
    badge.style.left = Math.max(4, r.left) + "px";
    badge.style.top = Math.max(4, r.top - 20) + "px";
  }

  function cleanup() {
    document.removeEventListener("mousemove", onMove, true);
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("keydown", onKey, true);
    overlay.remove();
    badge.remove();
    window.__pagepadPickerActive = false;
  }

  function onClick(e) {
    if (!current) return;
    e.preventDefault();
    e.stopPropagation();

    const cs = getComputedStyle(current);
    const cssLines = [
      `color: ${cs.color};`,
      `background: ${cs.backgroundColor};`,
      `font: ${cs.fontWeight} ${cs.fontSize}/${cs.lineHeight} ${cs.fontFamily};`,
      `padding: ${cs.padding};`,
      `margin: ${cs.margin};`,
      `border: ${cs.border};`,
      `border-radius: ${cs.borderRadius};`,
      `box-shadow: ${cs.boxShadow};`,
    ].join("\n");

    let html = current.outerHTML || "";
    if (html.length > 1500) html = html.slice(0, 1500) + " …(truncated)";

    chrome.runtime.sendMessage({
      type: "picker:result",
      payload: {
        selector: describeTarget(current),
        html,
        css: cssLines,
        pageUrl: location.href,
      },
    });

    cleanup();
  }

  function onKey(e) {
    if (e.key === "Escape") {
      chrome.runtime.sendMessage({ type: "picker:cancelled" });
      cleanup();
    }
  }

  document.addEventListener("mousemove", onMove, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("keydown", onKey, true);
})();
