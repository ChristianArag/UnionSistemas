"use client";

import { useState, type MouseEvent } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { etiquetaRol } from "@/types/user";
import { Badge } from "@/components/ui/Toast";
import { Icon } from "@/components/ui/Icons";
import { issueSsoTokenForPoliEmpleo } from "@/lib/api";

const POLIEMPLEO_URL = process.env.NEXT_PUBLIC_POLIEMPLEO_URL || "http://localhost:3001";
const PORTAL_URL = (process.env.NEXT_PUBLIC_PORTAL_URL || "").replace(/\/$/, "");

function resolvePortalBaseUrl(): string {
  const base = PORTAL_URL || "http://localhost:3000";
  try {
    const target = new URL(base);
    if (
      (target.hostname === "localhost" || target.hostname === "127.0.0.1") &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1"
    ) {
      target.hostname = window.location.hostname;
    }
    return target.toString().replace(/\/$/, "");
  } catch {
    return `${window.location.protocol}//${window.location.hostname}:3000`;
  }
}

function resolvePoliEmpleoBaseUrl(): string {
  try {
    const target = new URL(POLIEMPLEO_URL);
    if (
      typeof window !== "undefined" &&
      (target.hostname === "localhost" || target.hostname === "127.0.0.1") &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1"
    ) {
      target.hostname = window.location.hostname;
    }
    return target.toString().replace(/\/$/, "");
  } catch {
    return POLIEMPLEO_URL.replace(/\/$/, "");
  }
}

interface AppHeaderProps {
  onToggleSidebar: () => void;
}

export function AppHeader({ onToggleSidebar }: AppHeaderProps) {
  const { user, logout } = useAuth();
  const [openingPe, setOpeningPe] = useState(false);

  if (!user) return null;

  const displayName = `${user.nombres} ${user.apellidos}`.trim();
  const canSsoToPoliEmpleo = user.rol === "estudiante" || user.rol === "secretaria";

  async function handleOpenPoliEmpleo(e: MouseEvent<HTMLAnchorElement>) {
    if (!canSsoToPoliEmpleo || !user || openingPe) return;
    e.preventDefault();
    const base = resolvePoliEmpleoBaseUrl();
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;

    setOpeningPe(true);
    try {
      const token = await issueSsoTokenForPoliEmpleo(user.email, user.uid);
      const dest = `${base}/api/sso?token=${encodeURIComponent(token)}`;
      if (tab) {
        tab.location.href = dest;
      } else {
        window.location.href = dest;
      }
    } catch {
      if (tab) {
        tab.location.href = base;
      } else {
        window.open(base, "_blank", "noopener,noreferrer");
      }
    } finally {
      setOpeningPe(false);
    }
  }

  return (
    <header className="app-header">
      {/* Brand + Hamburger */}
      <div className="header-brand">
        {user.rol !== "estudiante" && (
          <button
            type="button"
            className="btn-icon sidebar-toggle"
            onClick={onToggleSidebar}
            title="Mostrar / Ocultar Menú"
            id="btn-toggle-sidebar"
          >
            <Icon.Menu size={18} />
          </button>
        )}

        {/* Institutional EPN crest */}
        <span className="brand-icon" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-poli.png"
            alt="Escuela Politécnica Nacional"
            className="brand-logo-img"
          />
        </span>

        <div>
          <h1>ESCUELA POLITÉCNICA NACIONAL</h1>
          <p>Facultad de Ingeniería en Sistemas</p>
        </div>
      </div>

      {/* User info */}
      <div className="header-user">
        <a
          href={resolvePortalBaseUrl()}
          title="Volver al portal para elegir otro perfil"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "6px 12px",
            borderRadius: "8px",
            border: "1px solid rgba(255, 255, 255, 0.25)",
            background: "rgba(255, 255, 255, 0.12)",
            color: "#ffffff",
            fontSize: "12px",
            fontWeight: 600,
            textDecoration: "none",
            marginRight: "8px",
          }}
        >
          ← Portal
        </a>
        <a
          href={POLIEMPLEO_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleOpenPoliEmpleo}
          title={
            canSsoToPoliEmpleo
              ? "Abrir PoliEmpleo con tu sesión actual"
              : "Abrir Bolsa de Empleo PoliEmpleo"
          }
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "6px 12px",
            borderRadius: "8px",
            border: "1px solid rgba(255, 255, 255, 0.25)",
            background: "rgba(255, 255, 255, 0.12)",
            color: "#ffffff",
            fontSize: "12px",
            fontWeight: 600,
            textDecoration: "none",
            marginRight: "8px",
            opacity: openingPe ? 0.75 : 1,
          }}
        >
          {openingPe ? "Abriendo…" : "PoliEmpleo ↗"}
        </a>
        <div className="user-info">
          <span className="user-name" id="user-display-name">
            {displayName}
          </span>
          <Badge
            variant={
              user.rol === "tutor"
                ? "info"
                : user.rol === "estudiante"
                  ? "success"
                  : "warning"
            }
          >
            {etiquetaRol(user.rol)}
          </Badge>
        </div>
        <button
          type="button"
          className="btn-icon btn-logout"
          onClick={logout}
          title="Cerrar Sesión"
          id="logout-btn"
        >
          <Icon.LogOut size={18} />
        </button>
      </div>
    </header>
  );
}
