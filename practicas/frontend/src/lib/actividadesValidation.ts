/**
 * actividadesValidation.ts
 *
 * Validaciones específicas para el punto 5:
 * "INFORMACIÓN SOBRE LAS ACTIVIDADES REALIZADAS POR EL ESTUDIANTE"
 * - Periodo (fecha_inicio <= fecha_terminacion)
 * - Horario Semanal (hora inicio < hora fin, soportando AM/PM y 24h)
 */

export function parseTimeToMinutes(timeStr: string | null | undefined): number | null {
  if (!timeStr) return null;
  const str = String(timeStr).trim().toLowerCase();
  const isPm = str.includes("pm");
  const isAm = str.includes("am");
  const cleanStr = str.replace(/[^\d:]/g, "");
  const parts = cleanStr.split(":");
  if (parts.length < 2) return null;
  let hrs = parseInt(parts[0], 10);
  const mins = parseInt(parts[1], 10);
  if (isNaN(hrs) || isNaN(mins)) return null;

  if (isPm && hrs < 12) {
    hrs += 12;
  } else if (isAm && hrs === 12) {
    hrs = 0;
  }
  return hrs * 60 + mins;
}

export interface ActividadesValidationResult {
  isValid: boolean;
  errorMessage: string | null;
}

export function isPeriodoValid(data: Record<string, unknown> | any): boolean {
  const actividades = data?.fase_2_entidad_receptora?.actividades_realizadas;
  if (!actividades) return true;
  const fechaInicioStr = actividades.periodo?.fecha_inicio;
  const fechaTerminacionStr = actividades.periodo?.fecha_terminacion;
  if (fechaInicioStr && fechaTerminacionStr) {
    const dInicio = new Date(fechaInicioStr + "T00:00:00");
    const dFin = new Date(fechaTerminacionStr + "T00:00:00");
    if (!isNaN(dInicio.getTime()) && !isNaN(dFin.getTime()) && dInicio > dFin) {
      return false;
    }
  }
  return true;
}

export function validateActividadesData(data: Record<string, unknown> | any): ActividadesValidationResult {

  if (!data) return { isValid: true, errorMessage: null };

  const actividades = data?.fase_2_entidad_receptora?.actividades_realizadas;
  if (!actividades) return { isValid: true, errorMessage: null };

  // 1. Validar Periodo: fecha_inicio <= fecha_terminacion
  const fechaInicioStr = actividades.periodo?.fecha_inicio;
  const fechaTerminacionStr = actividades.periodo?.fecha_terminacion;

  if (fechaInicioStr && fechaTerminacionStr) {
    const dInicio = new Date(fechaInicioStr + "T00:00:00");
    const dFin = new Date(fechaTerminacionStr + "T00:00:00");

    if (!isNaN(dInicio.getTime()) && !isNaN(dFin.getTime()) && dInicio > dFin) {
      return {
        isValid: false,
        errorMessage: `⚠️ Error en Periodo: La fecha de inicio (${fechaInicioStr}) no puede ser posterior a la fecha de terminación (${fechaTerminacionStr}). Por favor corrija el rango de fechas.`,
      };
    }
  }

  // 2. Validar Horario Semanal: Hora Inicio vs Hora Fin
  const horario = actividades.horario_semanal;
  if (horario) {
    const dias = [
      { key: "lunes", label: "Lunes" },
      { key: "martes", label: "Martes" },
      { key: "miercoles", label: "Miércoles" },
      { key: "jueves", label: "Jueves" },
      { key: "viernes", label: "Viernes" },
      { key: "sabado", label: "Sábado" },
      { key: "domingo", label: "Domingo" },
    ] as const;

    for (const d of dias) {
      const franjas = horario[d.key] || [];
      for (const franja of franjas) {
        if (franja?.inicio && franja?.fin) {
          const minInicio = parseTimeToMinutes(franja.inicio);
          const minFin = parseTimeToMinutes(franja.fin);

          if (minInicio !== null && minFin !== null && minInicio >= minFin) {
            return {
              isValid: false,
              errorMessage: `⚠️ Error en Horario (${d.label}): La hora de fin (${franja.fin}) debe ser posterior a la hora de inicio (${franja.inicio}). Por favor corrija el horario.`,
            };
          }
        }
      }
    }
  }

  // 2b. Hora de almuerzo (bloque Observaciones)
  const almRaw =
    actividades.considera_hora_almuerzo ?? actividades.almuerzo_considera;
  const consideraAlmuerzo =
    almRaw === true ||
    (typeof almRaw === "string" &&
      ["sí", "si"].includes(String(almRaw).trim().toLowerCase()));
  if (consideraAlmuerzo) {
    const horas = Number(
      actividades.horas_almuerzo ?? actividades.almuerzo_horas,
    );
    if (!Number.isFinite(horas) || horas <= 0) {
      return {
        isValid: false,
        errorMessage:
          "⚠️ Hora de Almuerzo: indique la duración en horas (valor mayor a 0).",
      };
    }
  }

  // 3. Práctica remunerada → valor mensual obligatorio si es Sí
  const remRaw = actividades.practica_remunerada;
  const isPaid =
    remRaw === true ||
    (typeof remRaw === "string" &&
      ["sí", "si"].includes(String(remRaw).trim().toLowerCase()));
  if (isPaid) {
    const valor = Number(actividades.valor_mensual_cancelado);
    if (!Number.isFinite(valor) || valor <= 0) {
      return {
        isValid: false,
        errorMessage:
          "⚠️ Práctica Remunerada: indique el Valor Mensual Cancelado (monto mayor a 0).",
      };
    }
  }

  return { isValid: true, errorMessage: null };
}
