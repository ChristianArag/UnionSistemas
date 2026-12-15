"use client";

import { useFormularios } from "@/hooks/useFirestoreData";
import type { FormularioHistorico } from "@/types/formulario";
import { etiquetaEstado, colorTextoEstado } from "@/types/formulario";
import { useAuth } from "@/contexts/AuthContext";
import { useAuditLog, AUDIT_ACTIONS } from "@/hooks/useAuditLog";
import type { FormDocument } from "@/types/formDocument";
import { fetchPlantilla, fetchPlantillaActiva, descargarPdfFirmado } from "@/lib/api";
import { exportToPdf } from "@/lib/pdfExport";
import { useState, useEffect, useRef } from "react";
import { Icon } from "@/components/ui/Icons";


interface EnTramiteTabProps {
  isActive: boolean;
  onTabChange?: (tab: any, extraFormId?: string) => void;
  onNuevoInforme?: () => void;
  createdFormId?: string | null;
  onClearCreatedFormId?: () => void;
}

function formatDate(iso?: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("es-EC", {
      day: "2-digit", month: "short", year: "numeric",
    });
  } catch { return "—"; }
}

export function EnTramiteTab({
  isActive,
  onTabChange,
  onNuevoInforme,
  createdFormId,
  onClearCreatedFormId,
}: EnTramiteTabProps) {
  const { user, setActiveFormId, eliminarInforme } = useAuth();
  const { forms, loading } = useFormularios();
  const { log } = useAuditLog(user);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const onClearRef = useRef(onClearCreatedFormId);
  useEffect(() => {
    onClearRef.current = onClearCreatedFormId;
  }, [onClearCreatedFormId]);

  useEffect(() => {
    if (!createdFormId) return;
    setHighlightedId(createdFormId);
    const timer = setTimeout(() => {
      setHighlightedId(null);
      onClearRef.current?.();
    }, 4000); // 4 segundos exactos de resaltado
    return () => clearTimeout(timer);
  }, [createdFormId]);

  const tramite = forms.filter(
    (r) =>
      r.estado === "borrador" ||
      r.estado === "en_revision" ||
      r.estado === "devuelto_por_tutor" ||
      r.estado === "devuelto_por_secretaria" ||
      r.estado === "en_revision_secretaria",
  );

  const historial = forms.filter(
    (r) =>
      r.estado === "aprobado" ||
      r.estado === "aprobado_para_firmar" ||
      r.estado === "finalizado" ||
      r.estado === "rechazado",
  );

  async function handleDownload(r: FormularioHistorico) {
    if (!r.id) return;
    setBusyId(r.id);
    try {
      if (r.estado === "finalizado" || (r.datos as any)?.documento_firmado) {
        await descargarPdfFirmado(r.id, `Informe_Oficial_Firmado_${r.estudiante_identificacion || "EPN"}.pdf`);
        await log(AUDIT_ACTIONS.DOCS_GENERATED, { formId: r.id });
        return;
      }

      const version = r.version_plantilla === "template_f_aa_119_v4" ? "F_AA_119_v4" : (r.version_plantilla || "F_AA_119_v4");
      const config = await fetchPlantilla(version).catch(() => fetchPlantillaActiva());
      const docToExport: Partial<FormDocument> = {
        id: r.id,
        version_plantilla: version,
        estado: r.estado as any,
        tutor_academico_epn: r.tutor_academico_epn ?? null,
        datos_estudiante: r.datos_estudiante ?? {},
        datos: r.datos as any,
      };
      await exportToPdf(docToExport as any, config);
      await log(AUDIT_ACTIONS.DOCS_GENERATED, { formId: r.id });
    } catch (err) {
      console.error("[EnTramiteTab] Error descargando PDF:", err);
      alert("Error al generar y descargar el informe en PDF");
    } finally {
      setBusyId(null);
    }
  }


  // Calcular horas acumuladas de informes aprobados/finalizados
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
    <section
      id="drafts-tab"
      className={`tab-panel${isActive ? " active" : ""}`}
    >
      <div className="tab-header">
        <div>
          <h2>Informes en Trámite</h2>
          <p>Gestione sus informes, continúe su edición o revise su historial.</p>
        </div>
        {/* Botón + Nuevo informe */}
        <button
          type="button"
          onClick={() => onNuevoInforme?.()}
          className="btn btn-primary"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            fontSize: "0.85rem",
            padding: "8px 16px",
            borderRadius: "10px",
            background: "linear-gradient(135deg, #0F2C59, #1A3E75)",
            color: "white",
            border: "none",
            cursor: "pointer",
            fontWeight: 600,
            boxShadow: "0 2px 8px rgba(15,44,89,0.18)",
            whiteSpace: "nowrap",
          }}
        >
          <Icon.Plus size={14} />
          Nuevo informe
        </button>
      </div>


      {loading ? (
        <div className="empty-state">
          <div className="empty-icon text-slate-400">
            <Icon.Clock size={28} />
          </div>
          <span>Cargando informes…</span>
        </div>
      ) : (
        <div
          className="tab-content-scrollable"
          style={{
            overflowY: "auto",
            flex: 1,
            display: "flex",
            flexDirection: "column",
            gap: "28px",
            paddingRight: "4px",
          }}
        >
          {/* TARJETAS DE PROGRESO DE HORAS DE PRÁCTICAS */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 divide-y md:divide-y-0 md:divide-x divide-slate-200/80">
              {/* Card 1: Prácticas Laborales */}
              <div className="flex flex-col justify-between pr-0 md:pr-4">
                <div className="flex items-center gap-3.5 mb-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#0F2C59]/15 bg-[#EEF2F8] text-[#0F2C59]">
                    <Icon.Briefcase size={20} strokeWidth={1.75} />
                  </div>
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-[0.05em] text-slate-600">
                      Prácticas Laborales
                    </div>
                    <div className="flex items-baseline gap-1.5 mt-0.5">
                      <span className="font-mono text-xl font-bold tabular-nums text-[#0F2C59]">
                        {horasLaborales}
                      </span>
                      <span className="font-mono text-xs font-medium text-slate-500">
                        / 240 hrs
                      </span>
                    </div>
                  </div>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#0F2C59] transition-all duration-300"
                    style={{ width: `${percentLaboral}%` }}
                  />
                </div>
              </div>

              {/* Card 2: Servicio Comunitario */}
              <div className="flex flex-col justify-between pt-4 md:pt-0 pl-0 md:pl-6">
                <div className="flex items-center gap-3.5 mb-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#0F766E]/20 bg-[#F0FDFA] text-[#115E59]">
                    <Icon.Handshake size={20} strokeWidth={1.75} />
                  </div>
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-[0.05em] text-slate-600">
                      Servicio Comunitario
                    </div>
                    <div className="flex items-baseline gap-1.5 mt-0.5">
                      <span className="font-mono text-xl font-bold tabular-nums text-[#115E59]">
                        {horasComunitarias}
                      </span>
                      <span className="font-mono text-xs font-medium text-slate-500">
                        / 96 hrs
                      </span>
                    </div>
                  </div>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#0F766E] transition-all duration-300"
                    style={{ width: `${percentComunitario}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* SECCIÓN SUPERIOR: TRÁMITES ACTIVOS */}
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "14px" }}>
              <Icon.Activity size={18} />
              <h3 style={{ fontSize: "1.05rem", fontWeight: 600, color: "var(--primary)", margin: 0 }}>
                Trámites Activos
              </h3>
            </div>
            {tramite.length === 0 ? (
              <div className="empty-state" style={{ padding: "20px", minHeight: "120px" }}>
                <div className="empty-icon" style={{ fontSize: "1.5rem" }}>
                  <Icon.Folder size={24} className="text-slate-400" />
                </div>
                <span style={{ fontSize: "0.85rem" }}>No hay trámites activos.</span>
              </div>
            ) : (
              <div className="reports-list-container">
                {tramite.map((r) => (
                  <ReportCard
                    key={r.id}
                    report={r}
                    onTabChange={onTabChange}
                    onSetActiveFormId={setActiveFormId}
                    onDeleteForm={eliminarInforme}
                    isHighlighted={r.id === highlightedId}
                  />
                ))}
              </div>
            )}
          </div>

          {/* SECCIÓN INFERIOR: HISTORIAL DE TRÁMITES */}
          <div style={{ borderTop: "1px solid var(--border-color)", paddingTop: "24px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "14px" }}>
              <Icon.History size={18} className="text-slate-600" />
              <h3 style={{ fontSize: "1.05rem", fontWeight: 600, color: "var(--primary)", margin: 0 }}>
                Historial de Trámites
              </h3>
            </div>
            {historial.length === 0 ? (
              <div className="empty-state" style={{ padding: "20px", minHeight: "120px" }}>
                <div className="empty-icon" style={{ fontSize: "1.5rem" }}>
                  <Icon.Clipboard size={24} className="text-slate-400" />
                </div>
                <span style={{ fontSize: "0.85rem" }}>El historial de trámites está vacío.</span>
              </div>
            ) : (
              <div className="reports-list-container">
                {historial.map((r) => (
                  <ReportCard
                    key={r.id}
                    report={r}
                    onTabChange={onTabChange}
                    onSetActiveFormId={setActiveFormId}
                    onDeleteForm={eliminarInforme}
                    onDownload={handleDownload}
                    isDownloading={busyId === r.id}
                    isHighlighted={r.id === highlightedId}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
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

function ReportCard({
  report,
  onTabChange,
  onSetActiveFormId,
  onDeleteForm,
  onDownload,
  isDownloading,
  isHighlighted,
}: {
  report: FormularioHistorico;
  onTabChange?: (tab: any) => void;
  onSetActiveFormId: (id: string | null) => void;
  onDeleteForm: (id: string) => Promise<void>;
  onDownload?: (r: FormularioHistorico) => Promise<void>;
  isDownloading?: boolean;
  isHighlighted?: boolean;
}) {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isHighlighted && cardRef.current) {
      cardRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [isHighlighted]);

  const empresa = report.empresa || "Sin empresa";
  const tipoPracticaText = formatTipoPractica(report);

  const isFinalized =
    report.estado === "aprobado" ||
    report.estado === "aprobado_para_firmar" ||
    report.estado === "finalizado" ||
    report.estado === "rechazado";
  const canEdit =
    report.estado === "borrador" ||
    report.estado === "devuelto_por_tutor" ||
    report.estado === "devuelto_por_secretaria";

  return (
    <div
      ref={cardRef}
      className={`report-card transition-all duration-500 ${
        isHighlighted
          ? "ring-4 ring-emerald-500/80 shadow-2xl shadow-emerald-500/20 transform scale-[1.01]"
          : ""
      }`}
      style={
        isHighlighted
          ? {
              borderColor: "#10B981",
              backgroundColor: "#F0FDF4",
              boxShadow: "0 0 25px rgba(16, 185, 129, 0.4)",
            }
          : undefined
      }
    >
      <div>
        <div className="report-card-header">
          <div>
            <div className="report-company flex items-center gap-2">
              {empresa}
            </div>
            <div className="report-date">
              Creado: {formatDate(report.creado_en)}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`text-xs font-bold uppercase tracking-wider ${colorTextoEstado(report.estado)}`}>
              {etiquetaEstado(report.estado)}
            </span>
          </div>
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
            <span className="report-detail-value">{report.horas ?? 0} hrs</span>
          </div>
          <div className="report-detail-item">
            <span className="report-detail-label">Versión plantilla</span>
            <span className="report-detail-value">{report.version_plantilla}</span>
          </div>
          <div className="report-detail-item">
            <span className="report-detail-label">Última actualización</span>
            <span className="report-detail-value">
              {formatDate(report.actualizado_en)}
            </span>
          </div>
        </div>
        {report.comentarios_encargado && (
          <div className="report-comments flex items-start gap-1.5">
            <Icon.MessageSquare size={14} className="shrink-0 mt-0.5 text-slate-500" />
            <span>{report.comentarios_encargado}</span>
          </div>
        )}
      </div>
      <div className="report-card-footer" style={{ display: "flex", gap: "8px" }}>
        {isFinalized ? (
          <>
            <button
              className="btn btn-secondary"
              style={{ flex: 1, fontSize: "0.8rem" }}
              disabled={isDownloading}
              onClick={() => onDownload && onDownload(report)}
            >
              {isDownloading ? (
                "Descargando PDF…"
              ) : report.estado === "finalizado" || (report.datos as any)?.documento_firmado ? (
                <span className="inline-flex items-center gap-1.5">
                  <Icon.FileSignature size={14} /> Descargar PDF Firmado
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <Icon.Download size={14} /> Descargar PDF
                </span>
              )}
            </button>
            {report.estado === "rechazado" && (
              <button
                className="btn btn-primary"
                style={{ flex: 1, fontSize: "0.8rem" }}
                onClick={() => {
                  if (report.id) {
                    onSetActiveFormId(report.id);
                    onTabChange?.("new-report");
                  }
                }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Icon.Edit size={13} /> Corregir
                </span>
              </button>
            )}
          </>
        ) : (
          <button
            className="btn btn-secondary"
            style={{ flex: 1, fontSize: "0.8rem" }}
            onClick={() => {
              if (report.id) {
                onSetActiveFormId(report.id);
                onTabChange?.("new-report");
              }
            }}
          >
            {canEdit ? (
              report.estado === "devuelto_por_secretaria" ? (
                <span className="inline-flex items-center gap-1.5">
                  <Icon.Edit size={13} /> Corregir y reenviar
                </span>
              ) : report.estado === "devuelto_por_tutor" ? (
                <span className="inline-flex items-center gap-1.5">
                  <Icon.Eye size={13} /> Ver informe
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <Icon.Edit size={13} /> Continuar editando
                </span>
              )
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <Icon.Eye size={13} /> Ver en editor
              </span>
            )}
          </button>
        )}
        {canEdit && (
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
              if (report.id) {
                const confirm = window.confirm("¿Está seguro de que desea eliminar este informe? Esta acción no se puede deshacer.");
                if (confirm) {
                  await onDeleteForm(report.id);
                }
              }
            }}
          >
            <Icon.Trash size={14} />
          </button>
        )}
      </div>
    </div>
  );
}
