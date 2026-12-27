// Tracks if the app can be installed and if it is already installed.
// The browser fires "beforeinstallprompt" early, so we listen as soon as this file loads.

let deferredPrompt = null;
let snapshot = { mode: "none", ios: false };
const listeners = new Set();

function inStandalone() {
  if (typeof window === "undefined") return false;
  const modes = ["standalone", "minimal-ui", "window-controls-overlay"];
  const byMedia = modes.some((m) => window.matchMedia?.(`(display-mode: ${m})`).matches);
  return byMedia || window.navigator.standalone === true;
}

function isIos() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function buildSnapshot() {
  if (inStandalone()) return { mode: "installed", ios: false };
  if (deferredPrompt) return { mode: "prompt", ios: false };
  if (isIos()) return { mode: "ios", ios: true };
  return { mode: "none", ios: false };
}

function refresh() {
  const next = buildSnapshot();
  if (next.mode !== snapshot.mode) {
    snapshot = next;
    listeners.forEach((fn) => fn());
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    refresh();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    refresh();
  });
  // The display mode changes when the user installs the app and opens it from the home screen
  ["standalone", "minimal-ui", "window-controls-overlay"].forEach((m) => {
    window.matchMedia?.(`(display-mode: ${m})`)?.addEventListener?.("change", refresh);
  });
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getSnapshot() {
  return snapshot;
}

// Shows the browser install prompt. Resolves to "accepted", "dismissed" or null.
export async function promptInstall() {
  const event = deferredPrompt;
  if (!event) return null;
  deferredPrompt = null;
  refresh();
  try {
    event.prompt();
    const choice = await event.userChoice;
    return choice?.outcome || null;
  } catch {
    return null;
  }
}
