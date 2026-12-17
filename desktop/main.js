const { app, BrowserWindow, shell, session } = require("electron");
const path = require("path");
const fs = require("fs");

const config = JSON.parse(fs.readFileSync(path.join(__dirname, "config.json"), "utf8"));
const APP_URL = new URL(config.url);
const APP_ORIGIN = APP_URL.origin;
let win;

// Only one copy of the app at a time.
if (!app.requestSingleInstanceLock()) app.quit();
app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

function isOurs(url) { try { return new URL(url).origin === APP_ORIGIN; } catch { return false; } }

function create() {
  win = new BrowserWindow({
    width: 1200, height: 800, minWidth: 380, minHeight: 600,
    backgroundColor: "#f3f6f4", title: "Officials", autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  const wc = win.webContents;
  // Links to other websites open in the normal browser, never inside the app.
  wc.setWindowOpenHandler(({ url }) => {
    if (/^https?:|^mailto:|^tel:/.test(url) && !isOurs(url)) shell.openExternal(url);
    else if (isOurs(url)) wc.loadURL(url);
    return { action: "deny" };
  });
  wc.on("will-navigate", (e, url) => {
    if (url.startsWith("officials-retry:")) { e.preventDefault(); win.loadURL(APP_URL.href); return; }
    if (!isOurs(url) && !url.startsWith("file:")) { e.preventDefault(); if (/^https?:|^mailto:|^tel:/.test(url)) shell.openExternal(url); }
  });
  wc.on("did-fail-load", (_e, code, _d, _u, isMainFrame) => {
    if (isMainFrame && code !== -3) win.loadFile(path.join(__dirname, "offline.html"));
  });
  win.loadURL(APP_URL.href);
}

app.whenReady().then(() => {
  // Camera, location and notifications are allowed for Officials only, nothing else.
  const allowed = new Set(["geolocation", "media", "notifications", "clipboard-sanitized-write"]);
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => {
    cb(allowed.has(permission) && isOurs(wc.getURL()));
  });
  create();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) create(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
