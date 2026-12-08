"use client";

import { useEffect, useState } from "react";
import { Check, Download, Smartphone, X } from "lucide-react";

type InstallPrompt = Event & { prompt(): Promise<void> };

const DISMISSED_KEY = "install-hint-dismissed";

function useInstallState() {
  const [installed, setInstalled] = useState(true);
  const [apple, setApple] = useState(false);
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);

  useEffect(() => {
    const mode = matchMedia("(display-mode: standalone)");
    const sync = () => setInstalled(mode.matches || !!(navigator as Navigator & { standalone?: boolean }).standalone);
    const capture = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const finish = () => setInstalled(true);

    setApple(/iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
    sync();
    mode.addEventListener("change", sync);
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", finish);
    return () => {
      mode.removeEventListener("change", sync);
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", finish);
    };
  }, []);

  const install = prompt ? () => { void prompt.prompt(); setPrompt(null); } : null;
  const steps = apple
    ? "U Safariju izaberi Deli, pa Dodaj na početni ekran."
    : "U meniju pregledača izaberi Instaliraj aplikaciju ili Dodaj na početni ekran.";
  return { installed, install, steps };
}

/** Shown only on the client home page, until the app is installed or the hint is closed. */
export function InstallGuide() {
  const { installed, install, steps } = useInstallState();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try { setDismissed(localStorage.getItem(DISMISSED_KEY) === "1"); } catch { setDismissed(false); }
  }, []);

  if (installed || dismissed) return null;

  function close() {
    setDismissed(true);
    try { localStorage.setItem(DISMISSED_KEY, "1"); } catch { /* hidden for this visit only */ }
  }

  return (
    <aside className="relative rounded-[20px] border border-line bg-surface p-4 pr-12 text-sm" aria-label="Instalacija aplikacije">
      <p className="font-semibold text-ink">Instaliraj aplikaciju da trening radi i bez signala.</p>
      <p className="mt-1 text-ink-2">{steps}</p>
      {install && (
        <button type="button" onClick={install} className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-4 font-semibold text-on-ink">
          <Download className="size-4" aria-hidden />Instaliraj
        </button>
      )}
      <button type="button" onClick={close} aria-label="Zatvori" className="absolute right-2 top-2 grid size-11 place-items-center rounded-full text-muted hover:bg-hover hover:text-ink">
        <X className="size-4" aria-hidden />
      </button>
    </aside>
  );
}

/** Single install entry in the profile. */
export function InstallButton() {
  const { installed, install, steps } = useInstallState();
  const [open, setOpen] = useState(false);

  if (installed) {
    return <p className="flex items-center gap-2.5 text-muted"><Check className="size-4 text-success" aria-hidden />Aplikacija je instalirana na ovom telefonu.</p>;
  }
  return (
    <div className="grid gap-1.5">
      <button type="button" onClick={install ?? (() => setOpen((v) => !v))} aria-expanded={install ? undefined : open}
        className="flex min-h-11 items-center gap-2.5 text-left font-semibold hover:text-accent">
        <Smartphone className="size-4 text-muted" aria-hidden />Instaliraj aplikaciju na telefon
      </button>
      {open && <p className="pl-[26px] text-muted">{steps}</p>}
    </div>
  );
}
