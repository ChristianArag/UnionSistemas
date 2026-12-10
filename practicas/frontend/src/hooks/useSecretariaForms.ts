"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { type FormDocument } from "@/types/formDocument";
import { listFormularios } from "@/lib/api";

const POLL_INTERVAL_MS = 3_000;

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

export interface UseSecretariaFormsResult {
  forms: FormDocument[];
  isLoading: boolean;
  isError: boolean;
  error: string | null;
  isAuthorized: boolean;
}

export function useSecretariaForms(): UseSecretariaFormsResult {
  const { user } = useAuth();
  const [forms, setForms] = useState<FormDocument[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const isAuthorized = Boolean(user && user.rol === "secretaria");

  const fetchForms = useCallback(async () => {
    if (!isAuthorized) {
      setForms([]);
      setIsLoading(false);
      return;
    }

    try {
      const allForms = await listFormularios();
      const filtered = allForms.filter((f) => {
        if (f.estado !== "en_revision_secretaria") return false;
        
        // Excluir trámites que provengan del "Módulo KPI" (Excel Matriz) o migraciones históricas
        if (f.migrado === 1) return false;
        if (typeof f.id === "string" && f.id.startsWith("MATRIZ-")) return false;
        if (typeof f.migrado_detalle === "string" && (
          f.migrado_detalle.includes("matriz") || f.migrado_detalle.includes("2025B")
        )) return false;
        const origen = (f.datos as any)?.origen_carga;
        if (origen === "migracion_excel_matriz" || origen === "migracion_excel_2025B") return false;

        return true;
      });
      
      const docs = filtered as unknown as FormDocument[];
      
      docs.sort((a, b) => parseTimestamp(b.actualizado_en) - parseTimestamp(a.actualizado_en));
      
      setForms(docs);
      setIsError(false);
      setError(null);
    } catch (err) {
      console.error("[useSecretariaForms]", err);
      setIsError(true);
      setError(err instanceof Error ? err.message : "Error al consultar formularios de la secretaria");
    } finally {
      setIsLoading(false);
    }
  }, [isAuthorized]);

  useEffect(() => {
    if (!isAuthorized) {
      setForms([]);
      setIsLoading(false);
      setIsError(false);
      setError(null);
      return;
    }

    setIsLoading(true);
    void fetchForms();

    pollTimerRef.current = setInterval(() => {
      void fetchForms();
    }, POLL_INTERVAL_MS);

    const handleHolidaysUpdated = () => {
      void fetchForms();
    };
    window.addEventListener("epn_holidays_updated", handleHolidaysUpdated);

    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      window.removeEventListener("epn_holidays_updated", handleHolidaysUpdated);
    };
  }, [isAuthorized, fetchForms]);

  return {
    forms,
    isLoading,
    isError,
    error,
    isAuthorized,
  };
}
