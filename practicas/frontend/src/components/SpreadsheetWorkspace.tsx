"use client";

/**
 * SpreadsheetWorkspace.tsx
 *
 * Wrapper del editor de grilla Excel.
 *
 * Cambios respecto a la versión anterior:
 *  - Ya NO llama a `saveFormulario` del backend para persistir JSON
 *  - El JSON se persiste automáticamente en Firestore (debounce 800ms)
 *    a través de useFormStore, a la colección `forms`
 *  - El backend FastAPI sigue siendo responsable SOLO de generar el .xlsx
 *  - Los datos del perfil del estudiante se inyectan como campos readonly
 */

import { useCallback, useEffect, useState } from "react";
import type { ConfigPlantilla } from "@/types/plantilla";
import { type InformePracticas } from "@/types/informe";
import { fetchPlantillaActiva, fetchPlantilla } from "@/lib/api";
import { exportToPdf } from "@/lib/pdfExport";
import { ExcelGrid } from "@/components/excel/ExcelGrid";
import { useFormStore } from "@/hooks/useFormStore";
import { useAuditLog, AUDIT_ACTIONS } from "@/hooks/useAuditLog";
import { useAuth } from "@/contexts/AuthContext";
import { normalizeTutorEmail } from "@/types/formDocument";

import { isStudentEditableEstado } from "@/types/formDocument";
import { validateStudentSection } from "@/lib/studentReviewValidation";
import { validateActividadesData } from "@/lib/actividadesValidation";
import { Icon } from "@/components/ui/Icons";


interface SpreadsheetWorkspaceProps {
  onTabChange?: (tab: any) => void;
  hideHeader?: boolean;
  onToggleHideHeader?: () => void;
}

