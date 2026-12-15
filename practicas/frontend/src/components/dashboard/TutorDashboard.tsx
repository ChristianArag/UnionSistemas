"use client";

/**
 * TutorDashboard — bandeja unificada + vista de evaluación del tutor.
 *
 * - Vista única con dos secciones: Pendientes e Histórico
 * - Tabla con columnas: Cédula, Apellidos, Nombres, Fecha, Carrera, H.Lab, H.Com
 * - ExcelGrid con edición completa (Modo Dios) — Sección 6 es la del tutor
 * - Sticky actions: 💾 Guardar · 🎯 Sección del Tutor · Descargar Excel
 * - Toast de éxito al guardar
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTutorForms } from "@/hooks/useTutorForms";
import { useFormStore } from "@/hooks/useFormStore";
import { useAuth } from "@/contexts/AuthContext";
import { ExcelGrid } from "@/components/excel/ExcelGrid";
import { TutorTipsPanel } from "@/components/tutor/TutorTipsPanel";
import { downloadBlob, exportExcel, fetchPlantillaActiva, fetchPlantilla } from "@/lib/api";
import { exportToPdf } from "@/lib/pdfExport";
import type { ConfigPlantilla } from "@/types/plantilla";
import type { InformePracticas } from "@/types/informe";
import {
  type FormDocument,
  type FormEstado,
  extractNumeroIdentificacion,
  extractStudentNameUpper,
  extractTipoPractica,
  etiquetaEstadoTutor,
} from "@/types/formDocument";
import { getByPath } from "@/lib/utils";
import { Icon } from "@/components/ui/Icons";

interface TutorDashboardProps {
  isActive?: boolean;
}

/* ── Helpers ─────────────────────────────────────────────────────────── */

function formatDate(val: unknown): string {
  if (!val) return "—";
  if (typeof val === "object" && val !== null && "toDate" in val) {
    return (val as { toDate: () => Date }).toDate().toLocaleDateString("es-EC", {
      day: "2-digit", month: "2-digit", year: "numeric",
    });
  }
  if (typeof val === "object" && val !== null && "seconds" in val) {
    return new Date(
      (val as { seconds: number }).seconds * 1000,
    ).toLocaleDateString("es-EC", { day: "2-digit", month: "2-digit", year: "numeric" });
  }
  try {
    return new Date(val as string).toLocaleDateString("es-EC", {
      day: "2-digit", month: "2-digit", year: "numeric",
    });
  } catch {
    return "—";
  }
}

function estadoBadgeClass(estado: FormEstado): string {
  switch (estado) {
    case "en_revision":
      return "bg-blue-100 text-blue-800 ring-blue-600/20";
    case "en_revision_secretaria":
      return "bg-indigo-100 text-indigo-800 ring-indigo-600/20";
    case "aprobado":
    case "aprobado_para_firmar":
    case "finalizado":
      return "bg-emerald-100 text-emerald-800 ring-emerald-600/20";
    case "devuelto_por_tutor":
      return "bg-green-100 text-green-800 ring-green-600/20";
    case "devuelto_por_secretaria":
      return "bg-orange-100 text-orange-900 ring-orange-600/20";
    case "rechazado":
      return "bg-red-100 text-red-800 ring-red-600/20";
    default:
      return "bg-amber-100 text-amber-900 ring-amber-600/20";
  }
}

/** Extrae apellidos del formulario */
function extractApellidos(doc: FormDocument): string {
  if (doc.datos_estudiante?.apellidos?.trim()) return doc.datos_estudiante.apellidos.trim().toUpperCase();
  const full = getByPath(doc.datos, "fase_1_registro_estudiante.datos_practicante.nombres_apellidos");
  if (typeof full === "string" && full.trim()) {
    const parts = full.trim().split(/\s+/);
    if (parts.length >= 4) return parts.slice(2).join(" ").toUpperCase();
    if (parts.length >= 2) return parts.slice(1).join(" ").toUpperCase();
  }
  return "—";
}

/** Extrae nombres del formulario */
function extractNombres(doc: FormDocument): string {
  if (doc.datos_estudiante?.nombres?.trim()) return doc.datos_estudiante.nombres.trim().toUpperCase();
  const full = getByPath(doc.datos, "fase_1_registro_estudiante.datos_practicante.nombres_apellidos");
  if (typeof full === "string" && full.trim()) {
    const parts = full.trim().split(/\s+/);
    if (parts.length >= 4) return parts.slice(0, 2).join(" ").toUpperCase();
    if (parts.length >= 1) return parts[0].toUpperCase();
  }
  return "—";
}

