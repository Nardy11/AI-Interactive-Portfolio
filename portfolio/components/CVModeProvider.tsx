"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import InteractiveModes, { type InteractiveMode } from "./InteractiveModes";

// CV Mode lives here, in the root layout, so it survives page changes:
// the camera, the hand model and the panel stay alive until the visitor
// closes CV Mode themselves.
const STORAGE_KEY = "portfolio-cv-mode";

type Ctx = { mode: InteractiveMode; setMode: (mode: InteractiveMode) => void };
const ModeContext = createContext<Ctx>({ mode: "none", setMode: () => {} });
export const useInteractiveMode = () => useContext(ModeContext);

export default function CVModeProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [mode, setModeState] = useState<InteractiveMode>("none");

  // turn CV Mode back on after a full reload in the same tab
  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(STORAGE_KEY) === "on") setModeState("cv");
    } catch {}
  }, []);

  const setMode = useCallback((next: InteractiveMode) => {
    setModeState(next);
    try {
      if (next === "cv") window.sessionStorage.setItem(STORAGE_KEY, "on");
      else window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {}
  }, []);

  // While CV Mode is on, open internal links without reloading the page,
  // so the camera keeps running (works for real and hand-made clicks).
  useEffect(() => {
    if (mode !== "cv") return;
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.hasAttribute("download")) return;
      if (anchor.target && anchor.target !== "_self") return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (/\.[a-z0-9]{2,5}$/i.test(url.pathname)) return; // files such as the CV PDF
      if (url.pathname === window.location.pathname && url.hash) return; // same-page anchors
      event.preventDefault();
      router.push(url.pathname + url.search + url.hash);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [mode, router]);

  return (
    <ModeContext.Provider value={{ mode, setMode }}>
      {children}
      <InteractiveModes mode={mode} onModeChange={setMode} />
    </ModeContext.Provider>
  );
}
