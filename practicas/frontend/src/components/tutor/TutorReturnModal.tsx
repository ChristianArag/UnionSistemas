"use client";

/**
 * Modal para solicitar comentarios al devolver un informe al estudiante.
 */

import { useEffect, useId, useState } from "react";

interface TutorReturnModalProps {
  open: boolean;
  busy?: boolean;
  studentName?: string;
  tipoTramite?: string;
  onConfirm: (comentario: string) => void | Promise<void>;
  onCancel: () => void;
}

export function TutorReturnModal({
  open,
  busy = false,
  studentName,
  tipoTramite,
  onConfirm,
  onCancel,
}: TutorReturnModalProps) {
  const [comentario, setComentario] = useState("");
  const [error, setError] = useState<string | null>(null);
  const titleId = useId();
  const fieldId = useId();

  useEffect(() => {
    if (open) {
      setComentario("");
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = comentario.trim();
    if (trimmed.length < 10) {
      setError("Escriba al menos 10 caracteres con las correcciones necesarias.");
      return;
    }
    setError(null);
    await onConfirm(trimmed);
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="mb-2 flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700 text-base font-bold">
            ↩
          </span>
          <h2 id={titleId} className="text-lg font-bold text-slate-900">
            Devolver al Estudiante
          </h2>
        </div>

        {/* Campos: Nombre del estudiante y Tipo de trámite */}
        <div className="mt-3 mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5 text-xs text-slate-700">
          <div className="flex justify-between items-center">
            <span className="font-medium text-slate-500">Estudiante:</span>
            <span className="font-semibold text-slate-900">{studentName || "—"}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="font-medium text-slate-500">Tipo de Trámite:</span>
            <span className="font-semibold text-slate-900">{tipoTramite || "—"}</span>
          </div>
        </div>

        <label
          htmlFor={fieldId}
          className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
        >
          Comentario General
          <span className="ml-1 font-normal normal-case text-slate-400">(mínimo 10 caracteres)</span>
        </label>
        <textarea
          id={fieldId}
          rows={4}
          value={comentario}
          disabled={busy}
          onChange={(e) => setComentario(e.target.value)}
          placeholder="Ej.: Complete el horario semanal y verifique el total de horas…"
          className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#0F2C59] focus:ring-2 focus:ring-[#0F2C59]/20 disabled:opacity-60"
        />
        {error && (
          <p className="mt-2 text-xs font-medium text-red-600">{error}</p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-amber-700 disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
          >
            {busy ? "Guardando…" : "↩ Confirmar devolución"}
          </button>
        </div>
      </form>
    </div>
  );
}