/** Extrae carrera del formulario */
function extractCarrera(doc: FormDocument): string {
  if (doc.datos_estudiante?.carrera?.trim()) return doc.datos_estudiante.carrera.trim();
  const carrera = getByPath(doc.datos, "metadatos_formulario.carrera");
  if (typeof carrera === "string" && carrera.trim()) return carrera.trim();
  return "—";
}

/** Obtiene horas del formulario */
function getFormHours(doc: FormDocument): number {
  if (typeof doc.horas === "number" && doc.horas > 0) return doc.horas;
  const h1 = Number(getByPath(doc.datos, "fase_2_entidad_receptora.actividades_realizadas.numero_total_horas_practicas"));
  if (!isNaN(h1) && h1 > 0) return h1;
  return 0;
}

/** Determina si es COMUNITARIO o LABORAL */
function getTipoPracticaRaw(doc: FormDocument): "LABORAL" | "COMUNITARIO" {
  const raw = extractTipoPractica(doc).toUpperCase();
  if (raw.includes("COMUNITAR") || raw.includes("SERVICIO")) return "COMUNITARIO";
  return "LABORAL";
}

/* ── Estados de UI ──────────────────────────────────────────────────── */

function AccessDenied() {
  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <div className="max-w-md rounded-2xl border border-red-200 bg-red-50 px-8 py-10 text-center shadow-sm">
        <h2 className="text-lg font-semibold text-red-900">Acceso denegado</h2>
        <p className="mt-2 text-sm text-red-700">
          Esta pantalla es exclusiva para el rol <strong>Tutor Académico</strong>.
        </p>
      </div>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-20 text-slate-500">
      <span
        className="inline-block h-8 w-8 animate-spin rounded-full border-[3px] border-slate-200 border-t-[#0F2C59]"
        aria-hidden
      />
      <p className="text-sm font-medium">Cargando informes…</p>
    </div>
  );
}

function ErrorState({ message }: { message: string }) {
  return (
    <div className="mx-auto mt-8 max-w-lg rounded-xl border border-red-200 bg-red-50 px-6 py-5 text-center">
      <p className="text-sm font-semibold text-red-800">{message}</p>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-20 text-center">
      <p className="max-w-sm text-sm font-medium text-slate-600">
        Actualmente no tienes estudiantes asociados para revisión de prácticas.
      </p>
    </div>
  );
}

/* ── Toast flotante de guardado ──────────────────────────────────────── */

type ToastKind = "success" | "error";

interface SaveToast {
  id: number;
  message: string;
  kind: ToastKind;
}

