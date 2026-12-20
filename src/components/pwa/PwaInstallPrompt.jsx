import { useEffect, useState } from "react";
import { Download, X, Smartphone } from "lucide-react";

export default function PwaInstallPrompt() {
  const [open, setOpen] = useState(false);
  const [installEvent, setInstallEvent] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;

    if (standalone) {
      setInstalled(true);
      return;
    }

    const onBeforeInstall = (event) => {
      event.preventDefault();
      setInstallEvent(event);
      setOpen(true);
    };

    const onInstalled = () => {
      setInstalled(true);
      setOpen(false);
      setInstallEvent(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    // Show the custom install card on every refresh until installed.
    const timer = window.setTimeout(() => setOpen(true), 900);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!open || installed) return null;

  const install = async () => {
    if (!installEvent) {
      setMessage("Open your browser menu and choose Install app or Add to Home screen.");
      return;
    }

    try {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;

      if (choice.outcome === "accepted") {
        setOpen(false);
      }

      setInstallEvent(null);
    } catch {
      setMessage("Installation is unavailable right now. Please try again.");
    }
  };

  return (
    <div className="pwa-install-overlay" role="dialog" aria-modal="true" aria-labelledby="pwa-install-title">
      <section className="pwa-install-popup">
        <button
          className="pwa-install-close"
          onClick={() => setOpen(false)}
          aria-label="Close installation prompt"
        >
          <X size={19} />
        </button>

        <div className="pwa-install-icon">
          <Smartphone size={29} />
        </div>

        <span className="pwa-install-label">TAGOPTION APP</span>
        <h2 id="pwa-install-title">Install TagOption</h2>
        <p>
          Get quicker access to your trading platform with the TagOption app.
          Add it to your home screen for an app-like experience.
        </p>

        {message && <div className="pwa-install-message">{message}</div>}

        <button className="pwa-install-button" onClick={install}>
          <Download size={18} />
          Install App
        </button>

        <button className="pwa-install-later" onClick={() => setOpen(false)}>
          Maybe later
        </button>
      </section>
    </div>
  );
}
