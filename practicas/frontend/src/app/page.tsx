"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { LoginScreen } from "@/components/auth/LoginScreen";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { BackNavigationGuard } from "@/components/navigation/BackNavigationGuard";
import type { TabId } from "@/components/dashboard/Sidebar";
import { InicioProcesoTab } from "@/components/tabs/InicioProcesoTab";
import { NuevoInformeTab } from "@/components/tabs/NuevoInformeTab";
import { EnTramiteTab } from "@/components/tabs/EnTramiteTab";
import { HistorialTab } from "@/components/tabs/HistorialTab";
import { BandejaAprobacionesTab } from "@/components/tabs/BandejaAprobacionesTab";
import { ConsultarEstudiantesTab } from "@/components/tabs/ConsultarEstudiantesTab";
import { ConfigurarPlantillaTab } from "@/components/tabs/ConfigurarPlantillaTab";
import { DiasFestivosTab } from "@/components/tabs/DiasFestivosTab";
import { KpiTab } from "@/components/tabs/KpiTab";
import { ActaTab } from "@/components/tabs/ActaTab";

import { useFormularios } from "@/hooks/useFirestoreData";

const STUDENT_TABS: TabId[] = ["init-process", "new-report", "drafts", "submitted"];
const TUTOR_TABS: TabId[] = ["approvals"];
const SECRETARIA_TABS: TabId[] = ["approvals", "consult", "kpi", "acta", "template", "holidays"];

function defaultTabForRole(rol: string): TabId {
  if (rol === "tutor") return "approvals";
  if (rol === "secretaria") return "approvals";
  // El estudiante siempre inicia en Informes en Trámite
  return "drafts";
}


function isTabAllowed(rol: string, tab: TabId): boolean {
  if (rol === "tutor") return TUTOR_TABS.includes(tab);
  if (rol === "secretaria") return SECRETARIA_TABS.includes(tab);
  if (rol === "estudiante") {
    return STUDENT_TABS.includes(tab) && tab !== "submitted";
  }
  return false;
}


