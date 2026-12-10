"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormularioHistorico } from "@/types/formulario";
import type { Usuario } from "@/types/user";
import { useAuth } from "@/contexts/AuthContext";
import { esRevisor } from "@/types/user";
import { listFormularios } from "@/lib/api";

// Helper robusto para ordenar timestamps de strings de fecha de forma local
function parseTimestamp(val: any): number {
  if (!val) return 0;
  const t = new Date(val).getTime();
  return isNaN(t) ? 0 : t;
}

export function useFormularios() {
  const { user } = useAuth();
  const [forms,   setForms]   = useState<FormularioHistorico[]>([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState<string | null>(null);

  useEffect(() => {
    if (!user?.uid) {
      setLoading(false);
      return;
    }

    let intervalId: any;
    let isMounted = true;

    const fetchForms = async () => {
      try {
        const data = await listFormularios({ estudianteId: user.uid });
        if (!isMounted) return;
        
        data.sort((a, b) => parseTimestamp(b.actualizado_en) - parseTimestamp(a.actualizado_en));
        
        setForms(data);
        setError(null);
      } catch (err: any) {
        if (isMounted) {
          console.error("[useFormularios]", err);
          setError(err.message || "Error al cargar formularios");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchForms();
    intervalId = setInterval(fetchForms, 3000); // Polling cada 3s (tiempo real)

    const handleHolidaysUpdated = () => {
      void fetchForms();
    };
    window.addEventListener("epn_holidays_updated", handleHolidaysUpdated);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
      window.removeEventListener("epn_holidays_updated", handleHolidaysUpdated);
    };
  }, [user?.uid]);

  return { forms, loading, error };
}

export function useAllFormularios() {
  const { user } = useAuth();
  const [forms,   setForms]   = useState<FormularioHistorico[]>([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState<string | null>(null);

  const fetchForms = useCallback(async () => {
    if (!user || !esRevisor(user.rol)) {
      setLoading(false);
      return;
    }
    try {
      const data = await listFormularios(); // Llama sin filtros
      data.sort((a, b) => parseTimestamp(b.actualizado_en) - parseTimestamp(a.actualizado_en));
      setForms(data);
      setError(null);
    } catch (err: any) {
      console.error("[useAllFormularios]", err);
      setError(err.message || "Error al cargar todos los formularios");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchForms();
    const intervalId = setInterval(fetchForms, 3000);

    const handleHolidaysUpdated = () => {
      void fetchForms();
    };
    window.addEventListener("epn_holidays_updated", handleHolidaysUpdated);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener("epn_holidays_updated", handleHolidaysUpdated);
    };
  }, [fetchForms]);

  return { forms, loading, error, refetch: fetchForms };
}

export function useStudents() {
  const { user } = useAuth();
  const [students, setStudents] = useState<Usuario[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState<string | null>(null);

  const fetchStudents = useCallback(async () => {
    if (!user || !esRevisor(user.rol)) {
      setLoading(false);
      return;
    }
    try {
      const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
      const res = await fetch(`${API_URL}/auth/usuarios`);
      if (!res.ok) throw new Error(await res.text());
      const data: Usuario[] = await res.json();
      
      const docs = data.filter(u => u.rol === "estudiante");

      docs.sort((a, b) => {
        const apA = (a.apellidos ?? "").toLowerCase();
        const apB = (b.apellidos ?? "").toLowerCase();
        if (apA !== apB) return apA.localeCompare(apB, "es");
        
        const nomA = (a.nombres ?? "").toLowerCase();
        const nomB = (b.nombres ?? "").toLowerCase();
        return nomA.localeCompare(nomB, "es");
      });

      setStudents(docs);
      setError(null);
    } catch (err: any) {
      console.error("[useStudents]", err);
      setError(err.message || "Error al cargar estudiantes");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  return { students, loading, error, refetch: fetchStudents };
}
