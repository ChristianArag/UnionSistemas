"use client";

import { useState, type ReactNode } from "react";

const CONFIGURED_PORTAL_URL = (process.env.NEXT_PUBLIC_PORTAL_URL || "").trim().replace(/\/$/, "");

/** Resuelve la URL del portal inicial en localhost, IP de red local o dominio de producción. */
export function resolvePortalUrl(): string {
  const fallback = "http://localhost:3000";
  if (typeof window === "undefined") {
    return CONFIGURED_PORTAL_URL || fallback;
  }

  try {
    const target = new URL(CONFIGURED_PORTAL_URL || fallback);
    const isConfiguredLocal = target.hostname === "localhost" || target.hostname === "127.0.0.1";
    const isCurrentLocal = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
    if (isConfiguredLocal && !isCurrentLocal) {
      target.protocol = window.location.protocol;
      target.hostname = window.location.hostname;
    }
    return target.toString().replace(/\/$/, "");
  } catch {
    return `${window.location.protocol}//${window.location.hostname}:3000`;
  }
}

interface PortalLinkProps {
  className?: string;
  children?: ReactNode;
  clearSession?: boolean;
  role?: string;
  title?: string;
}

export function PortalLink({
  className,
  children,
  clearSession = false,
  role,
  title = "Regresar al portal inicial para elegir otro perfil",
}: PortalLinkProps) {
  const [leaving, setLeaving] = useState(false);

  async function handleReturnToPortal() {
    if (leaving) return;
    setLeaving(true);

    if (clearSession) {
      try {
        await Promise.race([
          fetch("/api/logout", {
            method: "POST",
            credentials: "same-origin",
            keepalive: true,
          }),
          new Promise((resolve) => setTimeout(resolve, 2000)),
        ]);
      } catch {
        // Aunque falle la petición de cierre, siempre permite volver al portal.
      }
    }

    const portalBase = resolvePortalUrl();
    window.location.replace(`${portalBase}/?volver=1`);
  }

  return (
    <button
      type="button"
      role={role}
      data-portal-return="true"
      onClick={handleReturnToPortal}
      disabled={leaving}
      title={title}
      aria-busy={leaving || undefined}
      className={className}
    >
      {leaving ? (
        <span>Volviendo…</span>
      ) : (
        children ?? (
          <>
            <svg
              viewBox="0 0 24 24"
              className="size-3.5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M19 12H5" />
              <path d="m12 19-7-7 7-7" />
            </svg>
            <span>Portal inicial</span>
          </>
        )
      )}
    </button>
  );
}
