import { listFormularios, saveFormulario } from "@/lib/api";
import { recalculateHours } from "@/hooks/useFormStore";
import type { InformePracticas } from "@/types/informe";

/**
 * Recalcula las horas y descuentos por días festivos de TODOS los formularios
 * registrados en la base de datos y los actualiza en backend si sufren modificaciones.
 */
export async function recalculateAllFormularios(): Promise<number> {
  try {
    const allForms = await listFormularios();
    let updatedCount = 0;

    for (const form of allForms) {
      if (!form.datos || !form.id) continue;
      
      let datosObj: InformePracticas;
      if (typeof form.datos === "string") {
        try {
          datosObj = JSON.parse(form.datos);
        } catch {
          continue;
        }
      } else {
        datosObj = form.datos as unknown as InformePracticas;
      }

      // Verificar si el formulario tiene periodo configurado
      const periodo = datosObj?.fase_2_entidad_receptora?.actividades_realizadas?.periodo;
      if (periodo?.fecha_inicio && periodo?.fecha_terminacion) {
        const recalculatedDatos = recalculateHours(datosObj);
        const newTotalHoras = recalculatedDatos.fase_2_entidad_receptora.actividades_realizadas.numero_total_horas_practicas ?? 0;

        const oldHoras = form.horas ?? 0;
        const jsonOldDesglose = JSON.stringify(datosObj.fase_2_entidad_receptora?.actividades_realizadas?.desglose_dias_festivos ?? null);
        const jsonNewDesglose = JSON.stringify(recalculatedDatos.fase_2_entidad_receptora?.actividades_realizadas?.desglose_dias_festivos ?? null);

        // Si cambiaron las horas totales o el desglose de festivos, guardamos en la BD
        if (oldHoras !== newTotalHoras || jsonOldDesglose !== jsonNewDesglose) {
          await saveFormulario({
            id: form.id,
            datos: recalculatedDatos,
            horas: newTotalHoras,
          });
          updatedCount++;
        }
      }
    }

    // Notificar eventos de actualización en tiempo real a todas las pantallas activas
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("epn_holidays_updated"));
    }

    return updatedCount;
  } catch (err) {
    console.error("[syncHolidays] Error al recalcular formularios tras cambio de feriados:", err);
    return 0;
  }
}
