"use client";

/**
 * useFormStore — gestión de estado del formulario activo.
 *
 * HITO 1 REFACTORING: Eliminado el SDK cliente de Firebase para auto-save.
 * El auto-save ahora usa fetch HTTP hacia los endpoints REST del backend:
 *   - POST  /api/v1/formularios      (crear nuevo formulario)
 *   - PATCH /api/v1/formularios/{id} (actualizar formulario existente)
 *
 * Se mantiene todo el resto de la lógica:
 *   - recalculateHours()
 *   - mergeProfileIntoInforme() (inyección de datos DGIP en campos readonly)
 *   - READONLY_PATHS
 *   - debounce de 800ms
 */

import { useState, useCallback, useRef, useEffect } from "react";
import {
  createEmptyInforme,
  type InformePracticas,
  type HorarioSemanal,
} from "@/types/informe";
import type { Usuario } from "@/types/user";
import { setByPath } from "@/lib/utils";
import { toUpperCaseSafe } from "@/lib/textFormat";
import { READONLY_PATHS, mergeProfileIntoInforme } from "@/lib/formAutocomplete";
import { normalizeTutorEmail } from "@/types/formDocument";
import { resolveCellReadonly } from "@/lib/rolePermissions";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

interface UseFormStoreOptions {
  formId: string | null;
  initialData?: InformePracticas;
  user?: Usuario | null;
}

