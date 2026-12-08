"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { THEME_COLORS, THEME_STORAGE_KEY, type ThemePreference } from "@/lib/theme";
import { cn } from "@/lib/utils/cn";

function readPreference(): ThemePreference {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

let switchTimer: ReturnType<typeof setTimeout> | undefined;

function applyTheme(preference: ThemePreference, animate = false) {
  const resolved = preference === "system"
    ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark")
    : preference;
  const root = document.documentElement;
  if (animate && root.dataset.theme !== resolved && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    // A short cross-fade while the colours change, removed right after so it never slows other transitions.
    root.classList.add("theme-switching");
    clearTimeout(switchTimer);
    switchTimer = setTimeout(() => root.classList.remove("theme-switching"), 260);
  }
  root.dataset.theme = resolved;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", THEME_COLORS[resolved]));
}

/** Follows the OS setting while the preference is "system". Mounted once in the root layout. */
export function ThemeSync() {
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: light)");
    const sync = (animate: boolean) => { if (readPreference() === "system") applyTheme("system", animate); };
    const onChange = () => sync(true);
    const onStorage = () => sync(false);
    sync(false);
    media.addEventListener("change", onChange);
    window.addEventListener("storage", onStorage);
    return () => {
      media.removeEventListener("change", onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return null;
}

const OPTIONS: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: "system", label: "Sistemska", icon: Monitor },
  { value: "light", label: "Svetla", icon: Sun },
  { value: "dark", label: "Tamna", icon: Moon },
];

export function ThemeSelect() {
  const [preference, setPreference] = useState<ThemePreference>("system");
  useEffect(() => setPreference(readPreference()), []);

  function choose(value: ThemePreference) {
    setPreference(value);
    try {
      if (value === "system") localStorage.removeItem(THEME_STORAGE_KEY);
      else localStorage.setItem(THEME_STORAGE_KEY, value);
    } catch {
      // Without storage the choice still applies until the page is closed.
    }
    applyTheme(value, true);
  }

  return (
    <div role="radiogroup" aria-label="Tema" className="grid grid-cols-3 gap-1 rounded-full border border-line bg-subtle p-1">
      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const on = preference === value;
        return (
          <button key={value} type="button" role="radio" aria-checked={on} onClick={() => choose(value)}
            className={cn("inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-semibold transition-[background-color,color,transform] active:scale-[0.97]",
              on ? "bg-ink text-on-ink" : "text-ink-2 hover:bg-hover hover:text-ink active:bg-hover")}>
            <Icon className="size-4" aria-hidden />{label}
          </button>
        );
      })}
    </div>
  );
}
