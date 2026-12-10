"use client";

import { useEffect, useState } from "react";
import { SpreadsheetWorkspace } from "@/components/SpreadsheetWorkspace";
import { useAuth } from "@/contexts/AuthContext";

interface NuevoInformeTabProps {
  isActive: boolean;
  onTabChange?: (tab: any) => void;
}

export function NuevoInformeTab({ isActive, onTabChange }: NuevoInformeTabProps) {
  const { refreshActiveForm } = useAuth();
  const [hideHeader, setHideHeader] = useState(false);

  // Read initial saved state on mount
  useEffect(() => {
    const saved = localStorage.getItem("excel_hide_header");
    if (saved === "true") {
      setHideHeader(true);
    }
  }, []);

  // Cuando el tab se activa, refrescar el formulario activo desde el backend.
  // Garantiza datos frescos si el componente se remontó (recarga de página,
  // navegación forzada) antes de que useFormStore inicialice con initialData.
  useEffect(() => {
    if (isActive) {
      void refreshActiveForm();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive]);

  // Notify focus mode change asynchronously after hideHeader state updates
  useEffect(() => {
    const timer = setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent("toggle-focus-mode", { detail: { focus: hideHeader } })
      );
    }, 0);
    return () => clearTimeout(timer);
  }, [hideHeader]);

  const handleToggle = () => {
    setHideHeader((prev) => {
      const next = !prev;
      localStorage.setItem("excel_hide_header", String(next));
      return next;
    });
  };

  return (
    <section
      id="new-report-tab"
      className={`tab-panel${isActive ? " active" : ""}`}
    >
      {!hideHeader && (
        <div className="tab-header transition-all duration-200">
          <div>
            <h2>Nuevo Informe de Prácticas</h2>
            <p>
              Complete los datos requeridos. Use los filtros de fase para navegar
              por las secciones del formulario.
            </p>
          </div>
        </div>
      )}

      {/* SpreadsheetWorkspace manages its own save/export toolbar */}
      <SpreadsheetWorkspace
        onTabChange={onTabChange}
        hideHeader={hideHeader}
        onToggleHideHeader={handleToggle}
      />
    </section>
  );
}
