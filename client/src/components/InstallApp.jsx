import { useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Download } from "lucide-react";
import Modal from "./Modal";
import { getSnapshot, promptInstall, subscribe } from "../utils/pwaInstall";

const BASE = "inline-flex items-center justify-center gap-2 text-sm font-semibold transition";

const BUTTON = {
  light: `${BASE} rounded-xl border border-gray-900/15 bg-white px-4 py-2 text-gray-900 hover:bg-gray-50`,
  dark: `${BASE} rounded-xl bg-white/10 px-4 py-2 text-white ring-1 ring-white/15 hover:bg-white/15`,
  text: `${BASE} text-white/70 hover:text-white`,
};

// Install button. Shows only when the app can be installed, and hides when it is installed.
// On iPhone the browser has no install prompt, so the button shows short steps instead.
export default function InstallApp({ variant = "light", compact = false, className = "", label = "Install app" }) {
  const { mode, ios } = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const [help, setHelp] = useState(false);
  const [busy, setBusy] = useState(false);

  if (mode === "installed" || mode === "none") return null;

  const onClick = async () => {
    if (mode === "prompt") {
      setBusy(true);
      await promptInstall();
      setBusy(false);
    } else {
      setHelp(true);
    }
  };

  if (compact) {
    return (
      <>
        <button
          type="button"
          onClick={onClick}
          aria-label={label}
          title={label}
          className={`grid size-10 shrink-0 place-items-center rounded-full hover:bg-white/10 ${className}`}
        >
          <Download size={20} strokeWidth={1.9} />
        </button>
        {help && <HelpModal ios={ios} onClose={() => setHelp(false)} />}
      </>
    );
  }

  return (
    <>
      <button type="button" onClick={onClick} disabled={busy} className={`${BUTTON[variant]} ${className}`}>
        <Download size={16} />
        {label}
      </button>
      {help && <HelpModal ios={ios} onClose={() => setHelp(false)} />}
    </>
  );
}

function HelpModal({ ios, onClose }) {
  const steps = ios
    ? [
        "Open this page in Safari on your iPhone.",
        "Tap the Share button (the square with an arrow).",
        'Tap "Add to Home Screen", then tap "Add".',
      ]
    : [
        "Open your browser menu (the three dots).",
        'Tap "Install app" or "Add to Home screen".',
        'Tap "Install".',
      ];

  return createPortal(
    <Modal title="Install Pathoniq" onClose={onClose}>
      <p className="text-sm text-gray-600">Add Pathoniq to your home screen. Then it opens like an app.</p>
      <ol className="mt-4 space-y-3">
        {steps.map((step, i) => (
          <li key={step} className="flex gap-3 text-sm text-gray-800">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-indigo-600 text-xs font-bold text-white">
              {i + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={onClose}
        className="mt-5 w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
      >
        Got it
      </button>
    </Modal>,
    document.body
  );
}
