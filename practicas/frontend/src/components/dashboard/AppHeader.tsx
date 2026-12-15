"use client";

import { useState, type MouseEvent } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { etiquetaRol } from "@/types/user";
import { Badge } from "@/components/ui/Toast";
import { Icon } from "@/components/ui/Icons";
import { issueSsoTokenForPoliEmpleo } from "@/lib/api";
import { returnToPortal } from "@/lib/portal";

const POLIEMPLEO_URL = process.env.NEXT_PUBLIC_POLIEMPLEO_URL || "http://localhost:3001";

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
  const [leavingPortal, setLeavingPortal] = useState(false);

  if (!user) return null;

  const displayName = `${user.nombres} ${user.apellidos}`.trim();
  const canSsoToPoliEmpleo = user.rol === "estudiante" || user.rol === "secretaria";

  function handleReturnToPortal() {
    if (leavingPortal) return;
    setLeavingPortal(true);
    returnToPortal();
  }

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
        <button
          type="button"
          className="header-portal-btn"
          data-portal-return="true"
          onClick={handleReturnToPortal}
          disabled={leavingPortal}
          aria-busy={leavingPortal || undefined}
          title="Regresar al portal inicial para elegir otro perfil"
          id="btn-return-portal"
        >
          <Icon.ArrowLeft size={14} strokeWidth={2.2} />
          <span>{leavingPortal ? "Volviendo…" : "Portal inicial"}</span>
        </button>
        <a
          href={POLIEMPLEO_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleOpenPoliEmpleo}
          className="header-sso-btn"
          title={
            canSsoToPoliEmpleo
              ? "Abrir PoliEmpleo con tu sesión actual"
              : "Abrir Bolsa de Empleo PoliEmpleo"
          }
          style={{ opacity: openingPe ? 0.75 : 1 }}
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
