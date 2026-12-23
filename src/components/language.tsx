"use client";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import type { Lang } from "@/lib/dates";

const KEY = "tpwmm-language";
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

function read(): Lang {
  const saved = localStorage.getItem(KEY);
  if (saved === "en" || saved === "fr") return saved;
  return navigator.language.startsWith("fr") ? "fr" : "en";
}

export function setLanguage(lang: Lang) {
  localStorage.setItem(KEY, lang);
  listeners.forEach((fn) => fn());
}

/** Uses the invitation's language unless the visitor has picked one. */
export function suggestLanguage(lang: Lang) {
  if (!localStorage.getItem(KEY)) setLanguage(lang);
}

/** French punctuation never starts a line on its own. */
const tidy = (s: string) => s.replace(/ ([?!:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");

export function useLanguage() {
  const lang = useSyncExternalStore<Lang>(subscribe, read, () => "en");
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const L = useCallback((en: string, fr: string) => (lang === "fr" ? tidy(fr) : en), [lang]);
  return { lang, L };
}

export function LanguageSwitch() {
  const { lang } = useLanguage();
  return (
    <div role="group" aria-label="Language / Langue" className="flex text-[0.9375rem]">
      {(["en", "fr"] as const).map((l) => (
        <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => setLanguage(l)}
          className={`min-h-11 px-3 ${lang === l ? "font-semibold underline decoration-pink decoration-2 underline-offset-8" : "text-slate hover:text-navy"}`}>
          {l === "en" ? "English" : "Français"}
        </button>
      ))}
    </div>
  );
}
