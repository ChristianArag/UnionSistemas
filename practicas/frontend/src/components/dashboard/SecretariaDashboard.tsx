"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSecretariaForms } from "@/hooks/useSecretariaForms";
import { useSecretariaReview } from "@/hooks/useSecretariaReview";
import { useAuth } from "@/contexts/AuthContext";
import { FormPreviewView } from "@/components/excel/FormPreviewView";
import { TutorReturnModal } from "@/components/tutor/TutorReturnModal";
import type { FormDocument, FormEstado, HistorialComentario } from "@/types/formDocument";
import type { InformePracticas } from "@/types/informe";
import { getByPath } from "@/lib/utils";
import { saveFormulario } from "@/lib/api";
import {
  extractNumeroIdentificacion,
  extractStudentNameUpper,
  extractTipoPractica,
} from "@/types/formDocument";
import { Icon } from "@/components/ui/Icons";
import { ColumnLabel } from "@/components/ui/Tooltip";

interface SecretariaDashboardProps {
  isActive?: boolean;
}

type SortField =
  | "numero"
  | "tipo"
  | "cedula"
  | "apellidos"
  | "nombres"
  | "fecha"
  | "carrera"
  | "tutor"
  | "horas";

function formatDate(val: unknown): string {
  if (!val) return "—";
  if (typeof val === "object" && val !== null && "toDate" in val) {
    return (val as { toDate: () => Date }).toDate().toLocaleDateString("es-EC", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }
  if (typeof val === "object" && val !== null && "seconds" in val) {
    return new Date(
      (val as { seconds: number }).seconds * 1000,
    ).toLocaleDateString("es-EC", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }
  try {
    return new Date(val as string).toLocaleDateString("es-EC", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

function parseTimestamp(val: unknown): number {
  if (!val) return 0;
  if (typeof val === "object" && val !== null && "toDate" in val) {
    return (val as { toDate: () => Date }).toDate().getTime();
  }
  if (typeof val === "object" && val !== null && "seconds" in val) {
    return (val as { seconds: number }).seconds * 1000;
  }
  const t = new Date(val as string).getTime();
  return Number.isNaN(t) ? 0 : t;
}

function extractStudentNameParts(form: FormDocument): { apellidos: string; nombres: string } {
  const apellidosResumen = form.datos_estudiante?.apellidos?.trim();
  const nombresResumen = form.datos_estudiante?.nombres?.trim();
  if (apellidosResumen || nombresResumen) {
    return {
      apellidos: (apellidosResumen || "—").toLowerCase(),
      nombres: (nombresResumen || "—").toLowerCase(),
    };
  }

  const datosNombre = getByPath(
    form.datos,
    "fase_1_registro_estudiante.datos_practicante.nombres_apellidos"
  );
  const fullName = typeof datosNombre === "string" && datosNombre.trim()
    ? datosNombre.trim().toLowerCase()
    : (form.estudiante_identificacion || "estudiante").toLowerCase();

  const parts = fullName.split(" ").filter(Boolean);
  if (parts.length >= 4) {
    return {
      apellidos: `${parts[0]} ${parts[1]}`,
      nombres: parts.slice(2).join(" "),
    };
  } else if (parts.length === 3) {
    return {
      apellidos: `${parts[0]} ${parts[1]}`,
      nombres: parts[2],
    };
  } else if (parts.length === 2) {
    return {
      apellidos: parts[0],
      nombres: parts[1],
    };
  }
  return { apellidos: fullName, nombres: "—" };
}

function extractCarrera(form: FormDocument): string {
  if (form.datos_estudiante?.carrera?.trim()) {
    return form.datos_estudiante.carrera.trim().toLowerCase();
  }
  const c =
    getByPath(form.datos, "fase_1_registro_estudiante.datos_practicante.carrera") ||
    getByPath(form.datos, "fase_1_registro_estudiante.informacion_practicas.carrera");
  if (typeof c === "string" && c.trim()) return c.trim().toLowerCase();
  return "—";
}

function extractTutorName(form: FormDocument): string {
  if (form.tutor_academico_epn?.trim()) {
    return form.tutor_academico_epn.trim().toLowerCase();
  }
  const t = getByPath(
    form.datos,
    "fase_1_registro_estudiante.datos_practicante.tutor_academico"
  );
  if (typeof t === "string" && t.trim()) return t.trim().toLowerCase();
  return "—";
}

function extractHorasTotal(form: FormDocument): number {
  if (typeof form.horas === "number") return form.horas;
  const h = getByPath(
    form.datos,
    "fase_1_registro_estudiante.informacion_practicas.numero_horas"
  );
  const n = Number(h);
  return !Number.isNaN(n) && n > 0 ? n : 0;
}

function formatTipoTramiteModal(doc: FormDocument): string {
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

export function SecretariaDashboard({ isActive = true }: SecretariaDashboardProps) {
  const { user } = useAuth();
  const { forms, isLoading, isError, error, isAuthorized } = useSecretariaForms();
  const [selected, setSelected] = useState<FormDocument | null>(null);

  // States for row-level actions
  const [rowTargetForm, setRowTargetForm] = useState<FormDocument | null>(null);
  const [rowReturnOpen, setRowReturnOpen] = useState(false);
  const [rowApproveConfirm, setRowApproveConfirm] = useState<FormDocument | null>(null);
  const [rowActionBusy, setRowActionBusy] = useState(false);

  // Detail view review hook
  const {
    busy: reviewBusy,
    error: reviewError,
    devolverAlEstudiante,
    aprobarInforme,
  } = useSecretariaReview(selected?.id ?? null);

  const [returnOpen, setReturnOpen] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Auto-desvanece la notificación de éxito/acción tras 4 segundos como máximo
  useEffect(() => {
    if (!actionMsg) return;
    const timer = setTimeout(() => {
      setActionMsg(null);
    }, 4000);
    return () => clearTimeout(timer);
  }, [actionMsg]);

  // Grid search & sorting states
  const [searchTerm, setSearchTerm] = useState("");
  const [sortField, setSortField] = useState<SortField>("fecha");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const processedForms = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const filtered = forms.filter((form, index) => {
      if (!term) return true;
      const { apellidos, nombres } = extractStudentNameParts(form);
      const cedula = extractNumeroIdentificacion(form).toLowerCase();
      const tipo = extractTipoPractica(form).toLowerCase();
      const carrera = extractCarrera(form);
      const tutor = extractTutorName(form);
      const indexStr = String(index + 1);

      return (
        apellidos.includes(term) ||
        nombres.includes(term) ||
        cedula.includes(term) ||
        tipo.includes(term) ||
        carrera.includes(term) ||
        tutor.includes(term) ||
        indexStr.includes(term)
      );
    });

    return [...filtered].sort((a, b) => {
      const idxA = forms.indexOf(a) + 1;
      const idxB = forms.indexOf(b) + 1;
      const nameA = extractStudentNameParts(a);
      const nameB = extractStudentNameParts(b);

      let valA: string | number = "";
      let valB: string | number = "";

      switch (sortField) {
        case "numero":
          valA = idxA;
          valB = idxB;
          break;
        case "tipo":
          valA = extractTipoPractica(a).toLowerCase();
          valB = extractTipoPractica(b).toLowerCase();
          break;
        case "cedula":
          valA = extractNumeroIdentificacion(a).toLowerCase();
          valB = extractNumeroIdentificacion(b).toLowerCase();
          break;
        case "apellidos":
          valA = nameA.apellidos;
          valB = nameB.apellidos;
          break;
        case "nombres":
          valA = nameA.nombres;
          valB = nameB.nombres;
          break;
        case "fecha":
          valA = parseTimestamp(a.actualizado_en || a.creado_en);
          valB = parseTimestamp(b.actualizado_en || b.creado_en);
          break;
        case "carrera":
          valA = extractCarrera(a);
          valB = extractCarrera(b);
          break;
        case "tutor":
          valA = extractTutorName(a);
          valB = extractTutorName(b);
          break;
        case "horas":
          valA = extractHorasTotal(a);
          valB = extractHorasTotal(b);
          break;
      }

      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
  }, [forms, searchTerm, sortField, sortOrder]);

  const handleAprobarSecretaria = useCallback(async () => {
    if (!selected) return;
    setActionMsg(null);
    try {
      await aprobarInforme(undefined, selected.historial_comentarios);
      setActionMsg("Informe aprobado de forma definitiva.");
      setTimeout(() => setSelected(null), 1200);
    } catch (err) {
      console.error(err);
    }
  }, [aprobarInforme, selected]);

  const handleDevolverSecretaria = useCallback(async (comentario: string) => {
    if (!selected) return;
    setActionMsg(null);
    try {
      await devolverAlEstudiante(comentario, undefined, selected.historial_comentarios);
      setReturnOpen(false);
      setActionMsg("Informe devuelto para corrección.");
      setTimeout(() => setSelected(null), 1200);
    } catch (err) {
      console.error(err);
    }
  }, [devolverAlEstudiante, selected]);

  const handleConfirmRowApprove = async () => {
    if (!rowApproveConfirm || !user) return;
    setRowActionBusy(true);
    setActionMsg(null);
    try {
      const entry: HistorialComentario = {
        autor_rol: "secretaria",
        autor_email: user.email,
        autor_nombre: `${user.nombres} ${user.apellidos}`.trim(),
        comentario: "Informe aprobado por Secretaría desde la grilla.",
        accion: "aprobar",
        estado_resultante: "aprobado",
        fecha: new Date().toISOString(),
      };

      const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
      const res = await fetch(`${API_URL}/formularios/${rowApproveConfirm.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          estado: "aprobado" satisfies FormEstado,
          historial_comentarios: [
            ...(rowApproveConfirm.historial_comentarios ?? []),
            entry,
          ],
        }),
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }

      setActionMsg(`Trámite de ${extractStudentNameUpper(rowApproveConfirm)} aprobado.`);
      setRowApproveConfirm(null);
    } catch (err) {
      console.error(err);
      alert("Error al aprobar el trámite");
    } finally {
      setRowActionBusy(false);
    }
  };

  const handleConfirmRowReturn = async (comentario: string) => {
    if (!rowTargetForm || !user) return;
    setRowActionBusy(true);
    setActionMsg(null);
    try {
      const entry: HistorialComentario = {
        autor_rol: "secretaria",
        autor_email: user.email,
        autor_nombre: `${user.nombres} ${user.apellidos}`.trim(),
        comentario: comentario.trim(),
        accion: "devolver",
        estado_resultante: "devuelto_por_secretaria",
        fecha: new Date().toISOString(),
      };

      const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
      const res = await fetch(`${API_URL}/formularios/${rowTargetForm.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          estado: "devuelto_por_secretaria" satisfies FormEstado,
          comentarios_encargado: comentario.trim(),
          historial_comentarios: [
            ...(rowTargetForm.historial_comentarios ?? []),
            entry,
          ],
        }),
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }

      setActionMsg(`Trámite de ${extractStudentNameUpper(rowTargetForm)} devuelto.`);
      setRowReturnOpen(false);
      setRowTargetForm(null);
    } catch (err) {
      console.error(err);
      alert("Error al devolver el trámite");
    } finally {
      setRowActionBusy(false);
    }
  };

  if (!isAuthorized) {
    return (
      <section className={`tab-panel flex flex-col${isActive ? " active" : ""}`}>
        <div className="flex flex-1 items-center justify-center p-8">
          <div className="max-w-md rounded-2xl border border-red-200 bg-red-50 px-8 py-10 text-center shadow-sm">
            <h2 className="text-lg font-semibold text-red-900">Acceso denegado</h2>
            <p className="mt-2 text-sm text-red-700">
              Esta pantalla es exclusiva para el rol <strong>Secretaría</strong>.
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (selected) {
    return (
      <section className={`tab-panel flex flex-col${isActive ? " active" : ""}`}>
        <FormPreviewView
          form={selected}
          onBack={() => setSelected(null)}
          readOnly={false}
          userRole="secretaria"
          onSaveData={async (updatedDatos) => {
            if (selected.id) {
              await saveFormulario({
                id: selected.id,
                datos: updatedDatos as unknown as InformePracticas,
              });
              setActionMsg("✓ Cambios guardados por Secretaría en la nube.");
            }
          }}
          actions={
            <div className="flex gap-2">
              <button
                type="button"
                disabled={reviewBusy}
                onClick={() => setReturnOpen(true)}
                className="rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-orange-700 disabled:opacity-50 cursor-pointer"
              >
                Devolver al Estudiante
              </button>
              <button
                type="button"
                disabled={reviewBusy}
                onClick={handleAprobarSecretaria}
                className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                {reviewBusy ? "Procesando…" : "Aprobar Informe"}
              </button>
            </div>
          }
        />

        {(reviewError || actionMsg) && (
          <div
            className={`mt-3 rounded-lg px-3 py-2 text-xs font-medium ${
              reviewError
                ? "border border-red-200 bg-red-50 text-red-800"
                : "border border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {reviewError ?? actionMsg}
          </div>
        )}

        <TutorReturnModal
          open={returnOpen}
          busy={reviewBusy}
          studentName={selected ? extractStudentNameUpper(selected) : undefined}
          tipoTramite={selected ? formatTipoTramiteModal(selected) : undefined}
          onCancel={() => setReturnOpen(false)}
          onConfirm={handleDevolverSecretaria}
        />
      </section>
    );
  }

  const renderSortIndicator = (field: SortField) => {
    if (sortField !== field) return <span className="ml-1 opacity-40"><Icon.ChevronDown size={9} /></span>;
    return <span className="ml-1">{sortOrder === "asc" ? <Icon.ChevronUp size={9} /> : <Icon.ChevronDown size={9} />}</span>;
  };

  return (
    <section className={`tab-panel flex min-h-0 flex-col overflow-y-auto ${isActive ? "active" : ""}`}>
      <div className="mb-4 flex flex-col gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Bandeja de Aprobaciones
          </h2>
        </div>

        {/* Buscador a la izquierda, debajo del subtítulo y encima de la grilla */}
        <div className="relative max-w-xs">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por cédula, nombre, carrera..."
            className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 shadow-sm focus:border-[#0F2C59] focus:outline-none focus:ring-1 focus:ring-[#0F2C59]"
          />
          <Icon.Search
            size={14}
            className="absolute left-2.5 top-2.5 text-slate-400"
          />
        </div>
      </div>

      {actionMsg && (
        <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          {actionMsg}
        </div>
      )}

      {isLoading ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-20 text-slate-500">
          <span className="inline-block h-8 w-8 animate-spin rounded-full border-[3px] border-slate-200 border-t-[#0F2C59]" />
          <p className="text-sm font-medium">Cargando trámites en la grilla…</p>
        </div>
      ) : isError ? (
        <div className="mx-auto mt-8 max-w-lg rounded-xl border border-red-200 bg-red-50 px-6 py-5 text-center">
          <p className="text-sm font-semibold text-red-800">{error ?? "Error al cargar la bandeja"}</p>
        </div>
      ) : forms.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-20 text-center">
          <p className="max-w-sm text-sm font-medium text-slate-600">
            No hay informes pendientes de revisión en la bandeja de Secretaría.
          </p>
        </div>
      ) : (
        <div className="max-h-[calc(100vh-230px)] min-h-[350px] overflow-y-auto overflow-x-auto rounded-lg border border-slate-300 shadow-sm custom-scrollbar">
          <table className="w-full border-collapse text-left text-xs font-sans">
            <thead>
              <tr className="bg-[#0F2C59] text-white sticky top-0 z-10 shadow-sm">
                <th className="border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider text-center">
                  <ColumnLabel name="Acciones" />
                </th>
                <th
                  onClick={() => handleSort("numero")}
                  className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider text-center hover:bg-[#163B72]"
                >
                  <div className="flex items-center justify-center">
                    <ColumnLabel name="Numero Trámite" fullName="Número de Trámite" />
                    {renderSortIndicator("numero")}
                  </div>
                </th>
                <th
                  onClick={() => handleSort("tipo")}
                  className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider hover:bg-[#163B72]"
                >
                  <div className="flex items-center">
                    <ColumnLabel name="tipo tramite" fullName="Tipo de Trámite" />
                    {renderSortIndicator("tipo")}
                  </div>
                </th>
                <th
                  onClick={() => handleSort("horas")}
                  className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider text-center hover:bg-[#163B72]"
                >
                  <div className="flex items-center justify-center">
                    <ColumnLabel name="Horas" />
                    {renderSortIndicator("horas")}
                  </div>
                </th>
                <th
                  onClick={() => handleSort("cedula")}
                  className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider hover:bg-[#163B72]"
                >
                  <div className="flex items-center">
                    <ColumnLabel name="Cedula" fullName="Cédula" />
                    {renderSortIndicator("cedula")}
                  </div>
                </th>
                <th
                  onClick={() => handleSort("apellidos")}
                  className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider hover:bg-[#163B72]"
                >
                  <div className="flex items-center">
                    <ColumnLabel name="Apellidos" />
                    {renderSortIndicator("apellidos")}
                  </div>
                </th>
                <th
                  onClick={() => handleSort("nombres")}
                  className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider hover:bg-[#163B72]"
                >
                  <div className="flex items-center">
                    <ColumnLabel name="Nombres" />
                    {renderSortIndicator("nombres")}
                  </div>
                </th>
                <th
                  onClick={() => handleSort("fecha")}
                  className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider hover:bg-[#163B72]"
                >
                  <div className="flex items-center">
                    <ColumnLabel name="Fecha_Tramite" fullName="Fecha de Trámite" />
                    {renderSortIndicator("fecha")}
                  </div>
                </th>
                <th
                  onClick={() => handleSort("carrera")}
                  className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider hover:bg-[#163B72]"
                >
                  <div className="flex items-center">
                    <ColumnLabel name="Carrera" />
                    {renderSortIndicator("carrera")}
                  </div>
                </th>
                <th
                  onClick={() => handleSort("tutor")}
                  className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider hover:bg-[#163B72]"
                >
                  <div className="flex items-center">
                    <ColumnLabel name="Tutor" fullName="Tutor Académico" />
                    {renderSortIndicator("tutor")}
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              {processedForms.map((form, i) => {
                const originalIndex = forms.indexOf(form) + 1;
                const { apellidos, nombres } = extractStudentNameParts(form);
                const isEven = i % 2 === 0;

                return (
                  <tr
                    key={form.id}
                    className={`transition-colors hover:bg-sky-100/70 ${
                      isEven ? "bg-[#EAF2FC]/70" : "bg-white"
                    }`}
                  >
                    {/* Acciones */}
                    <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-center text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setRowApproveConfirm(form)}
                        className="text-emerald-700 hover:text-emerald-900 hover:underline cursor-pointer"
                      >
                        aprobar
                      </button>
                      <span className="mx-1 text-slate-400">/</span>
                      <button
                        type="button"
                        onClick={() => {
                          setRowTargetForm(form);
                          setRowReturnOpen(true);
                        }}
                        className="text-amber-700 hover:text-amber-900 hover:underline cursor-pointer"
                      >
                        devolver
                      </button>
                      <span className="mx-1 text-slate-400">/</span>
                      <button
                        type="button"
                        onClick={() => setSelected(form)}
                        className="text-blue-700 hover:text-blue-900 hover:underline cursor-pointer"
                      >
                        ver
                      </button>
                    </td>

                    {/* Numero Trámite */}
                    <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-center font-mono text-slate-800">
                      {originalIndex}
                    </td>

                    {/* tipo tramite */}
                    <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-slate-800">
                      {(() => {
                        const tipoLabel = formatTipoTramiteModal(form);
                        const isCom = tipoLabel === "Servicio Comunitario";
                        return (
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                              isCom
                                ? "bg-[#F0FDFA] text-[#115E59] ring-[#0F766E]/25"
                                : "bg-[#EEF2F8] text-[#0F2C59] ring-[#0F2C59]/20"
                            }`}
                          >
                            {isCom ? (
                              <Icon.Handshake size={12} strokeWidth={1.75} />
                            ) : (
                              <Icon.Briefcase size={12} strokeWidth={1.75} />
                            )}
                            <span>{tipoLabel}</span>
                          </span>
                        );
                      })()}
                    </td>

                    {/* Horas */}
                    <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-center font-mono font-medium text-slate-900">
                      {extractHorasTotal(form)}
                    </td>

                    {/* Cedula */}
                    <td className="whitespace-nowrap border border-slate-300 px-3 py-2 font-mono text-slate-700">
                      {extractNumeroIdentificacion(form)}
                    </td>

                    {/* Apellidos */}
                    <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-slate-800 capitalize">
                      {apellidos}
                    </td>

                    {/* Nombres */}
                    <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-slate-800 capitalize">
                      {nombres}
                    </td>

                    {/* Fecha_Tramite */}
                    <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-slate-600">
                      {formatDate(form.actualizado_en || form.creado_en)}
                    </td>

                    {/* Carrera */}
                    <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-slate-800">
                      {extractCarrera(form)}
                    </td>

                    {/* Tutor */}
                    <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-slate-800">
                      {extractTutorName(form)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Row Return Comment Modal */}
      <TutorReturnModal
        open={rowReturnOpen}
        busy={rowActionBusy}
        studentName={rowTargetForm ? extractStudentNameUpper(rowTargetForm) : undefined}
        tipoTramite={rowTargetForm ? formatTipoTramiteModal(rowTargetForm) : undefined}
        onCancel={() => {
          setRowReturnOpen(false);
          setRowTargetForm(null);
        }}
        onConfirm={handleConfirmRowReturn}
      />

      {/* Row Approve Confirmation Modal */}
      {rowApproveConfirm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-2 flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <Icon.Check size={16} strokeWidth={2.5} />
              </span>
              <h2 className="text-lg font-bold text-slate-900">
                Confirmar Aprobación
              </h2>
            </div>

            {/* Campos: Nombre del estudiante y Tipo de trámite */}
            <div className="mt-3 mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5 text-xs text-slate-700">
              <div className="flex justify-between items-center">
                <span className="font-medium text-slate-500">Estudiante:</span>
                <span className="font-semibold text-slate-900">
                  {extractStudentNameUpper(rowApproveConfirm)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="font-medium text-slate-500">Tipo de Trámite:</span>
                <span className="font-semibold text-slate-900">
                  {formatTipoTramiteModal(rowApproveConfirm)}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-600">
              ¿Está seguro que desea aprobar definitivamente este trámite de prácticas preprofesionales?
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={rowActionBusy}
                onClick={() => setRowApproveConfirm(null)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={rowActionBusy}
                onClick={handleConfirmRowApprove}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                {rowActionBusy ? "Aprobando…" : <><Icon.Check size={12} strokeWidth={2.5} /> Sí, Aprobar</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