export function SpreadsheetWorkspace({
  onTabChange,
  hideHeader = false,
  onToggleHideHeader,
}: SpreadsheetWorkspaceProps) {
  const { user, activeForm, crearNuevoInforme } = useAuth();

  // Estado para controlar si la notificación de secretaría está cerrada
  const [isSecretaryNotificationClosed, setIsSecretaryNotificationClosed] = useState(false);

  // Resetear el estado de notificación cerrada cuando cambie el formulario activo
  useEffect(() => {
    setIsSecretaryNotificationClosed(false);
  }, [activeForm?.id]);


  // Inicialización: usa el borrador activo del contexto si existe
  const formId      = activeForm?.id ?? null;
  const initialData = activeForm?.datos as InformePracticas | undefined;

  const { formData, setFormData, saveNow } = useFormStore({
    formId,
    initialData,
    user: user ?? undefined,
  });

  const { log } = useAuditLog(user);

  const [config,  setConfig]  = useState<ConfigPlantilla | null>(null);
  const [fase,    setFase]    = useState<string | "all">("all");
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState<string | null>(null);
  const [status,  setStatus]  = useState<string | null>(null);
  const [busy,    setBusy]    = useState(false);
  const [showActionsDropdown, setShowActionsDropdown] = useState(false);
  const [invalidCells, setInvalidCells] = useState<Set<string>>(new Set());


  useEffect(() => {
    if (!showActionsDropdown) return;
    const close = () => setShowActionsDropdown(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [showActionsDropdown]);

  // Temporizador para auto-desvanecer notificaciones tras 5 segundos (Actividad 12.4)
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => {
      setStatus(null);
    }, 5000);
    return () => clearTimeout(timer);
  }, [status]);



  // Carga la plantilla asociada a la versión del formulario
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const version = activeForm?.version_plantilla;
        const plantilla = version
          ? await fetchPlantilla(version)
          : await fetchPlantillaActiva();
        if (!cancelled) setConfig(plantilla);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudo cargar la plantilla. ¿Está el backend en marcha?",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [activeForm?.version_plantilla]);

  // Crear nuevo informe
  const handleNewForm = useCallback(async () => {
    if (activeForm?.estado === "borrador") {
      const confirm = window.confirm(
        "¿Desea crear un nuevo informe? Su borrador actual se mantendrá guardado en la pestaña 'En Trámite'."
      );
      if (!confirm) return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const newForm = await crearNuevoInforme();
      if (newForm) {
        setStatus("✓ Nuevo borrador de informe creado.");
      }
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Error al crear nuevo informe");
    } finally {
      setBusy(false);
    }
  }, [activeForm?.estado, crearNuevoInforme]);

  // Guardar ahora (fuerza flush del debounce + registra auditoría)
  const handleSave = useCallback(async () => {
    setBusy(true);
    setStatus(null);
    try {
      saveNow();
      await log(AUDIT_ACTIONS.FORM_SAVED, { formId });
      setStatus("✓ Cambios guardados en la nube");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Error al guardar");
    } finally {
      setBusy(false);
    }
  }, [saveNow, log, formId]);

  // Ejecutar envío con el estado objetivo seleccionado (en_revision o en_revision_secretaria)
  const sendWithTarget = useCallback(
    async (targetState: "en_revision" | "en_revision_secretaria") => {
      if (!formId) return;
      setBusy(true);
      setStatus(null);
      try {
        // 1. Guardar cambios actuales
        saveNow();

        // 2. Validar campos obligatorios del estudiante
        const validation = validateStudentSection(formData as any, config);
        if (!validation.ok) {
          setInvalidCells(new Set(validation.invalidCells));
          setStatus(
            "⚠️ Error: Complete los campos obligatorios resaltados en rojo antes de enviar.",
          );
          setBusy(false);
          return;
        }
        setInvalidCells(new Set());

        // 3. Actualizar estado usando REST API
        const tutorEmail =
          normalizeTutorEmail(user?.tutor_academico) ||
          normalizeTutorEmail(
            (formData as any)?.fase_1_registro_estudiante?.informacion_practicas
              ?.tutor_academico_epn,
          ) ||
          "CARLOS.ANDRADE@EPN.EDU.EC";

        const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
        const res = await fetch(`${API_URL}/formularios/${formId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            estado: targetState,
            tutor_academico_epn: tutorEmail,
          }),
        });
        if (!res.ok) {
          throw new Error(`Error al actualizar estado: ${await res.text()}`);
        }        // 4. Registrar auditoría
        await log(AUDIT_ACTIONS.FORM_STATE_CHANGE, {
          formId,
          estadoAnterior: activeForm?.estado ?? "borrador",
          estadoNuevo: targetState,
        });

        const destName =
          targetState === "en_revision_secretaria"
            ? "Secretaría"
            : "Tutor Académico";
        setStatus(`✓ El informe ha sido enviado con éxito a ${destName}.`);

        // 5. Redirigir a pestaña "En Trámite" después de un breve delay
        if (onTabChange) {
          setTimeout(() => {
            onTabChange("drafts");
          }, 1500);
        }
      } catch (err) {
        setStatus(
          err instanceof Error ? err.message : "Error al enviar el informe",
        );
      } finally {
        setBusy(false);
      }
    },
    [formId, saveNow, formData, config, log, activeForm?.estado, onTabChange],
  );

  // Botón directo de enviar a secretaría
  const handleSend = useCallback(async () => {
    if (!formId) return;
    await sendWithTarget("en_revision_secretaria");
  }, [formId, sendWithTarget]);



  // Exportar PDF (genera PDF pixel-perfect con backend win32com)
  const handleExportPdf = useCallback(async () => {
    if (!config || !activeForm) return;
    setBusy(true);
    setStatus(null);
    try {
      const docToExport = {
        ...activeForm,
        datos: formData,
      };
      await exportToPdf(docToExport as any, config);
      await log(AUDIT_ACTIONS.DOCS_GENERATED, { formId });
      setStatus("✓ PDF generado y descargado");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Error al exportar PDF");
    } finally {
      setBusy(false);
    }
  }, [config, activeForm, formData, log, formId]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-neutral-500">
        Cargando configuración de plantilla…
      </div>
    );
  }

  if (error || !config) {
    return (
      <div className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        {error ?? "Configuración no disponible"}
      </div>
    );
  }

  if (!activeForm) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center border border-dashed border-neutral-300 rounded-xl bg-neutral-50 flex-1 my-4 gap-4">
        <Icon.FileText size={36} className="text-neutral-400" />
        <div className="max-w-md space-y-1">
          <h3 className="text-base font-semibold text-neutral-800">No hay ningún borrador de informe activo</h3>
          <p className="text-xs text-neutral-500">
            Haga clic en el botón a continuación para crear un nuevo borrador de informe de prácticas preprofesionales.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={handleNewForm}
          className="rounded bg-excel-header px-5 py-2.5 text-xs font-semibold text-white hover:bg-excel-header-hover flex items-center gap-2 shadow-sm transition disabled:opacity-50 cursor-pointer"
        >
          <Icon.Plus size={14} /> Crear Nuevo Informe
        </button>
        {status && (
          <div className="text-xs text-emerald-700 font-medium">{status}</div>
        )}
      </div>
    );
  }

  const fasesOrdenadas = [...config.fases].sort((a, b) => a.orden - b.orden);


  const isReadOnlyMode = activeForm
    ? !isStudentEditableEstado(activeForm.estado)
    : false;

  return (
    <div className="flex flex-col gap-3 flex-1 min-h-0 h-full">
      {/* Banners de estado */}
      {activeForm?.estado === "en_revision" && (
        <div className="rounded border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800 flex items-center gap-2 flex-shrink-0">
          <Icon.Info size={16} className="text-blue-700 shrink-0" />
          <div>
            <strong>Informe en revisión del tutor:</strong> No se permiten
            modificaciones hasta que el tutor lo apruebe o lo devuelva.
          </div>
        </div>
      )}

      {activeForm?.estado === "en_revision_secretaria" && (
        <div className="rounded border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-800 flex items-center gap-2 flex-shrink-0">
          <Icon.Info size={16} className="text-indigo-700 shrink-0" />
          <div>
            <strong>En revisión de Secretaría:</strong> El tutor ya aprobó este
            informe. Está pendiente de la revisión institucional.
          </div>
        </div>
      )}

      {activeForm?.estado === "aprobado" && (
        <div className="rounded border border-green-200 bg-green-50 p-3 text-xs text-green-800 flex items-center gap-2 flex-shrink-0">
          <Icon.CheckCircle size={16} className="text-green-700 shrink-0" />
          <div>
            <strong>Informe aprobado:</strong> Este informe de prácticas ha sido aprobado y registrado oficialmente.
          </div>
        </div>
      )}

      {activeForm?.estado === "devuelto_por_tutor" && (
        <div className="rounded border border-green-200 bg-green-50 p-3 text-xs text-green-900 flex flex-col gap-1 flex-shrink-0">
          <div className="flex items-center gap-2">
            <Icon.CheckCircle size={16} className="text-green-700 shrink-0" />
            <strong>Comentario del tutor:</strong>
          </div>
          {activeForm.comentarios_encargado ? (
            <div className="ml-6 text-xs bg-green-100/70 p-2 rounded border border-green-200/70 font-mono text-green-900">
              {activeForm.comentarios_encargado}
            </div>
          ) : (
            <div className="ml-6 text-xs text-green-700">El tutor ha revisado tu informe. Puedes continuar o enviarlo cuando estés listo.</div>
          )}
        </div>
      )}

      {(activeForm?.estado === "rechazado" ||
        activeForm?.estado === "devuelto_por_secretaria") && 
        !isSecretaryNotificationClosed && (
        <div className="rounded border border-orange-200 bg-orange-50 p-3 text-xs text-orange-900 flex flex-col gap-2 flex-shrink-0 relative">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Icon.AlertTriangle size={16} className="text-orange-700 shrink-0" />
              <strong>
                {activeForm.estado === "devuelto_por_secretaria"
                  ? "Informe devuelto por la secretaría"
                  : "Informe no aprobado"}
              </strong>
            </div>
            <button
              onClick={() => setIsSecretaryNotificationClosed(true)}
              className="text-orange-600 hover:text-orange-800 hover:bg-orange-100 rounded p-1 transition-colors flex-shrink-0"
              title="Cerrar notificación"
            >
              <Icon.X size={16} />
            </button>
          </div>
          {activeForm.comentarios_encargado ? (
            <div className="ml-6 flex flex-col gap-1">
              <span className="font-semibold text-orange-800">
                {activeForm.estado === "devuelto_por_secretaria"
                  ? "Comentario de Secretaría:"
                  : "Motivo:"}
              </span>
              <div className="bg-white border border-orange-200 rounded p-2 font-mono text-orange-900 whitespace-pre-wrap leading-relaxed">
                {activeForm.comentarios_encargado}
              </div>
              <span className="text-orange-700 italic">Corrija las observaciones indicadas y vuelva a enviarlo.</span>
            </div>
          ) : (
            <div className="ml-6 text-orange-700">
              Corrija las observaciones y vuelva a enviarlo.
            </div>
          )}
        </div>
      )}

      {/* Filtros de fase y acciones compactas */}
      <div className="flex items-center justify-between bg-[#f3f4f6] p-2 rounded-lg border border-neutral-200 gap-4 flex-shrink-0">
        <div className="flex items-center gap-3">
          {/* Botón retroceder a Mis trámites */}
          {onTabChange && (
            <button
              type="button"
              onClick={() => onTabChange("drafts")}
              title="Volver a Mis trámites"
              className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 hover:border-neutral-400 flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              <Icon.ArrowLeft size={14} /> Mis trámites
            </button>
          )}
          <div className="flex items-center gap-2">
            <label htmlFor="fase-select" className="text-xs font-semibold text-neutral-600">
              Sección:
            </label>
            <select
              id="fase-select"
              value={fase}
              onChange={(e) => setFase(e.target.value)}
              className="rounded border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 outline-none hover:border-neutral-400 focus:border-excel-header cursor-pointer shadow-sm transition"
            >
              <option value="all">📖 Todo el libro</option>
              {fasesOrdenadas.map((f) => (
                <option key={f.id} value={f.id}>
                  🎯 {f.titulo}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              type="button"
              disabled={busy}
              onClick={(e) => {
                e.stopPropagation();
                setShowActionsDropdown(!showActionsDropdown);
              }}
              className="rounded bg-excel-header px-4 py-1.5 text-xs font-medium text-white hover:bg-excel-header-hover flex items-center gap-1.5 shadow-sm transition disabled:opacity-50 cursor-pointer"
            >
              <Icon.Folder size={14} /> Opciones de Archivo <Icon.ChevronDown size={11} />
            </button>
            {showActionsDropdown && (
              <div className="absolute right-0 mt-1 w-48 rounded border border-neutral-200 bg-white py-1 shadow-lg z-50">
                {!isReadOnlyMode && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setShowActionsDropdown(false);
                        handleSave();
                      }}
                      className="w-full text-left px-4 py-2.5 text-xs text-neutral-700 hover:bg-neutral-100 flex items-center gap-2 cursor-pointer"
                    >
                      <Icon.Save size={14} /> Guardar borrador
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowActionsDropdown(false);
                        handleSend();
                      }}
                      className="w-full text-left px-4 py-2.5 text-xs text-neutral-700 hover:bg-neutral-100 flex items-center gap-2 cursor-pointer"
                    >
                      <Icon.Send size={14} /> Enviar a secretaría
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowActionsDropdown(false);
                    handleExportPdf();
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs text-neutral-700 hover:bg-neutral-100 flex items-center gap-2 cursor-pointer"
                >
                  <Icon.Download size={14} /> Descargar PDF
                </button>

              </div>
            )}
          </div>

          {onToggleHideHeader && (
            <button
              type="button"
              onClick={onToggleHideHeader}
              title={
                hideHeader
                  ? "Mostrar encabezado y título de la página"
                  : "Modo Enfoque: Ocultar encabezado para ampliar el visor Excel"
              }
              className="rounded border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 hover:border-neutral-400 flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              {hideHeader ? "👁️ Mostrar Encabezado" : "⛶ Modo Enfoque"}
            </button>
          )}
        </div>

      </div>

      {status && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs flex-shrink-0 flex items-center justify-between shadow-md transition-all ${
            status.includes("⚠️") || status.toLowerCase().includes("error")
              ? "border-red-400 bg-red-100/90 text-red-950 font-bold ring-2 ring-red-500/20"
              : "border-emerald-300 bg-emerald-50 text-emerald-950 font-semibold ring-1 ring-emerald-400/30"
          }`}
        >
          <span className="flex items-center gap-2">{status}</span>
          <button
            type="button"
            onClick={() => setStatus(null)}
            className={`ml-4 font-bold text-xs px-2 py-0.5 rounded cursor-pointer transition ${
              status.includes("⚠️") || status.toLowerCase().includes("error")
                ? "text-red-700 hover:text-red-950 hover:bg-red-200/80"
                : "text-emerald-700 hover:text-emerald-950 hover:bg-emerald-200/60"
            }`}
            title="Cerrar notificación"
          >
            ✕
          </button>
        </div>
      )}


      <ExcelGrid
        config={config}
        data={formData as unknown as Record<string, unknown>}
        onNotifyError={(msg) => setStatus(msg)}
        onChange={(next) => {
          setFormData(next as unknown as InformePracticas);

          // Validaciones en tiempo real para Actividad 12 (Periodo y Horario Semanal)
          const actVal = validateActividadesData(next);
          if (!actVal.isValid && actVal.errorMessage) {
            setStatus(actVal.errorMessage);
          } else if (invalidCells.size > 0) {
            const val = validateStudentSection(next, config);
            setInvalidCells(new Set(val.invalidCells));
            if (val.ok) {
              setStatus(null);
            }
          }
        }}


        activeFaseId={fase}
        readOnly={isReadOnlyMode}
        userRole={user?.rol ?? "estudiante"}
        invalidCells={invalidCells}
      />
    </div>
  );

}
