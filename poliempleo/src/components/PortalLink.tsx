"use client";

import type { ReactNode } from "react";

const CONFIGURED_URL = (process.env.NEXT_PUBLIC_PORTAL_URL || "").replace(/\/$/, "");

/** URL del portal, resuelta en el navegador para funcionar en localhost y en el servidor. */
export function portalUrl(): string {
  let base = CONFIGURED_URL;

  if (!base || typeof window === "undefined") {
    base = `http://localhost:3000`;
  } else {
    try {
      const url = new URL(base);
      // Si el build quedó con localhost pero se sirve desde otra IP, se usa el host real.
      if (
        (url.hostname === "localhost" || url.hostname === "127.0.0.1") &&
        window.location.hostname !== "localhost" &&
        window.location.hostname !== "127.0.0.1"
      ) {
        url.hostname = window.location.hostname;
      }
      base = url.toString().replace(/\/$/, "");
    } catch {
      base = `${window.location.protocol}//${window.location.hostname}:3000`;
    }
  }

  if (typeof window !== "undefined" && base.startsWith("http://localhost:3000")) {
    return `${window.location.protocol}//${window.location.hostname}:3000`;
  }

  return base;
}

export function PortalLink({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <a href={portalUrl()} className={className} title="Volver al portal UnionSistemas">
      {children ?? "← Portal"}
    </a>
  );
}