export default function HomePage() {
  const { user, activeForm, loading } = useAuth();
  const { forms, loading: formsLoading } = useFormularios();
  const [activeTab, setActiveTab] = useState<TabId | null>(null);
  const [hasSetInitialTab, setHasSetInitialTab] = useState(false);

  // Claves de reseteo por módulo para volver a la ventana principal al hacer clic en su botón
  const [tabResetKeys, setTabResetKeys] = useState<Record<TabId, number>>({
    "init-process": 0,
    "new-report": 0,
    "drafts": 0,
    "submitted": 0,
    "approvals": 0,
    "consult": 0,
    "template": 0,
    "holidays": 0,
    "kpi": 0,
    "acta": 0,
  });

  // initKey permite resetear el estado de InicioProcesoTab al crear un nuevo informe
  const [initKey, setInitKey] = useState(0);
  const [createdFormId, setCreatedFormId] = useState<string | null>(null);
  const [localStats, setLocalStats] = useState<{
    horas: number;
    tipo_practica: string | null;
  } | null>(null);

  useEffect(() => {
    const handleStatsChange = (e: Event) => {
      const customEvent = e as CustomEvent;
      setLocalStats(customEvent.detail);
    };
    window.addEventListener("active-form-data-change", handleStatsChange);
    return () =>
      window.removeEventListener("active-form-data-change", handleStatsChange);
  }, []);

  useEffect(() => {
    setLocalStats(null);
  }, [activeForm?.id]);

  // Al cargar el usuario y sus formularios, determinar la vista inicial inteligente
  useEffect(() => {
    if (!user) {
      setActiveTab(null);
      setHasSetInitialTab(false);
      return;
    }

    if (formsLoading || hasSetInitialTab) return;

    if (user.rol === "estudiante") {
      // Siempre inicia en Informes en Trámite;
      // desde allí el estudiante usa "Nuevo Informe" para crear uno nuevo.
      setActiveTab("drafts");
    } else {
      setActiveTab(defaultTabForRole(user.rol));
    }
    setHasSetInitialTab(true);
  }, [user, forms, formsLoading, hasSetInitialTab]);

  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "100vh",
          background: "linear-gradient(135deg, #0F2C59, #1A3E75)",
          color: "white",
          fontFamily: "Inter, sans-serif",
          gap: 12,
          fontSize: "1rem",
        }}
      >
        <span
          style={{
            display: "inline-block",
            width: 20,
            height: 20,
            border: "3px solid rgba(255,255,255,0.3)",
            borderTop: "3px solid white",
            borderRadius: "50%",
            animation: "spin 0.7s linear infinite",
          }}
        />
        Cargando sistema…
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <BackNavigationGuard />
        <LoginScreen />
      </>
    );
  }

  const fallbackTab: TabId =
    user.rol === "estudiante"
      ? "drafts"
      : defaultTabForRole(user.rol);

  const current = activeTab ?? fallbackTab;
  const safeTab: TabId = isTabAllowed(user.rol, current)
    ? current
    : fallbackTab;

  function handleTabChange(tab: TabId, newFormId?: string) {
    if (!isTabAllowed(user!.rol, tab)) return;
    if (newFormId) {
      setCreatedFormId(newFormId);
    }
    // Solo incrementar la key (forzar remount/reset al inicio del módulo) si el usuario
    // ya está en ese tab y hace clic de nuevo en él desde el sidebar.
    // Si viene de otro tab (p. ej. "Continuar editando" desde Bandeja → new-report),
    // NO se remonta el componente y se preserva el estado local del formulario.
    if (tab === activeTab) {
      setTabResetKeys((prev) => ({
        ...prev,
        [tab]: (prev[tab] || 0) + 1,
      }));
    }
    setActiveTab(tab);
  }

  /** Lleva al estudiante a InicioProcesoTab con el formulario limpio */
  function handleNuevoInforme() {
    setInitKey((k) => k + 1); // fuerza remount del componente = estado limpio
    setActiveTab("init-process");
  }

  const displayHours = localStats ? localStats.horas : (activeForm?.horas ?? 0);
  const displayTipo = localStats
    ? localStats.tipo_practica
    : (activeForm?.datos as { fase_1_registro_estudiante?: { informacion_practicas?: { tipo_practica?: string | null } } })
        ?.fase_1_registro_estudiante?.informacion_practicas?.tipo_practica;

  const isStudent = user.rol === "estudiante";
  const isTutor = user.rol === "tutor";
  const isSecretaria = user.rol === "secretaria";

  return (
    <>
      <BackNavigationGuard />
      <DashboardShell
        activeTab={safeTab}
        onTabChange={handleTabChange}
        horasAcumuladas={displayHours}
        tipoPractica={displayTipo}
      >
      {/* Vista estudiante: crear / continuar informe */}
      {isStudent && (
        <>
          <InicioProcesoTab
            key={`init-process-${initKey}-${tabResetKeys["init-process"]}`}
            isActive={safeTab === "init-process"}
            onTabChange={handleTabChange}
          />
          <NuevoInformeTab
            key={`new-report-${tabResetKeys["new-report"]}`}
            isActive={safeTab === "new-report"}
            onTabChange={handleTabChange}
          />
          <EnTramiteTab
            key={`drafts-${tabResetKeys["drafts"]}`}
            isActive={safeTab === "drafts"}
            onTabChange={handleTabChange}
            onNuevoInforme={handleNuevoInforme}
            createdFormId={createdFormId}
            onClearCreatedFormId={() => setCreatedFormId(null)}
          />
          <HistorialTab
            key={`submitted-${tabResetKeys["submitted"]}`}
            isActive={safeTab === "submitted"}
            onTabChange={handleTabChange}
          />
        </>
      )}


      {/* Vista tutor: dashboard de estudiantes asignados */}
      {isTutor && (
        <BandejaAprobacionesTab
          key={`approvals-${tabResetKeys["approvals"]}`}
          isActive={safeTab === "approvals"}
        />
      )}

      {/* Secretaría */}
      {isSecretaria && (
        <>
          <BandejaAprobacionesTab
            key={`approvals-${tabResetKeys["approvals"]}`}
            isActive={safeTab === "approvals"}
          />
          <ConsultarEstudiantesTab
            key={`consult-${tabResetKeys["consult"]}`}
            isActive={safeTab === "consult"}
          />
          <KpiTab
            key={`kpi-${tabResetKeys["kpi"]}`}
            isActive={safeTab === "kpi"}
          />
          <ActaTab
            key={`acta-${tabResetKeys["acta"]}`}
            isActive={safeTab === "acta"}
          />
          <DiasFestivosTab
            key={`holidays-${tabResetKeys["holidays"]}`}
            isActive={safeTab === "holidays"}
          />
          <ConfigurarPlantillaTab
            key={`template-${tabResetKeys["template"]}`}
            isActive={safeTab === "template"}
          />
        </>
      )}
      </DashboardShell>
    </>
  );
}

