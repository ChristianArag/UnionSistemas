"use client";

import { useState, type MouseEvent, type ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { etiquetaRol, type RolUsuario } from "@/types/user";
import type { TabId } from "@/types/tab";
import { Badge } from "@/components/ui/Toast";
import { Icon } from "@/components/ui/Icons";
import { issueSsoTokenForPoliEmpleo } from "@/lib/api";
import { returnToPortal } from "@/lib/portal";
import { UserMenu } from "./UserMenu";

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

interface ModuleAction {
  id: TabId;
  label: string;
  icon: ReactNode;
}

/** Módulos que ya existen en el sistema para cada rol (sin añadir apartados nuevos). */
const MODULE_ACTIONS: Record<RolUsuario, ModuleAction[]> = {
  estudiante: [
    { id: "drafts", label: "Informes en Trámite", icon: <Icon.Clipboard size={16} /> },
    { id: "new-report", label: "Nuevo informe", icon: <Icon.Plus size={16} /> },
  ],
  tutor: [
    { id: "approvals", label: "Bandeja de Aprobaciones", icon: <Icon.Inbox size={16} /> },
  ],
  secretaria: [
    { id: "approvals", label: "Bandeja de Aprobaciones", icon: <Icon.Inbox size={16} /> },
    { id: "consult", label: "Bandeja Histórico", icon: <Icon.Users size={16} /> },
    { id: "kpi", label: "Módulo KPI", icon: <Icon.BarChart size={16} /> },
    { id: "acta", label: "Informes", icon: <Icon.FileText size={16} /> },
    { id: "holidays", label: "Días Festivos", icon: <Icon.Calendar size={16} /> },
    { id: "template", label: "Subir Excel", icon: <Icon.Sliders size={16} /> },
  ],
};

function iniciales(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

interface AppHeaderProps {
  onTabChange: (tab: TabId) => void;
  onNewReport: () => void;
}

export function AppHeader({ onTabChange, onNewReport }: AppHeaderProps) {
  const { user, logout } = useAuth();
  const [openingPe, setOpeningPe] = useState(false);
  const [leavingPortal, setLeavingPortal] = useState(false);

  if (!user) return null;

  const displayName = `${user.nombres} ${user.apellidos}`.trim();
  const initials = iniciales(displayName);
  const canSsoToPoliEmpleo = user.rol === "estudiante" || user.rol === "secretaria";

  function handleReturnToPortal() {
    if (leavingPortal) return;
    setLeavingPortal(true);
    returnToPortal();
  }

  async function handleOpenPoliEmpleo(e: MouseEvent<HTMLButtonElement>) {
    if (!user || openingPe) return;
    e.preventDefault();
    const base = resolvePoliEmpleoBaseUrl();
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;

    setOpeningPe(true);
    try {
      if (!canSsoToPoliEmpleo) {
        if (tab) tab.location.href = base;
        else window.open(base, "_blank", "noopener,noreferrer");
        return;
      }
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

  function handleModule(action: ModuleAction, close: () => void) {
    close();
    if (action.id === "new-report") onNewReport();
    else onTabChange(action.id);
  }

  return (
    <header className="app-header">
      {/* Brand */}
      <div className="header-brand">
        {/* Institutional EPN crest */}
        <span className="brand-icon" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/IconoPoliPracticas.png"
            alt="PoliPrácticas"
            className="brand-logo-img"
          />
        </span>

        <h1>
          Poli<span>Prácticas</span>
        </h1>
      </div>

      {/* Acceso rápido al portal + menú de usuario */}
      <div className="header-user">
        <button
          type="button"
          className="header-portal-link"
          data-portal-return="true"
          onClick={handleReturnToPortal}
          disabled={leavingPortal}
          aria-busy={leavingPortal || undefined}
          title="Ir al portal inicial"
          id="btn-header-portal"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/epn_LogoSolo.png" alt="" aria-hidden="true" className="header-portal-icon" />
          <span className="header-portal-cursive">Portal</span>
        </button>
        <UserMenu
          trigger={<span className="user-avatar">{initials}</span>}
        >
          {(close) => (
            <>
              <div className="user-menu-profile">
                <span className="user-avatar user-avatar-lg">{initials}</span>
                <div className="user-menu-identity">
                  <strong title={displayName}>{displayName}</strong>
                  <span title={user.email}>{user.email}</span>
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
              </div>

              <nav className="user-menu-list" role="none">
                {MODULE_ACTIONS[user.rol].map((action) => (
                  <button
                    key={action.id}
                    type="button"
                    role="menuitem"
                    className="user-menu-item"
                    onClick={() => handleModule(action, close)}
                  >
                    {action.icon}
                    <span>{action.label}</span>
                  </button>
                ))}
              </nav>

              <div className="user-menu-footer">
                <button
                  type="button"
                  role="menuitem"
                  onClick={(e) => {
                    close();
                    void handleOpenPoliEmpleo(e);
                  }}
                  className="user-menu-item user-menu-item-featured"
                  title={
                    canSsoToPoliEmpleo
                      ? "Abrir PoliEmpleo con tu sesión actual"
                      : "Abrir Bolsa de Empleo PoliEmpleo"
                  }
                  style={{ opacity: openingPe ? 0.75 : 1 }}
                >
                  <Icon.Briefcase size={16} />
                  <span>{openingPe ? "Abriendo…" : "PoliEmpleo ↗"}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  data-portal-return="true"
                  onClick={() => {
                    close();
                    handleReturnToPortal();
                  }}
                  disabled={leavingPortal}
                  aria-busy={leavingPortal || undefined}
                  className="user-menu-item"
                  title="Regresar al portal inicial"
                  id="btn-return-portal"
                >
                  <Icon.ArrowLeft size={16} />
                  <span>{leavingPortal ? "Volviendo…" : "Portada inicial"}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    close();
                    logout();
                  }}
                  className="user-menu-item user-menu-item-danger"
                  title="Cerrar Sesión"
                  id="logout-btn"
                >
                  <Icon.LogOut size={16} />
                  <span>Cerrar Sesión</span>
                </button>
              </div>
            </>
          )}
        </UserMenu>
      </div>
    </header>
  );
}
