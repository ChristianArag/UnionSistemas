"use client";

import { useCallback, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import type { FormEstado, HistorialComentario } from "@/types/formDocument";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

async function patchFormulario(
  formId: string,
  body: Record<string, unknown>,
): Promise<void> {
  const res = await fetch(`${API_URL}/formularios/${formId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(detail || `HTTP ${res.status}`);
  }
}

export function useSecretariaReview(formId: string | null) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const devolverAlEstudiante = useCallback(
    async (
      comentario: string, 
      updatedDatos?: Record<string, unknown>,
      historialActual?: HistorialComentario[] | null
    ) => {
      if (!formId || !user) {
        throw new Error("Sesión o formulario no disponible");
      }

      setBusy(true);
      setError(null);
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

        const historialCompleto: HistorialComentario[] = [
          ...(historialActual ?? []),
          entry,
        ];

        const payload: Record<string, unknown> = {
          estado: "devuelto_por_secretaria" satisfies FormEstado,
          comentarios_encargado: comentario.trim(),
          historial_comentarios: historialCompleto,
        };

        if (updatedDatos) {
          payload.datos = updatedDatos;
        }

        await patchFormulario(formId, payload);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Error al devolver el informe";
        setError(msg);
        throw err;
      } finally {
        setBusy(false);
      }
    },
    [formId, user],
  );

  const aprobarInforme = useCallback(
    async (
      updatedDatos?: Record<string, unknown>,
      historialActual?: HistorialComentario[] | null
    ) => {
      if (!formId || !user) {
        throw new Error("Sesión o formulario no disponible");
      }

      setBusy(true);
      setError(null);
      try {
        const entry: HistorialComentario = {
          autor_rol: "secretaria",
          autor_email: user.email,
          autor_nombre: `${user.nombres} ${user.apellidos}`.trim(),
          comentario: "Informe aprobado por Secretaría.",
          accion: "aprobar",
          estado_resultante: "aprobado",
          fecha: new Date().toISOString(),
        };

        const historialCompleto: HistorialComentario[] = [
          ...(historialActual ?? []),
          entry,
        ];

        const payload: Record<string, unknown> = {
          estado: "aprobado" satisfies FormEstado,
          historial_comentarios: historialCompleto,
        };

        if (updatedDatos) {
          payload.datos = updatedDatos;
        }

        await patchFormulario(formId, payload);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Error al aprobar el informe";
        setError(msg);
        throw err;
      } finally {
        setBusy(false);
      }
    },
    [formId, user],
  );

  return {
    busy,
    error,
    setError,
    devolverAlEstudiante,
    aprobarInforme,
  };
}
