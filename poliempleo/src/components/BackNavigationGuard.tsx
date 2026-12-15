"use client";

import { useEffect } from "react";

const BOUNDARY_KEY = "__unionBackBoundary";
type BoundaryKind = "base" | "mount" | "gesture";

function readBoundary(state: unknown): BoundaryKind | null {
  if (state && typeof state === "object" && BOUNDARY_KEY in state) {
    const val = (state as Record<string, unknown>)[BOUNDARY_KEY];
    if (val === "base" || val === "mount" || val === "gesture") return val;
  }
  return null;
}

function buildState(kind: BoundaryKind): Record<string, unknown> {
  const cur = window.history.state;
  const next = cur && typeof cur === "object" ? { ...(cur as Record<string, unknown>) } : {};
  next[BOUNDARY_KEY] = kind;
  return next;
}

/**
 * Impide salir de PoliEmpleo hacia el portal usando el botón "Atrás" del navegador.
 * - Si la pestaña solo tiene esta entrada (length <= 1 tras location.replace desde el portal),
 *   no añade entradas innecesarias: el botón Atrás ya queda inactivo de forma nativa.
 * - Si existen entradas previas en la pestaña, instala un límite compatible con Next.js App Router
 *   y usa history.forward() en popstate (evitando la History Manipulation Intervention de Chromium
 *   en pulsaciones repetidas del botón Atrás).
 */
export function BackNavigationGuard({ sessionKey }: { sessionKey: string }) {
  useEffect(() => {
    let cancelled = false;
    let gestureArmed = false;

    const armMount = () => {
      if (cancelled) return;
      const current = readBoundary(window.history.state);
      if (current === "gesture") {
        gestureArmed = true;
        return;
      }
      if (window.history.length <= 1) {
        return;
      }
      if (current !== "mount") {
        window.history.replaceState(buildState("base"), "", window.location.href);
        window.history.pushState(buildState("mount"), "", window.location.href);
      }
    };

    const onFirstGesture = (event: Event) => {
      if (gestureArmed || cancelled) return;
      const target = event.target;
      if (target instanceof Element && target.closest('[data-portal-return="true"]')) {
        return;
      }
      if (window.history.length <= 1) {
        return;
      }
      gestureArmed = true;
      window.removeEventListener("pointerdown", onFirstGesture, true);
      window.removeEventListener("keydown", onFirstGesture, true);
      if (readBoundary(window.history.state) === "mount") {
        window.history.pushState(buildState("gesture"), "", window.location.href);
      }
    };

    const onPopState = (event: PopStateEvent) => {
      const boundary = readBoundary(event.state);
      if (boundary === "base") {
        window.history.forward();
      } else if (boundary === "mount" && gestureArmed) {
        window.history.forward();
      }
    };

    // Espera un tick para asegurar que AppRouter haya inicializado __NA en history.state.
    const timer = window.setTimeout(armMount, 0);
    window.addEventListener("popstate", onPopState);
    window.addEventListener("pointerdown", onFirstGesture, true);
    window.addEventListener("keydown", onFirstGesture, true);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("pointerdown", onFirstGesture, true);
      window.removeEventListener("keydown", onFirstGesture, true);
    };
  }, [sessionKey]);

  return null;
}
