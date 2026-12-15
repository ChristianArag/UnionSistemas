"use client";

import { useAuth } from "@/contexts/AuthContext";
import { etiquetaRol } from "@/types/user";
import { Badge } from "@/components/ui/Toast";
import { Icon } from "@/components/ui/Icons";

const POLIEMPLEO_URL = process.env.NEXT_PUBLIC_POLIEMPLEO_URL || "http://localhost:3001";

interface AppHeaderProps {
  onToggleSidebar: () => void;
}

export function AppHeader({ onToggleSidebar }: AppHeaderProps) {
  const { user, logout } = useAuth();
  if (!user) return null;

  const displayName = `${user.nombres} ${user.apellidos}`.trim();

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
          href={POLIEMPLEO_URL}
          target="_blank"
          rel="noopener noreferrer"
          title="Abrir Bolsa de Empleo PoliEmpleo"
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
          PoliEmpleo ↗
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
