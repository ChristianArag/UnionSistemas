"use client";

import { useCallback, useEffect, useState } from "react";
import { ExcelGrid } from "@/components/excel/ExcelGrid";
import { fetchPlantilla, fetchPlantillaActiva } from "@/lib/api";
import type { ConfigPlantilla } from "@/types/plantilla";
import type { FormDocument } from "@/types/formDocument";
import { extractStudentNameUpper, extractTipoPractica } from "@/types/formDocument";
import { Icon } from "@/components/ui/Icons";

import type { RolUsuario } from "@/types/user";

interface FormPreviewViewProps {
  form: FormDocument;
  onBack: () => void;
  actions?: React.ReactNode;
  readOnly?: boolean;
  userRole?: RolUsuario;
  onSaveData?: (updatedDatos: Record<string, unknown>) => Promise<void>;
}


export function FormPreviewView({
  form,
  onBack,
  actions,
  readOnly = true,
  userRole = "secretaria",
  onSaveData,
}: FormPreviewViewProps) {
  const [config, setConfig] = useState<ConfigPlantilla | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState<Record<string, unknown>>(
    (form.datos as Record<string, unknown>) || {}
  );
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const studentName = extractStudentNameUpper(form);

  useEffect(() => {
    setFormData((form.datos as Record<string, unknown>) || {});
    setDirty(false);
  }, [form.datos]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const version = form.version_plantilla;
        const plantilla = version
          ? await fetchPlantilla(version)
          : await fetchPlantillaActiva();
        if (!cancelled) setConfig(plantilla);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "No se pudo cargar la plantilla");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [form.version_plantilla]);

  const handleManualSave = useCallback(async () => {
    if (!onSaveData) return;
    setSaving(true);
    try {
      await onSaveData(formData);
      setDirty(false);
    } catch (err) {
      console.error("Error guardando cambios:", err);
    } finally {
      setSaving(false);
    }
  }, [onSaveData, formData]);

  return (
    <div className="flex h-full min-h-0 w-full flex-1 flex-col gap-3 overflow-hidden">
      {/* Action Bar */}
      <div className="sticky top-0 z-20 flex shrink-0 flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur">
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer flex items-center gap-1.5"
        >
          <Icon.ArrowLeft size={13} /> Volver
        </button>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold tracking-wide text-slate-900">
            {studentName}
          </p>
          <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
            <span>{extractTipoPractica(form)}</span>
            <span>Plantilla: {form.version_plantilla}</span>
            {!readOnly && (
              <span className="font-semibold text-indigo-600 inline-flex items-center gap-1">
                <Icon.Edit size={13} /> Modo Edición (Secretaría)
              </span>
            )}
          </p>
        </div>

        {/* Botón de Guardado Manual si no es ReadOnly */}
        {!readOnly && onSaveData && (
          <button
            type="button"
            disabled={saving}
            onClick={handleManualSave}
            className={`rounded-lg px-4 py-2 text-xs font-bold shadow-md transition flex items-center gap-1.5 cursor-pointer ${
              (form as any)?.isHistoricalDraft
                ? "bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-400"
                : dirty
                ? "bg-amber-600 text-white hover:bg-amber-700"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
            title="Guardar e importar informe histórico"
          >
            <Icon.Save size={14} />
            <span>{saving ? "Guardando e Importando…" : (form as any)?.isHistoricalDraft ? "Guardar e Importar Histórico" : dirty ? "Guardar Cambios *" : "Guardado"}</span>
          </button>
        )}

        {actions}
      </div>

      <div className="flex min-h-0 flex-1 gap-3 overflow-hidden">
        <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="absolute inset-0 flex min-h-0 flex-col">
            {loading ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 py-20 text-slate-500">
                <span className="inline-block h-8 w-8 animate-spin rounded-full border-[3px] border-slate-200 border-t-[#0F2C59]" />
                <p className="text-sm font-medium">Cargando visualizador…</p>
              </div>
            ) : error || !config ? (
              <div className="mx-auto mt-8 max-w-lg rounded-xl border border-red-200 bg-red-50 px-6 py-5 text-center">
                <p className="text-sm font-semibold text-red-800">{error ?? "Configuración no disponible"}</p>
              </div>
            ) : (
              <ExcelGrid
                config={config}
                data={formData}
                onChange={(next) => {
                  setFormData(next as Record<string, unknown>);
                  setDirty(true);
                }}
                activeFaseId="all"
                readOnly={readOnly}
                userRole={userRole}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

