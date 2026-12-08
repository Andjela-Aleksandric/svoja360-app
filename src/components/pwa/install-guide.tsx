"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";

type InstallPrompt = Event & { prompt(): Promise<void> };

export function InstallGuide() {
  const [inBrowser, setInBrowser] = useState(false);
  const [apple, setApple] = useState(false);
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [expanded, setExpanded] = useState(true);

  useEffect(() => {
    const mode = window.matchMedia("(display-mode: standalone)");
    const installed = () => mode.matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    const sync = () => setInBrowser(!installed());
    const capture = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const finish = () => setInBrowser(false);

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

  if (!inBrowser) return null;

  return (
    <aside className="mb-4 rounded-2xl border border-line-strong bg-surface p-4 text-sm" aria-label="Instalacija aplikacije">
      <p className="font-semibold text-ink">Za trening bez signala koristi instaliranu aplikaciju. Pregledač može da obriše plan i lokalne unose.</p>
      {expanded && (
        <p id="installation-steps" className="mt-1 text-ink-2">
          {apple
            ? "Otvori aplikaciju u Safariju, izaberi Deli, pa Dodaj na početni ekran."
            : "U Chrome meniju izaberi Instaliraj aplikaciju ili Dodaj na početni ekran."}
        </p>
      )}
      <div className="mt-1 flex flex-wrap gap-2">
        {prompt && (
          <button type="button" onClick={() => { void prompt.prompt(); setPrompt(null); }}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 font-semibold text-accent">
            <Download className="size-4" aria-hidden /> Instaliraj
          </button>
        )}
        <button type="button" className="min-h-11 rounded-lg px-2 font-semibold text-ink-2"
          aria-expanded={expanded} aria-controls={expanded ? "installation-steps" : undefined}
          onClick={() => setExpanded(!expanded)}>
          {expanded ? "Sakrij korake" : "Prikaži korake"}
        </button>
      </div>
    </aside>
  );
}