export function useFormStore({ formId, initialData, user }: UseFormStoreOptions) {
  const [formData, setFormDataState] = useState<InformePracticas>(() => {
    const base = initialData ?? createEmptyInforme();
    // Solo el estudiante recibe inyección de perfil; el tutor no debe
    // sobrescribir nombres/cédula del estudiante con los suyos.
    const merged =
      user?.rol === "estudiante" ? mergeProfileIntoInforme(base, user) : base;
    return recalculateHours(merged);
  });

  const prevFormIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (formId !== prevFormIdRef.current) {
      prevFormIdRef.current = formId;
      const base = initialData ?? createEmptyInforme();
      const merged =
        user?.rol === "estudiante" ? mergeProfileIntoInforme(base, user) : base;
      setFormDataState(recalculateHours(merged));
    }
  }, [formId, initialData, user]);

  useEffect(() => {
    if (!formId) return;
    const event = new CustomEvent("active-form-data-change", {
      detail: {
        horas:
          formData.fase_2_entidad_receptora.actividades_realizadas
            .numero_total_horas_practicas ?? 0,
        tipo_practica:
          formData.fase_1_registro_estudiante.informacion_practicas
            .tipo_practica,
      },
    });
    window.dispatchEvent(event);
  }, [formData, formId]);

  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /**
   * Persiste el formulario al backend FastAPI via HTTP.
   * - Si formId existe → PATCH /formularios/{id}
   * - Si no existe → POST /formularios (crear)
   *
   * REEMPLAZA: saveToFirestoreDirect que usaba updateDoc de Firebase.
   */
  const saveToBackend = useCallback(
    async (updated: InformePracticas) => {
      try {
        const isStudent = user?.rol === "estudiante";

        // Payload base
        const payload: Record<string, unknown> = {
          datos: updated,
          actualizado_en: new Date().toISOString(),
        };

        if (isStudent && user) {
          const tutorEmail =
            normalizeTutorEmail(user.tutor_academico) ||
            normalizeTutorEmail(
              updated.fase_1_registro_estudiante.informacion_practicas
                .tutor_academico_epn,
            ) ||
            "CARLOS.ANDRADE@EPN.EDU.EC";
          payload.tutor_academico_epn = tutorEmail;
          payload.empresa =
            updated.fase_1_registro_estudiante.entidad_receptora
              .razon_social || null;
          payload.horas =
            updated.fase_2_entidad_receptora.actividades_realizadas
              .numero_total_horas_practicas || null;
          payload.estudiante_identificacion =
            updated.fase_1_registro_estudiante.datos_practicante
              .numero_identificacion || null;
          payload.datos_estudiante = {
            nombres: toUpperCaseSafe(user.nombres),
            apellidos: toUpperCaseSafe(user.apellidos),
            cedula: toUpperCaseSafe(user.cedula),
            carrera: toUpperCaseSafe(user.carrera),
          };
        }

        if (formId) {
          // PATCH — actualizar formulario existente
          const res = await fetch(`${API_URL}/formularios/${formId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          if (!res.ok) {
            const detail = await res.text();
            console.error("[FormStore] Error PATCH /formularios:", detail);
          }
        } else if (isStudent && user) {
          // POST — crear nuevo formulario (solo estudiante)
          const createPayload = {
            ...payload,
            estudiante_id: user.uid,
            version_plantilla: "F_AA_119_v4",
            estado: "borrador",
            creado_por: user.email,
          };
          const res = await fetch(`${API_URL}/formularios`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(createPayload),
          });
          if (!res.ok) {
            const detail = await res.text();
            console.error("[FormStore] Error POST /formularios:", detail);
          }
        }
      } catch (err) {
        console.error("[FormStore] Error al persistir en backend:", err);
      }
    },
    [formId, user],
  );

  const persistToBackend = useCallback(
    (updated: InformePracticas) => {
      // AutoSave con debounce para todos los roles.
      // Estudiantes usan 1500ms (campos de texto más lentos), revisores/secretaría 800ms.
      // Fix: se eliminó el bloqueo previo que impedía guardar automáticamente para el rol estudiante.
      const debounceMs = user?.rol === "estudiante" ? 1500 : 800;

      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      debounceTimer.current = setTimeout(() => {
        void saveToBackend(updated);
      }, debounceMs);
    },
    [user?.rol, saveToBackend],
  );

  /** Reaplica perfil (solo estudiante) + horas (sin tocar estado). */
  const prepareData = useCallback(
    (next: InformePracticas): InformePracticas => {
      const protectedData =
        user?.rol === "estudiante" ? mergeProfileIntoInforme(next, user) : next;
      return recalculateHours(protectedData);
    },
    [user],
  );

  const commitData = useCallback(
    (next: InformePracticas) => {
      const recalculated = prepareData(next);
      setFormDataState(recalculated);
      persistToBackend(recalculated);
    },
    [prepareData, persistToBackend],
  );

  const setField = useCallback(
    (path: string, value: unknown) => {
      if (
        resolveCellReadonly({
          path,
          role: user?.rol,
          campoReadonly: READONLY_PATHS.has(path),
          gridReadOnly: false,
        })
      ) {
        return;
      }
      setFormDataState((prev) => {
        const updated = setByPath(
          prev as unknown as Record<string, unknown>,
          path,
          value,
        ) as unknown as InformePracticas;
        const recalculated = prepareData(updated);
        persistToBackend(recalculated);
        return recalculated;
      });
    },
    [prepareData, persistToBackend, user?.rol],
  );

  const setArrayRow = useCallback(
    (arrayPath: string, index: number, field: string, value: unknown) => {
      setFormDataState((prev) => {
        const arr = [
          ...((getNestedValue(prev, arrayPath) as unknown[]) || []),
        ] as Record<string, unknown>[];
        arr[index] = { ...arr[index], [field]: value };
        const updated = setByPath(
          prev as unknown as Record<string, unknown>,
          arrayPath,
          arr,
        ) as unknown as InformePracticas;
        const recalculated = prepareData(updated);
        persistToBackend(recalculated);
        return recalculated;
      });
    },
    [prepareData, persistToBackend],
  );

  const addArrayRow = useCallback(
    (arrayPath: string, emptyRow: unknown) => {
      setFormDataState((prev) => {
        const arr = [
          ...((getNestedValue(prev, arrayPath) as unknown[]) || []),
          emptyRow,
        ];
        const updated = setByPath(
          prev as unknown as Record<string, unknown>,
          arrayPath,
          arr,
        ) as unknown as InformePracticas;
        const recalculated = prepareData(updated);
        persistToBackend(recalculated);
        return recalculated;
      });
    },
    [prepareData, persistToBackend],
  );

  const removeArrayRow = useCallback(
    (arrayPath: string, index: number) => {
      setFormDataState((prev) => {
        const arr = [...((getNestedValue(prev, arrayPath) as unknown[]) || [])];
        arr.splice(index, 1);
        const updated = setByPath(
          prev as unknown as Record<string, unknown>,
          arrayPath,
          arr,
        ) as unknown as InformePracticas;
        const recalculated = prepareData(updated);
        persistToBackend(recalculated);
        return recalculated;
      });
    },
    [prepareData, persistToBackend],
  );

  /** Guarda inmediatamente sin esperar el debounce. */
  const saveNow = useCallback(async () => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    await saveToBackend(formData);
  }, [formData, saveToBackend]);

  return {
    formData,
    setFormData: commitData,
    setField,
    setArrayRow,
    addArrayRow,
    removeArrayRow,
    saveNow,
    isReadonly: (path: string) => READONLY_PATHS.has(path),
  };
}

function getNestedValue(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((cur, key) => {
    if (cur === null || cur === undefined) return undefined;
    return (cur as Record<string, unknown>)[key];
  }, obj);
}

import { parseTimeToMinutes } from "@/lib/actividadesValidation";


const DEFAULT_EPN_HOLIDAYS_LIST = [
  { dateStr: "2026-01-01", title: "Año Nuevo" },
  { dateStr: "2026-02-16", title: "Carnaval" },
  { dateStr: "2026-02-17", title: "Carnaval" },
  { dateStr: "2026-04-03", title: "Viernes Santo" },
  { dateStr: "2026-05-01", title: "Día del Trabajo" },
  { dateStr: "2026-05-24", title: "Batalla de Pichincha" },
  { dateStr: "2026-08-10", title: "Primer Grito de Independencia" },
  { dateStr: "2026-10-09", title: "Independencia de Guayaquil" },
  { dateStr: "2026-11-02", title: "Día de los Difuntos" },
  { dateStr: "2026-11-03", title: "Independencia de Cuenca" },
  { dateStr: "2026-12-06", title: "Fundación de Quito" },
  { dateStr: "2026-12-25", title: "Navidad" },
];

function getHolidaysMap(): Map<string, string> {
  const map = new Map<string, string>();
  if (typeof window !== "undefined") {
    try {
      const local = localStorage.getItem("epn_holidays_data");
      if (local) {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed) && parsed.length > 0) {
          parsed.forEach((h: any) => {
            if (h.dateStr && h.isHoliday !== false) {
              map.set(h.dateStr, h.title || "Día Festivo");
            }
          });
          return map;
        }
      }
    } catch {
      // fallback
    }
  }
  DEFAULT_EPN_HOLIDAYS_LIST.forEach((h) => map.set(h.dateStr, h.title));
  return map;
}

const DIA_INDEX_TO_KEY: Record<number, keyof HorarioSemanal> = {
  0: "domingo",
  1: "lunes",
  2: "martes",
  3: "miercoles",
  4: "jueves",
  5: "viernes",
  6: "sabado",
};

const DIA_INDEX_TO_LABEL: Record<number, string> = {
  0: "Domingo",
  1: "Lunes",
  2: "Martes",
  3: "Miércoles",
  4: "Jueves",
  5: "Viernes",
  6: "Sábado",
};

/**
 * Minutos netos de una franja: (fin − inicio) − descuento de almuerzo.
 * `lunchMinutesPerDay` proviene del bloque Observaciones (duración global).
 * Compat: si la franja aún trae almuerzo_inicio/fin (formularios antiguos), se usa ese rango.
 */
function netMinutesFranja(
  franja: {
    inicio?: string;
    fin?: string;
    almuerzo_inicio?: string;
    almuerzo_fin?: string;
  },
  lunchMinutesPerDay = 0,
): number {
  if (!franja?.inicio || !franja?.fin) return 0;
  const minInicio = parseTimeToMinutes(franja.inicio);
  const minFin = parseTimeToMinutes(franja.fin);
  if (minInicio === null || minFin === null || minFin <= minInicio) return 0;

  let lunch = Math.max(0, lunchMinutesPerDay);
  if (franja.almuerzo_inicio && franja.almuerzo_fin) {
    const a0 = parseTimeToMinutes(franja.almuerzo_inicio);
    const a1 = parseTimeToMinutes(franja.almuerzo_fin);
    if (a0 !== null && a1 !== null && a1 > a0) {
      lunch = a1 - a0;
    }
  }
  return Math.max(0, minFin - minInicio - lunch);
}

function resolveLunchMinutesPerDay(
  actividades: InformePracticas["fase_2_entidad_receptora"]["actividades_realizadas"],
  dia?: string,
): number {
  const raw =
    (actividades.considera_hora_almuerzo as unknown) ??
    (actividades.almuerzo_considera as unknown);
  let considera: boolean | null = null;
  if (typeof raw === "boolean") considera = raw;
  else if (typeof raw === "string") {
    const s = raw.trim().toLowerCase();
    if (["sí", "si", "true", "1"].includes(s)) considera = true;
    else if (["no", "false", "0"].includes(s)) considera = false;
  }
  if (considera !== true) return 0;

  // Si se especifica un día, verificar si aplica la hora de almuerzo para ese día
  if (dia && actividades.dias_hora_almuerzo) {
    const diaAplica = actividades.dias_hora_almuerzo[dia as keyof typeof actividades.dias_hora_almuerzo];
    if (diaAplica === false) return 0;
  }

  const horas = Number(
    actividades.horas_almuerzo ?? actividades.almuerzo_horas,
  );
  if (!Number.isFinite(horas) || horas <= 0) return 0;
  return Math.round(horas * 60);
}

function syncRemuneracionFields(
  actividades: InformePracticas["fase_2_entidad_receptora"]["actividades_realizadas"],
) {
  const raw = actividades.practica_remunerada as unknown;
  let isPaid: boolean | null = null;
  if (typeof raw === "boolean") {
    isPaid = raw;
  } else if (typeof raw === "string") {
    const s = raw.trim().toLowerCase();
    if (["sí", "si", "true", "1"].includes(s)) isPaid = true;
    else if (["no", "false", "0"].includes(s)) isPaid = false;
  }

  const valor =
    isPaid === true
      ? (actividades.valor_mensual_cancelado ??
        actividades.pasantia_pagada?.valor_mensual ??
        null)
      : null;

  const almRaw =
    (actividades.considera_hora_almuerzo as unknown) ??
    (actividades.almuerzo_considera as unknown);
  let consideraAlmuerzo: boolean | null = null;
  if (typeof almRaw === "boolean") {
    consideraAlmuerzo = almRaw;
  } else if (typeof almRaw === "string") {
    const s = almRaw.trim().toLowerCase();
    if (["sí", "si", "true", "1"].includes(s)) consideraAlmuerzo = true;
    else if (["no", "false", "0"].includes(s)) consideraAlmuerzo = false;
  }
  const horasAlmuerzo =
    consideraAlmuerzo === true
      ? (actividades.horas_almuerzo ?? actividades.almuerzo_horas ?? null)
      : null;

  return {
    considera_hora_almuerzo: consideraAlmuerzo,
    almuerzo_considera: consideraAlmuerzo,
    horas_almuerzo: horasAlmuerzo,
    almuerzo_horas: horasAlmuerzo,
    dias_hora_almuerzo: actividades.dias_hora_almuerzo,
    practica_remunerada: isPaid,
    valor_mensual_cancelado: valor,
    pasantia_pagada: {
      ...actividades.pasantia_pagada,
      es_pagada: isPaid === true,
      es_pagada_si: isPaid === true ? "X" : "",
      es_pagada_no: isPaid === false ? "X" : "",
      valor_mensual: valor,
    },
  };
}

export function recalculateHours(data: InformePracticas): InformePracticas {
  const actividades = data.fase_2_entidad_receptora.actividades_realizadas;
  const horario = actividades.horario_semanal;
  const remSync = syncRemuneracionFields(actividades);

  let totalMinutosSemanales = 0;
  const dias = [
    "lunes",
    "martes",
    "miercoles",
    "jueves",
    "viernes",
    "sabado",
    "domingo",
  ] as const;

  for (const dia of dias) {
    const franjas = horario[dia] || [];
    const lunchMinutesForDay = resolveLunchMinutesPerDay({ ...actividades, ...remSync }, dia);
    for (const franja of franjas) {
      totalMinutosSemanales += netMinutesFranja(franja, lunchMinutesForDay);
    }
  }

  const totalHorasSemanales = totalMinutosSemanales / 60;

  let numeroTotalHorasPracticas: number | null = actividades.numero_total_horas_practicas;
  let newObservaciones = actividades.observaciones_horario || "";
  let desglose: { horas_descontadas: number; notas: string[] } | null = null;

  const fechaInicioStr = actividades.periodo.fecha_inicio;
  const fechaTerminacionStr = actividades.periodo.fecha_terminacion;

  if (fechaInicioStr && fechaTerminacionStr && totalHorasSemanales > 0) {
    const dInicio = new Date(fechaInicioStr + "T00:00:00");
    const dFin = new Date(fechaTerminacionStr + "T00:00:00");

    if (
      !isNaN(dInicio.getTime()) &&
      !isNaN(dFin.getTime()) &&
      dFin >= dInicio
    ) {
      const holidaysMap = getHolidaysMap();
      let totalCalculatedHours = 0;
      let totalHolidayDeductedHours = 0;
      const holidayDeductionNotes: string[] = [];

      const curr = new Date(dInicio);
      while (curr <= dFin) {
        const y = curr.getFullYear();
        const m = String(curr.getMonth() + 1).padStart(2, "0");
        const d = String(curr.getDate()).padStart(2, "0");
        const isoDate = `${y}-${m}-${d}`;

        const dayIdx = curr.getDay(); // 0: Dom, 1: Lun...
        const dayKey = DIA_INDEX_TO_KEY[dayIdx];
        const franjas = horario[dayKey] || [];

        let dailyMin = 0;
        const lunchMinutesForDay = resolveLunchMinutesPerDay({ ...actividades, ...remSync }, dayKey);
        for (const franja of franjas) {
          dailyMin += netMinutesFranja(franja, lunchMinutesForDay);
        }

        const dailyHours = dailyMin / 60;

        if (dailyHours > 0) {
          const holidayTitle = holidaysMap.get(isoDate);
          if (holidayTitle) {
            // Es día festivo: descontar las horas
            totalHolidayDeductedHours += dailyHours;
            const formattedDate = `${d}/${m}/${y}`;
            const dayLabel = DIA_INDEX_TO_LABEL[dayIdx];
            const hoursFormatted = dailyHours % 1 === 0 ? dailyHours.toFixed(0) : dailyHours.toFixed(1);
            holidayDeductionNotes.push(
              `• No se cuentan ${hoursFormatted} hora(s) del ${dayLabel} ${formattedDate} (${holidayTitle}) por ser día festivo.`
            );
          } else {
            // Día laborable normal
            totalCalculatedHours += dailyHours;
          }
        }

        curr.setDate(curr.getDate() + 1);
      }

      numeroTotalHorasPracticas = Math.round(totalCalculatedHours);

      // Limpiar anotaciones previas de observaciones_horario para que la exportacion PDF/Excel sea limpia
      newObservaciones = (actividades.observaciones_horario || "")
        .split(/\[DÍAS FESTIVOS - DESCUENTO AUTOMÁTICO DE HORAS\]/i)[0]
        .trim();

      desglose = holidayDeductionNotes.length > 0 ? {
        horas_descontadas: totalHolidayDeductedHours,
        notas: holidayDeductionNotes,
      } : null;
    }
  }

  return {
    ...data,
    fase_2_entidad_receptora: {
      ...data.fase_2_entidad_receptora,
      actividades_realizadas: {
        ...actividades,
        ...remSync,
        total_horas_semanales:
          totalHorasSemanales > 0
            ? parseFloat(totalHorasSemanales.toFixed(2))
            : null,
        numero_total_horas_practicas: numeroTotalHorasPracticas,
        observaciones_horario: newObservaciones,
        desglose_dias_festivos: desglose,
      },
    },
  };
}
