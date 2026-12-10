import type { ConfigPlantilla } from "@/types/plantilla";
import { getByPath } from "@/lib/utils";
import { isTutorEvaluationPath } from "@/lib/rolePermissions";
import { READONLY_PATHS } from "@/lib/formAutocomplete";

export interface StudentSectionValidation {
  ok: boolean;
  errors: string[];
  invalidCells: string[];
}

/**
 * Valida que todos los campos requeridos mapeados para el estudiante estén completados.
 */
export function validateStudentSection(
  datos: Record<string, unknown>,
  config: ConfigPlantilla | null,
): StudentSectionValidation {
  const errors: string[] = [];
  const invalidCells: string[] = [];
  if (!config) return { ok: true, errors, invalidCells };

  // Filtrar campos editables del estudiante que son requeridos
  const requiredStudentCampos = config.campos.filter(
    (c) =>
      !isTutorEvaluationPath(c.path) &&
      !c.readonly &&
      !READONLY_PATHS.has(c.path) &&
      c.requerido === true
  );

  for (const campo of requiredStudentCampos) {
    const val = getByPath(datos, campo.path);
    const isEmpty =
      val === undefined ||
      val === null ||
      (typeof val === "string" && val.trim() === "");

    if (isEmpty) {
      const addressUpper = campo.celda.toUpperCase();
      errors.push(
        `El campo obligatorio "${campo.label}" (Celda ${addressUpper}) debe ser completado.`
      );
      invalidCells.push(addressUpper);
    }
  }

  return { ok: errors.length === 0, errors, invalidCells };
}