function SaveToastContainer({ toasts, onDismiss }: { toasts: SaveToast[]; onDismiss: (id: number) => void }) {
  if (toasts.length === 0) return null;
  return (
    <div className="pointer-events-none fixed bottom-6 right-6 z-[9999] flex flex-col-reverse gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          onClick={() => onDismiss(t.id)}
          className={`pointer-events-auto flex items-center gap-2.5 rounded-xl px-5 py-3 text-sm font-semibold shadow-lg backdrop-blur-sm transition-all duration-300 animate-[slideUp_0.3s_ease-out] cursor-pointer ${
            t.kind === "success"
              ? "border border-emerald-200 bg-emerald-50/95 text-emerald-800"
              : "border border-red-200 bg-red-50/95 text-red-800"
          }`}
        >
          <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
            t.kind === "success" ? "bg-emerald-500 text-white" : "bg-red-500 text-white"
          }`}>
            {t.kind === "success" ? <Icon.Check size={12} strokeWidth={2.5} /> : <Icon.X size={12} strokeWidth={2.5} />}
          </span>
          {t.message}
        </div>
      ))}
    </div>
  );
}

/* ── Tabla de formularios ────────────────────────────────────────────── */

function formatTipoTramiteLabel(doc: FormDocument): string {
  const raw = extractTipoPractica(doc);
  const upper = raw.toUpperCase();
  if (upper.includes("COMUNITAR") || upper.includes("SERVICIO")) {
    return "Servicio Comunitario";
  }
  if (upper.includes("LABORAL")) {
    return "Prácticas Laborales";
  }
  return raw !== "—" ? raw : "Práctica Preprofesional";
}

type TutorSortField =
  | "cedula"
  | "apellidos"
  | "nombres"
  | "fecha"
  | "carrera"
  | "tipo"
  | "horasLab"
  | "horasCom"
  | "estado";

function FormsTable({
  forms,
  title,
  icon,
  accentColor,
  emptyMsg,
  onSelect,
  showTipoTramite = false,
  onDownloadPdf,
  downloadingId,
}: {
  forms: FormDocument[];
  title: string;
  icon: React.ReactNode;
  accentColor: string;
  emptyMsg: string;
  onSelect: (form: FormDocument) => void;
  showTipoTramite?: boolean;
  onDownloadPdf?: (form: FormDocument) => void;
  downloadingId?: string | null;
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [sortField, setSortField] = useState<TutorSortField>("fecha");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const handleSort = (field: TutorSortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const renderSortIndicator = (field: TutorSortField) => {
    if (sortField !== field) return <span className="ml-1 opacity-40"><Icon.ChevronDown size={9} /></span>;
    return <span className="ml-1">{sortOrder === "asc" ? <Icon.ChevronUp size={9} /> : <Icon.ChevronDown size={9} />}</span>;
  };

  const processedForms = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const filtered = forms.filter((form) => {
      if (!term) return true;
      const cedula = extractNumeroIdentificacion(form).toLowerCase();
      const apellidos = extractApellidos(form).toLowerCase();
      const nombres = extractNombres(form).toLowerCase();
      const carrera = extractCarrera(form).toLowerCase();
      const tipo = formatTipoTramiteLabel(form).toLowerCase();

      return (
        cedula.includes(term) ||
        apellidos.includes(term) ||
        nombres.includes(term) ||
        carrera.includes(term) ||
        tipo.includes(term)
      );
    });

    return [...filtered].sort((a, b) => {
      let valA: string | number = "";
      let valB: string | number = "";

      switch (sortField) {
        case "cedula":
          valA = extractNumeroIdentificacion(a).toLowerCase();
          valB = extractNumeroIdentificacion(b).toLowerCase();
          break;
        case "apellidos":
          valA = extractApellidos(a).toLowerCase();
          valB = extractApellidos(b).toLowerCase();
          break;
        case "nombres":
          valA = extractNombres(a).toLowerCase();
          valB = extractNombres(b).toLowerCase();
          break;
        case "fecha":
          valA = new Date(a.creado_en as string || 0).getTime();
          valB = new Date(b.creado_en as string || 0).getTime();
          break;
        case "carrera":
          valA = extractCarrera(a).toLowerCase();
          valB = extractCarrera(b).toLowerCase();
          break;
        case "tipo":
          valA = formatTipoTramiteLabel(a).toLowerCase();
          valB = formatTipoTramiteLabel(b).toLowerCase();
          break;
        case "horasLab":
          valA = getTipoPracticaRaw(a) === "LABORAL" ? getFormHours(a) : 0;
          valB = getTipoPracticaRaw(b) === "LABORAL" ? getFormHours(b) : 0;
          break;
        case "horasCom":
          valA = getTipoPracticaRaw(a) === "COMUNITARIO" ? getFormHours(a) : 0;
          valB = getTipoPracticaRaw(b) === "COMUNITARIO" ? getFormHours(b) : 0;
          break;
        case "estado":
          valA = a.estado;
          valB = b.estado;
          break;
      }

      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
  }, [forms, searchTerm, sortField, sortOrder]);

  if (forms.length === 0) {
    return (
      <div className="rounded-lg border border-slate-300 bg-white shadow-sm overflow-hidden">
        <div className={`flex items-center justify-between border-b px-4 py-3 ${accentColor}`}>
          <div className="flex items-center gap-2">
            <span className="text-base">{icon}</span>
            <h3 className="text-sm font-bold">{title}</h3>
            <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-bold text-slate-800">0</span>
          </div>
        </div>
        <div className="px-5 py-8 text-center">
          <p className="text-sm text-slate-400">{emptyMsg}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-slate-300 bg-white shadow-sm overflow-hidden">
      {/* Header bar con titulo y buscador */}
      <div className={`flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b px-4 py-2.5 ${accentColor}`}>
        <div className="flex items-center gap-2">
          <span className="text-base">{icon}</span>
          <h3 className="text-sm font-bold">{title}</h3>
          <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-bold text-slate-800 shadow-xs">
            {processedForms.length}
          </span>
        </div>
        <div className="relative w-full sm:w-64">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por cédula, nombre, carrera..."
            className="w-full rounded-lg border border-slate-300 bg-white py-1 pl-7 pr-2.5 text-xs text-slate-800 shadow-xs focus:border-[#0F2C59] focus:outline-none focus:ring-1 focus:ring-[#0F2C59]"
          />
          <Icon.Search
            size={14}
            className="absolute left-2 top-2 text-slate-400"
          />
        </div>
      </div>

      {/* Table — Exacto estilo Secretaria */}
      <div className="max-h-[360px] overflow-y-auto overflow-x-auto custom-scrollbar">
        <table className="w-full border-collapse text-left text-xs font-sans">
          <thead>
            <tr className="bg-[#0F2C59] text-white sticky top-0 z-10 shadow-sm">
              <th
                onClick={() => handleSort("cedula")}
                className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider hover:bg-[#163B72]"
              >
                <div className="flex items-center">
                  <span>Cédula</span>
                  {renderSortIndicator("cedula")}
                </div>
              </th>
              <th
                onClick={() => handleSort("apellidos")}
                className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider hover:bg-[#163B72]"
              >
                <div className="flex items-center">
                  <span>Apellidos</span>
                  {renderSortIndicator("apellidos")}
                </div>
              </th>
              <th
                onClick={() => handleSort("nombres")}
                className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider hover:bg-[#163B72]"
              >
                <div className="flex items-center">
                  <span>Nombres</span>
                  {renderSortIndicator("nombres")}
                </div>
              </th>
              <th
                onClick={() => handleSort("fecha")}
                className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider hover:bg-[#163B72]"
              >
                <div className="flex items-center">
                  <span>Fecha_Tramite</span>
                  {renderSortIndicator("fecha")}
                </div>
              </th>
              <th
                onClick={() => handleSort("carrera")}
                className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider hover:bg-[#163B72]"
              >
                <div className="flex items-center">
                  <span>Carrera</span>
                  {renderSortIndicator("carrera")}
                </div>
              </th>
              {showTipoTramite ? (
                <th
                  onClick={() => handleSort("tipo")}
                  className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider text-center hover:bg-[#163B72]"
                >
                  <div className="flex items-center justify-center">
                    <span>Tipo_Tramite</span>
                    {renderSortIndicator("tipo")}
                  </div>
                </th>
              ) : (
                <>
                  <th
                    onClick={() => handleSort("horasLab")}
                    className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider text-center hover:bg-[#163B72]"
                  >
                    <div className="flex items-center justify-center">
                      <span>Hrs. Laborales</span>
                      {renderSortIndicator("horasLab")}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort("horasCom")}
                    className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider text-center hover:bg-[#163B72]"
                  >
                    <div className="flex items-center justify-center">
                      <span>Hrs. Comunitarias</span>
                      {renderSortIndicator("horasCom")}
                    </div>
                  </th>
                </>
              )}
              <th
                onClick={() => handleSort("estado")}
                className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider text-center hover:bg-[#163B72]"
              >
                <div className="flex items-center justify-center">
                  <span>Estado</span>
                  {renderSortIndicator("estado")}
                </div>
              </th>
              <th className="border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider text-center">
                Acción
              </th>
            </tr>
          </thead>
          <tbody>
            {processedForms.map((form, i) => {
              const isEven = i % 2 === 0;
              const tipo = getTipoPracticaRaw(form);
              const horas = getFormHours(form);
              const horasLab = tipo === "LABORAL" ? horas : 0;
              const horasCom = tipo === "COMUNITARIO" ? horas : 0;
              const tipoTramiteText = formatTipoTramiteLabel(form);
              const isAprobado =
                form.estado === "aprobado" ||
                form.estado === "aprobado_para_firmar" ||
                form.estado === "finalizado";

              return (
                <tr
                  key={form.id}
                  className={`transition-colors hover:bg-sky-100/70 cursor-pointer ${
                    isEven ? "bg-[#EAF2FC]/70" : "bg-white"
                  }`}
                  onClick={() => {
                    if (isAprobado && onDownloadPdf) {
                      onDownloadPdf(form);
                    } else {
                      onSelect(form);
                    }
                  }}
                >
                  <td className="whitespace-nowrap border border-slate-300 px-3 py-2 font-mono text-slate-800">
                    {extractNumeroIdentificacion(form)}
                  </td>
                  <td className="whitespace-nowrap border border-slate-300 px-3 py-2 font-semibold text-slate-800">
                    {extractApellidos(form)}
                  </td>
                  <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-slate-700">
                    {extractNombres(form)}
                  </td>
                  <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-slate-600">
                    {formatDate(form.creado_en)}
                  </td>
                  <td className="max-w-[200px] truncate border border-slate-300 px-3 py-2 text-slate-600" title={extractCarrera(form)}>
                    {extractCarrera(form)}
                  </td>
                  {showTipoTramite ? (
                    <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-center font-semibold text-slate-800">
                      <span className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                        tipoTramiteText.includes("Comunitario")
                          ? "bg-[#F0FDFA] text-[#115E59] ring-[#0F766E]/25"
                          : "bg-[#EEF2F8] text-[#0F2C59] ring-[#0F2C59]/20"
                      }`}>
                        {tipoTramiteText.includes("Comunitario") ? (
                          <Icon.Handshake size={12} strokeWidth={1.75} />
                        ) : (
                          <Icon.Briefcase size={12} strokeWidth={1.75} />
                        )}
                        <span>{tipoTramiteText}</span>
                      </span>
                    </td>
                  ) : (
                    <>
                      <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-center font-semibold text-slate-800">
                        {horasLab > 0 ? horasLab : "—"}
                      </td>
                      <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-center font-semibold text-slate-800">
                        {horasCom > 0 ? horasCom : "—"}
                      </td>
                    </>
                  )}
                  <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-center">
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${estadoBadgeClass(form.estado)}`}
                    >
                      {etiquetaEstadoTutor(form.estado)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-center">
                    {isAprobado && onDownloadPdf ? (
                      <button
                        type="button"
                        disabled={downloadingId === form.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDownloadPdf(form);
                        }}
                        className="rounded-lg bg-emerald-700 px-3 py-1.5 text-[10px] font-semibold text-white shadow-xs transition hover:bg-emerald-800 disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                        title="Descargar el PDF oficial aprobado por Secretaría"
                      >
                        {downloadingId === form.id ? (
                          <>
                            <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                            Generando PDF…
                          </>
                        ) : (
                          <><Icon.Download size={12} /> Descargar PDF</>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onSelect(form); }}
                        className="rounded-lg bg-[#0F2C59] px-3 py-1.5 text-[10px] font-semibold text-white shadow-xs transition hover:bg-[#1A3E75] focus:outline-none focus:ring-2 focus:ring-[#0F2C59]/40 cursor-pointer"
                      >
                        Ver Informe
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ── Vista de evaluación individual ──────────────────────────────────── */

export function FormEvaluateView({
  form,
  onBack,
}: {
  form: FormDocument;
  onBack: () => void;
}) {
  const { user } = useAuth();
  const [config, setConfig] = useState<ConfigPlantilla | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);
  const [exportBusy, setExportBusy] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [saveToasts, setSaveToasts] = useState<SaveToast[]>([]);

  const { formData, setFormData, saveNow } = useFormStore({
    formId: form.id,
    initialData: form.datos as InformePracticas,
    user: user ?? null,
  });

  const studentName = extractStudentNameUpper(form);

  // Auto-desvanece toasts tras 4 segundos
  useEffect(() => {
    if (saveToasts.length === 0) return;
    const t = setTimeout(() => {
      setSaveToasts((prev) => prev.slice(1));
    }, 4000);
    return () => clearTimeout(t);
  }, [saveToasts]);

  const dismissToast = useCallback((id: number) => {
    setSaveToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Carga la plantilla
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const version = form.version_plantilla;
        const plantilla = version
          ? await fetchPlantilla(version)
          : await fetchPlantillaActiva();
        if (!cancelled) setConfig(plantilla);
      } catch (err) {
        if (!cancelled) {
          setConfigError(
            err instanceof Error ? err.message : "No se pudo cargar la plantilla",
          );
        }
      } finally {
        if (!cancelled) setConfigLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [form.version_plantilla]);

  /** Guardar explícito — fuerza flush del debounce y muestra Toast */
  const handleSave = useCallback(async () => {
    setSaveBusy(true);
    try {
      await saveNow();
      setLastSaved(new Date());
      setSaveToasts((prev) => [
        ...prev,
        { id: Date.now(), message: "Cambios guardados correctamente", kind: "success" },
      ]);
    } catch {
      setSaveToasts((prev) => [
        ...prev,
        { id: Date.now(), message: "Error al guardar — intenta de nuevo", kind: "error" },
      ]);
    } finally {
      setSaveBusy(false);
    }
  }, [saveNow]);

  const handleDownload = useCallback(async () => {
    setExportBusy(true);
    try {
      const blob = await exportExcel({
        version_plantilla:
          form.version_plantilla === "template_f_aa_119_v4"
            ? "F_AA_119_v4"
            : form.version_plantilla || "F_AA_119_v4",
        datos: formData,
      });
      downloadBlob(blob, `informe_${studentName.replace(/\s+/g, "_")}.xlsx`);
    } catch (err) {
      console.error("[TutorDashboard] Error exportando Excel:", err);
    } finally {
      setExportBusy(false);
    }
  }, [form.version_plantilla, formData, studentName]);

  const handleScrollToTutorSection = useCallback(() => {
    if (!config) return;
    const fase = config.fases.find((f) => f.id === "fase_3_tutor_academico");
    if (fase) {
      const rowId = `row-${fase.rango_filas[0]}`;
      const element = document.getElementById(rowId);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });
        element.style.transition = "background-color 0.5s";
        element.style.backgroundColor = "#e8f5ee";
        setTimeout(() => {
          element.style.backgroundColor = "";
        }, 1500);
      }
    }
  }, [config]);

  return (
    <div className="flex h-full min-h-0 w-full flex-1 flex-col gap-3 overflow-hidden">

      {/* ── Sticky action bar ──────────────────────────────────────────── */}
      <div className="sticky top-0 z-20 flex shrink-0 flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur">

        {/* Volver */}
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          <span className="inline-flex items-center gap-1">
            <Icon.ArrowLeft size={12} />
            Volver
          </span>
        </button>

        {/* Info del estudiante */}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold tracking-wide text-slate-900">
            {studentName}
          </p>
          <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
            <span>{extractTipoPractica(form)}</span>
            <span
              className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${estadoBadgeClass(form.estado)}`}
            >
              {etiquetaEstadoTutor(form.estado)}
            </span>
            <span className="font-medium text-emerald-700">Edición completa activa</span>
          </p>
        </div>

        {/* Separador */}
        <div className="hidden h-7 w-px bg-slate-200 sm:block" />

        {/* 🎯 Sección del Tutor */}
        <button
          type="button"
          onClick={handleScrollToTutorSection}
          className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
          title="Salta directamente a la Sección 6: Seguimiento y Evaluación del Tutor"
        >
          <span className="inline-flex items-center gap-1.5">
            <Icon.Target size={13} />
            Sección del Tutor
          </span>
        </button>

        {/* 💾 Guardar con Toast */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={saveBusy}
            onClick={handleSave}
            className="rounded-lg border border-[#0F2C59] bg-[#0F2C59] px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#1A3E75] disabled:opacity-50"
            title="Guardar los cambios en la nube — el estudiante podrá verlos al abrir su formulario"
          >
            {saveBusy ? (
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                Guardando…
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <Icon.Save size={13} />
                Guardar
              </span>
            )}
          </button>
          {lastSaved && saveToasts.length === 0 && (
            <span className="hidden text-[10px] text-slate-400 sm:inline">
              Guardado {lastSaved.toLocaleTimeString("es-EC", { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
        </div>

        {/* Descargar Excel */}
        <button
          type="button"
          disabled={exportBusy}
          onClick={handleDownload}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          Descargar Excel
        </button>
      </div>

      {/* ── Grilla + panel lateral ─────────────────────────────────────── */}
      <div className="flex min-h-0 flex-1 gap-3 overflow-hidden">
        <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="absolute inset-0 flex min-h-0 flex-col">
            {configLoading ? (
              <LoadingState />
            ) : configError || !config ? (
              <ErrorState
                message={configError ?? "Configuración no disponible"}
              />
            ) : (
              <ExcelGrid
                config={config}
                data={formData as unknown as Record<string, unknown>}
                onChange={(next) =>
                  setFormData(next as unknown as InformePracticas)
                }
                activeFaseId="all"
                readOnly={false}
                userRole="tutor"
              />
            )}
          </div>
        </div>

        <div className="hidden shrink-0 overflow-y-auto custom-scrollbar lg:block">
          <TutorTipsPanel />
        </div>
      </div>

      <div className="shrink-0 lg:hidden">
        <TutorTipsPanel />
      </div>

      {/* Toast flotante */}
      <SaveToastContainer toasts={saveToasts} onDismiss={dismissToast} />
    </div>
  );
}

/* ── Dashboard principal (vista de lista unificada) ──────────────────── */

export function TutorDashboard({ isActive = true }: TutorDashboardProps) {
  const { forms, isLoading, isError, error, isAuthorized } = useTutorForms();
  const [selected, setSelected] = useState<FormDocument | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownloadPdf = useCallback(async (form: FormDocument) => {
    if (!form.id) return;
    setDownloadingId(form.id);
    try {
      const version =
        form.version_plantilla === "template_f_aa_119_v4"
          ? "F_AA_119_v4"
          : form.version_plantilla || "F_AA_119_v4";
      const config = await fetchPlantilla(version).catch(() =>
        fetchPlantillaActiva(),
      );
      await exportToPdf(form, config);
    } catch (err) {
      console.error("[TutorDashboard] Error descargando PDF:", err);
      alert("Error al generar y descargar el informe PDF");
    } finally {
      setDownloadingId(null);
    }
  }, []);

  /** Pendientes: formularios que el tutor aún puede/debe gestionar */
  const pendientes = useMemo(
    () =>
      forms.filter(
        (f) =>
          f.estado === "borrador" ||
          f.estado === "en_revision" ||
          f.estado === "devuelto_por_tutor" ||
          f.estado === "devuelto_por_secretaria",
      ),
    [forms],
  );

  /** Histórico: formularios que ya pasaron a secretaría, fueron aprobados o rechazados */
  const historico = useMemo(
    () =>
      forms.filter(
        (f) =>
          f.estado === "en_revision_secretaria" ||
          f.estado === "aprobado" ||
          f.estado === "aprobado_para_firmar" ||
          f.estado === "finalizado" ||
          f.estado === "rechazado",
      ),
    [forms],
  );

  if (!isAuthorized) {
    return (
      <section
        id="approvals-tab"
        className={`tab-panel flex flex-col${isActive ? " active" : ""}`}
      >
        <AccessDenied />
      </section>
    );
  }

  if (selected) {
    return (
      <section
        id="approvals-tab"
        className={`tab-panel tutor-evaluate-panel${isActive ? " active" : ""}`}
      >
        <FormEvaluateView
          form={selected}
          onBack={() => setSelected(null)}
        />
      </section>
    );
  }

  return (
    <section
      id="approvals-tab"
      className={`tab-panel tutor-list-panel flex min-h-0 flex-col${isActive ? " active" : ""}`}
    >
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-900">
          Dashboard del Tutor Académico
        </h2>
      </div>

      {isLoading ? (
        <LoadingState />
      ) : isError ? (
        <ErrorState message={error ?? "Error desconocido"} />
      ) : pendientes.length === 0 && historico.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="flex flex-col gap-6">
          {/* Sección 1: Pendientes */}
          <FormsTable
            forms={pendientes}
            title="Informes Pendientes"
            icon={<Icon.Clipboard size={16} />}
            accentColor="bg-blue-50 text-blue-900 border-blue-200"
            emptyMsg="No hay informes pendientes de revisión."
            onSelect={setSelected}
            showTipoTramite={true}
            onDownloadPdf={handleDownloadPdf}
            downloadingId={downloadingId}
          />

          {/* Sección 2: Histórico */}
          <FormsTable
            forms={historico}
            title="Histórico"
            icon={<Icon.Folder size={16} />}
            accentColor="bg-slate-50 text-slate-800 border-slate-200"
            emptyMsg="No hay informes en el histórico."
            onSelect={setSelected}
            onDownloadPdf={handleDownloadPdf}
            downloadingId={downloadingId}
          />
        </div>
      )}
    </section>
  );
}
