"use client";

/**
 * useTutorForms — carga los formularios asignados al tutor autenticado.
 *
 * HITO 3 REFACTORING: Eliminado el listener `onSnapshot` de Firestore.
 * Ahora usa polling HTTP al endpoint:
 *   GET /api/v1/formularios/tutor/{tutor_email}
 *
 * El polling se realiza:
 *   - Al montar el componente (fetch inicial)
 *   - Cada POLL_INTERVAL_MS ms mientras el componente está montado
 *   - Al cambiar de usuario
 *
 * Esto reemplaza la reactividad en tiempo real de Firestore con un
 * enfoque de polling que es suficiente para el flujo del tutor.
 */

import { useEffect, useState, useCallback, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  type FormDocument,
  type FormEstado,
  normalizeTutorEmail,
} from "@/types/formDocument";

/** Intervalo de polling en milisegundos (3 segundos para tiempo real) */
const POLL_INTERVAL_MS = 3_000;

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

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

function mapDoc(raw: Record<string, unknown>): FormDocument {
  const estado = (raw.estado as FormEstado) ?? "borrador";
  return {
    id: String(raw.id ?? ""),
    version_plantilla: String(raw.version_plantilla ?? ""),
    estado,
    tutor_academico_epn:
      typeof raw.tutor_academico_epn === "string"
        ? raw.tutor_academico_epn
        : null,
    estudiante_id: (raw.estudiante_id as string | null) ?? null,
    estudiante_identificacion:
      (raw.estudiante_identificacion as string | null) ?? null,
    empresa: (raw.empresa as string | null) ?? null,
    horas: typeof raw.horas === "number" ? raw.horas : null,
    comentarios_encargado:
      (raw.comentarios_encargado as string | null) ?? null,
    historial_comentarios:
      (raw.historial_comentarios as FormDocument["historial_comentarios"]) ??
      null,
    datos_estudiante:
      (raw.datos_estudiante as FormDocument["datos_estudiante"]) ?? null,
    datos: (raw.datos as FormDocument["datos"]) ?? {},
    creado_en: raw.creado_en ?? null,
    actualizado_en: raw.actualizado_en ?? null,
    creado_por: (raw.creado_por as string | null) ?? null,
  };
}

export interface UseTutorFormsResult {
  forms: FormDocument[];
  isLoading: boolean;
  isError: boolean;
  error: string | null;
  /** false si el usuario no es tutor o no tiene email */
  isAuthorized: boolean;
  /** Fuerza un re-fetch inmediato (útil tras acciones del tutor) */
  refetch: () => void;
  counts: {
    total: number;
    borrador: number;
    en_revision: number;
    aprobado: number;
    rechazado: number;
  };
}

export function useTutorForms(): UseTutorFormsResult {
  const { user } = useAuth();
  const [forms, setForms] = useState<FormDocument[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const isAuthorized = Boolean(
    user && user.rol === "tutor" && user.email?.trim(),
  );

  const fetchForms = useCallback(async () => {
    const tutorEmail = normalizeTutorEmail(user?.email);
    if (!tutorEmail || !user || user.rol !== "tutor") {
      setForms([]);
      setIsLoading(false);
      return;
    }

    // Cancelar fetch anterior si sigue en vuelo
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const encodedEmail = encodeURIComponent(tutorEmail);
      const res = await fetch(
        `${API_URL}/formularios/tutor/${encodedEmail}`,
        { signal: controller.signal },
      );

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${await res.text()}`);
      }

      const rawData = (await res.json()) as Record<string, unknown>[];
      const docs = rawData.map(mapDoc).filter((f) => {
        if (typeof f.id === "string" && f.id.startsWith("MATRIZ-")) return false;
        const origen = (f.datos as any)?.origen_carga;
        if (origen === "migracion_excel_matriz" || origen === "migracion_excel_2025B") return false;
        const detalle = typeof f.migrado_detalle === "string" ? f.migrado_detalle : "";
        if (detalle.includes("matriz") || detalle.includes("2025B")) return false;
        return true;
      });

      // Ordenar por más reciente primero
      docs.sort(
        (a, b) =>
          parseTimestamp(b.actualizado_en) - parseTimestamp(a.actualizado_en),
      );

      setForms(docs);
      setIsError(false);
      setError(null);
    } catch (err) {
      if ((err as Error).name === "AbortError") return; // cancelado intencionalmente
      console.error("[useTutorForms]", err);
      setIsError(true);
      setError(
        err instanceof Error
          ? err.message
          : "Error al consultar formularios del tutor",
      );
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!isAuthorized) {
      setForms([]);
      setIsLoading(false);
      setIsError(false);
      setError(null);
      return;
    }

    // Fetch inmediato al montar
    setIsLoading(true);
    void fetchForms();

    // Polling cada POLL_INTERVAL_MS
    pollTimerRef.current = setInterval(() => {
      void fetchForms();
    }, POLL_INTERVAL_MS);

    return () => {
      // Cleanup al desmontar o cambiar usuario
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      abortRef.current?.abort();
    };
  }, [isAuthorized, fetchForms]);

  const counts = {
    total: forms.length,
    borrador: forms.filter((f) => f.estado === "borrador").length,
    en_revision: forms.filter((f) => f.estado === "en_revision").length,
    aprobado: forms.filter(
      (f) =>
        f.estado === "aprobado" ||
        f.estado === "aprobado_para_firmar" ||
        f.estado === "finalizado",
    ).length,
    rechazado: forms.filter((f) => f.estado === "rechazado").length,
  };

  return {
    forms,
    isLoading,
    isError,
    error,
    isAuthorized,
    refetch: () => { void fetchForms(); },
    counts,
  };
}
