/** Screen comfort: Normal, Dark or Auto, plus an Eye comfort filter (warm tint that cuts blue light), like Samsung's. Stored on this device only. */
export type Display = { theme: "light" | "dark" | "auto"; eye: number }; // eye: 0 = off, 10 to 100 = strength
export const DISPLAY_KEY = "officials_display";
export const DEFAULT_DISPLAY: Display = { theme: "light", eye: 0 };

export function getDisplay(): Display {
  try {
    const d = JSON.parse(localStorage.getItem(DISPLAY_KEY) || "null");
    if (d && ["light", "dark", "auto"].includes(d.theme)) return { theme: d.theme, eye: Math.max(0, Math.min(100, Number(d.eye) || 0)) };
  } catch { /* storage blocked or not set */ }
  return DEFAULT_DISPLAY;
}

export function resolveTheme(d: Display): "light" | "dark" {
  if (d.theme !== "auto") return d.theme;
  try { return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"; } catch { return "light"; }
}

export function applyDisplay(d: Display) {
  const root = document.documentElement;
  const t = resolveTheme(d);
  root.dataset.theme = t;
  root.style.colorScheme = t;
  root.style.setProperty("--eye", String(d.eye ? 0.08 + (d.eye / 100) * 0.4 : 0));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", t === "dark" ? "#0e1613" : "#0f6b56");
}

export function saveDisplay(d: Display) {
  try { localStorage.setItem(DISPLAY_KEY, JSON.stringify(d)); } catch { /* storage blocked */ }
  applyDisplay(d);
  window.dispatchEvent(new Event("officials:display-changed"));
}

/** The same logic as a string, run in the page head so there is no flash of the wrong screen. */
export const DISPLAY_BOOT = `(function(){try{var d=JSON.parse(localStorage.getItem("${DISPLAY_KEY}")||"null")||{theme:"light",eye:0};var t=d.theme==="auto"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):d.theme;var r=document.documentElement;r.dataset.theme=t;r.style.colorScheme=t;r.style.setProperty("--eye",String(d.eye?0.08+(d.eye/100)*0.4:0))}catch(e){}})();`;
