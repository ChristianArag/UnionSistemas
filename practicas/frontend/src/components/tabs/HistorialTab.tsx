"use client";

import { useFormularios } from "@/hooks/useFirestoreData";
import { useAuditLog, AUDIT_ACTIONS } from "@/hooks/useAuditLog";
import { useAuth } from "@/contexts/AuthContext";
import { downloadBlob, exportExcel } from "@/lib/api";
import type { FormularioHistorico } from "@/types/formulario";
import { etiquetaEstado, colorTextoEstado } from "@/types/formulario";
import { useState } from "react";
import { Icon } from "@/components/ui/Icons";

interface HistorialTabProps {
  isActive: boolean;
  onTabChange?: (tab: any) => void;
}

function formatDate(iso?: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("es-EC", {
      day: "2-digit", month: "short", year: "numeric",
    });
  } catch { return "—"; }
}

function formatTipoPractica(report: FormularioHistorico): string {
  const datos = report.datos as any;
  const raw = String(
    datos?.fase_1_registro_estudiante?.informacion_practicas?.tipo_practica ??
    datos?.fase_1_registro_estudiante?.informacion_practicas?.tipo_practica_preprofesional ??
    (report as any).tipo_practica ??
    ""
  ).trim();

  if (!raw) return "Prácticas Preprofesionales";
  const upper = raw.toUpperCase();
  if (upper.includes("COMUNITARIO") || upper.includes("SERVICIO")) {
    return "Servicio Comunitario";
  }
  if (upper.includes("LABORAL")) {
    return "Prácticas Laborales";
  }
  return raw;
}

export function HistorialTab({ isActive, onTabChange }: HistorialTabProps) {
  const { user, setActiveFormId, eliminarInforme } = useAuth();
  const { forms, loading } = useFormularios();
  const { log } = useAuditLog(user);
  const [busyId, setBusyId] = useState<string | null>(null);

  const historial = forms.filter(
    (r) => r.estado === "aprobado" || r.estado === "rechazado",
  );

  async function handleDownload(r: FormularioHistorico) {
    if (!r.id) return;
    setBusyId(r.id);
    try {
      const blob = await exportExcel({
        version_plantilla: r.version_plantilla === "template_f_aa_119_v4" ? "F_AA_119_v4" : (r.version_plantilla || "F_AA_119_v4"),
        datos: r.datos as any,
      });
      downloadBlob(blob, `informe_${r.id}.xlsx`);
      await log(AUDIT_ACTIONS.DOCS_GENERATED, { formId: r.id });
    } catch (err) {
      console.error("[HistorialTab] Error descargando Excel:", err);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section
      id="submitted-tab"
      className={`tab-panel${isActive ? " active" : ""}`}
    >
      <div className="tab-header">
        <div>
          <h2>Historial de Informes Registrados</h2>
          <p>Visualice el estado de aprobación y descargue sus documentos oficiales.</p>
        </div>
      </div>

      {loading ? (
        <div className="empty-state">
          <div className="empty-icon text-slate-400">
            <Icon.Clock size={28} />
          </div>
          <span>Cargando historial…</span>
        </div>
      ) : historial.length === 0 ? (
        <div className="empty-state" id="submitted-list">
          <div className="empty-icon text-slate-400">
            <Icon.Clipboard size={28} />
          </div>
          <span>No hay informes finalizados aún.</span>
        </div>
      ) : (
        <div className="reports-list-container" id="submitted-list">
          {historial.map((r) => {
            const tipoPracticaText = formatTipoPractica(r);

            return (
              <div key={r.id} className="report-card">
                <div>
                  <div className="report-card-header">
                    <div>
                      <div className="report-company">
                        {r.empresa || "Sin empresa"}
                      </div>
                      <div className="report-date">
                        Creado: {formatDate(r.creado_en)}
                      </div>
                    </div>
                    <span className={`text-xs font-bold uppercase tracking-wider ${colorTextoEstado(r.estado)}`}>
                      {etiquetaEstado(r.estado)}
                    </span>
                  </div>
                  <div className="report-details">
                    <div className="report-detail-item">
                      <span className="report-detail-label">Tipo de práctica</span>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                          tipoPracticaText === "Servicio Comunitario"
                            ? "border-[#0F766E]/25 bg-[#F0FDFA] text-[#115E59]"
                            : "border-[#0F2C59]/20 bg-[#EEF2F8] text-[#0F2C59]"
                        }`}
                      >
                        {tipoPracticaText === "Servicio Comunitario" ? (
                          <Icon.Handshake size={12} strokeWidth={1.75} />
                        ) : (
                          <Icon.Briefcase size={12} strokeWidth={1.75} />
                        )}
                        <span>{tipoPracticaText}</span>
                      </span>
                    </div>
                    <div className="report-detail-item">
                      <span className="report-detail-label">Horas</span>
                      <span className="report-detail-value">
                        {r.horas ?? 0} hrs
                      </span>
                    </div>
                    <div className="report-detail-item">
                      <span className="report-detail-label">Resolución</span>
                      <span className="report-detail-value">
                        {formatDate(r.actualizado_en)}
                      </span>
                    </div>
                  </div>
                  {r.comentarios_encargado && (
                    <div className="report-comments flex items-start gap-1.5">
                      <Icon.MessageSquare size={14} className="shrink-0 mt-0.5 text-slate-500" />
                      <span>{r.comentarios_encargado}</span>
                    </div>
                  )}
                </div>
                <div className="report-card-footer" style={{ display: "flex", gap: "8px" }}>
                  <button
                    className="btn btn-secondary"
                    style={{ flex: 1, fontSize: "0.8rem" }}
                    disabled={busyId === r.id}
                    onClick={() => r.id && handleDownload(r)}
                  >
                    {busyId === r.id ? (
                      "Generando…"
                    ) : (
                      <span className="inline-flex items-center gap-1.5">
                        <Icon.FileSpreadsheet size={14} /> Descargar Excel
                      </span>
                    )}
                  </button>
                  {r.estado === "rechazado" && (
                    <button
                      className="btn btn-primary"
                      style={{ flex: 1, fontSize: "0.8rem" }}
                      onClick={() => {
                        if (r.id) {
                          setActiveFormId(r.id);
                          onTabChange?.("new-report");
                        }
                      }}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Icon.Edit size={13} /> Corregir
                      </span>
                    </button>
                  )}
                  <button
                    className="btn btn-danger"
                    style={{
                      padding: "0 12px",
                      fontSize: "0.8rem",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: "#EF4444",
                      color: "white"
                    }}
                    title="Eliminar informe"
                    onClick={async () => {
                      if (r.id) {
                        const confirm = window.confirm("¿Está seguro de que desea eliminar este informe? Esta acción no se puede deshacer.");
                        if (confirm) {
                          await eliminarInforme(r.id);
                        }
                      }
                    }}
                  >
                    <Icon.Trash size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
