"use client";

import { useAuth } from "@/contexts/AuthContext";
import { useFormularios } from "@/hooks/useFirestoreData";
import { esRevisor } from "@/types/user";
import { Icon } from "@/components/ui/Icons";

export type TabId =
  | "init-process"
  | "new-report"
  | "drafts"
  | "submitted"
  | "approvals"
  | "consult"
  | "template"
  | "holidays"
  | "kpi"
  | "acta";

interface SidebarProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  horasAcumuladas?: number;
  tipoPractica?: string | null;
  collapsed: boolean;
}

interface MenuItem {
  id: TabId;
  label: string;
  icon: React.ReactNode;
}

const studentItems: MenuItem[] = [];

export function Sidebar({
  activeTab,
  onTabChange,
  collapsed,
}: SidebarProps) {
  const { user } = useAuth();
  const { forms } = useFormularios();

  if (!user) return null;

  const isManager = esRevisor(user.rol);
  let items = studentItems;
  if (user.rol === "tutor") {
    items = [
      { id: "approvals", label: "Bandeja de Aprobaciones", icon: <Icon.Inbox /> },
      { id: "consult", label: "Bandeja Histórico", icon: <Icon.Users /> },
    ];
  } else if (user.rol === "secretaria") {
    items = [
      { id: "approvals", label: "Bandeja de Aprobaciones", icon: <Icon.Inbox /> },
      { id: "consult", label: "Bandeja Histórico", icon: <Icon.Users /> },
      { id: "kpi", label: "Módulo KPI", icon: <Icon.BarChart /> },
      { id: "acta", label: "Informes", icon: <Icon.FileText /> },
      { id: "holidays", label: "Días Festivos", icon: <Icon.Calendar /> },
      { id: "template", label: "Subir Excel", icon: <Icon.Sliders /> },
    ];
  }

  // Calcular horas acumuladas de informes aprobados por secretaría
  const approvedForms = forms.filter(
    (f) =>
      f.estado === "aprobado" ||
      f.estado === "aprobado_para_firmar" ||
      f.estado === "finalizado",
  );

  let horasLaborales = 0;
  let horasComunitarias = 0;

  for (const f of approvedForms) {
    const datos = f.datos as any;
    const tipoRaw = String(
      datos?.fase_1_registro_estudiante?.informacion_practicas?.tipo_practica ??
      datos?.fase_1_registro_estudiante?.informacion_practicas?.tipo_practica_preprofesional ??
      (f as any).tipo_practica ??
      ""
    ).toUpperCase();

    const h = typeof f.horas === "number" && f.horas > 0
      ? f.horas
      : Number(datos?.fase_2_entidad_receptora?.actividades_realizadas?.numero_total_horas_practicas ?? 0);

    if (tipoRaw.includes("COMUNITARIO") || tipoRaw.includes("SERVICIO")) {
      horasComunitarias += h;
    } else {
      horasLaborales += h;
    }
  }

  const percentLaboral = Math.min((horasLaborales / 240) * 100, 100);
  const percentComunitario = Math.min((horasComunitarias / 96) * 100, 100);

  return (
    <aside className={`dashboard-sidebar${collapsed ? " collapsed" : ""}`}>
      <div>
        {/* Student menu — hidden (navigation is now handled via in-app buttons) */}

        {/* Manager menu */}
        {isManager && (
          <div className="menu-section" id="manager-menu">
            <div className="menu-title">Administración</div>
            <ul className="menu-list">
              {items.map((item) => (
                <li
                  key={item.id}
                  className={`menu-item${activeTab === item.id ? " active" : ""}`}
                  onClick={() => onTabChange(item.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && onTabChange(item.id)}
                >
                  <span className="menu-icon">{item.icon}</span>
                  {item.label}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Hours progress widgets — only for students */}
      {!isManager && (
        <div className="sidebar-stats" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {/* Card 1: Prácticas Laborales */}
          <div className="stat-card">
            <div className="stat-title" style={{ fontSize: "0.7rem", fontWeight: 600, color: "var(--text-muted)", marginBottom: "4px" }}>
              <span className="inline-flex items-center gap-1">
                <Icon.Briefcase size={12} />
                Prácticas Laborales
              </span>
            </div>
            <div className="stat-value-container" style={{ marginBottom: "6px" }}>
              <span className="stat-value" id="laboral-hours" style={{ fontSize: "1.3rem" }}>
                {horasLaborales}
              </span>
              <span className="stat-max">/ 240 hrs</span>
            </div>
            <div className="progress-bar-container">
              <div
                className="progress-bar"
                id="laboral-progress"
                style={{ width: `${percentLaboral}%` }}
              />
            </div>
          </div>

          {/* Card 2: Servicio Comunitario */}
          <div className="stat-card">
            <div className="stat-title" style={{ fontSize: "0.7rem", fontWeight: 600, color: "var(--text-muted)", marginBottom: "4px" }}>
              <span className="inline-flex items-center gap-1">
                <Icon.Handshake size={12} />
                Servicio Comunitario
              </span>
            </div>
            <div className="stat-value-container" style={{ marginBottom: "6px" }}>
              <span className="stat-value" id="comunitario-hours" style={{ fontSize: "1.3rem", color: "#10B981" }}>
                {horasComunitarias}
              </span>
              <span className="stat-max">/ 96 hrs</span>
            </div>
            <div className="progress-bar-container">
              <div
                className="progress-bar"
                id="comunitario-progress"
                style={{
                  width: `${percentComunitario}%`,
                  background: "linear-gradient(90deg, #10B981 0%, #34D399 100%)",
                }}
              />
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
