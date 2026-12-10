/**
 * Permisos dinámicos de celdas del Formulario F_AA_119 según rol.
 *
 * Sección 6 (seguimiento y evaluación del tutor) ↔ paths de
 * `fase_3_tutor_academico` / `seguimiento_y_evaluacion`.
 */

import type { RolUsuario } from "@/types/user";
import { READONLY_PATHS } from "@/lib/formAutocomplete";

/** ¿El path pertenece a la Fase/Sección 6 (evaluación del tutor)? */
export function isTutorEvaluationPath(path: string): boolean {
  const p = path.toLowerCase();
  return (
    p.includes("fase_3_tutor_academico") ||
    p.includes("seguimiento_y_evaluacion") ||
    p.includes("fase_6")
  );
}

/**
 * Determina si una celda debe ser de solo lectura según el rol activo.
 *
 * - estudiante: editable salvo Sección 6 y campos autocompletados
 * - tutor: readonly en todo, EXCEPTO Sección 6 (editable)
 * - otros: respeta gridReadOnly / campo.readonly
 */
export function resolveCellReadonly(options: {
  path: string;
  role: RolUsuario | null | undefined;
  campoReadonly?: boolean;
  /** Bloqueo global (p.ej. informe ya enviado a revisión) */
  gridReadOnly?: boolean;
}): boolean {
  const { path, role, campoReadonly, gridReadOnly = false } = options;

  if (role === "tutor") {
    // Modo Dios: el tutor puede editar TODO el documento, excepto:
    //   a) campos marcados explícitamente como readonly en la config (p.ej. totales autocalculados)
    //   b) paths de autocomplete del perfil del estudiante (READONLY_PATHS)
    if (campoReadonly === true) return true;
    if (READONLY_PATHS.has(path)) return true;
    return gridReadOnly;
  }

  if (role === "estudiante") {
    // El estudiante puede editar la Sección 6 (Seguimiento y Evaluación)
    // Si la secretaría configuró explícitamente el campo como readonly (o autocomplete)
    if (campoReadonly === true) return true;

    // Si la secretaría configuró explícitamente el campo como editable
    if (campoReadonly === false) return gridReadOnly;

    // Si no está mapeado como campo en la plantilla o es autocompletado por defecto
    const isProfileLocked = READONLY_PATHS.has(path);
    if (isProfileLocked) return true;

    return gridReadOnly;
  }

  // Otros roles (comisión, secretaría, etc. durante visualización o configuración)
  if (campoReadonly === true) return true;
  if (campoReadonly === false) return gridReadOnly;

  const isProfileLocked = READONLY_PATHS.has(path);
  if (isProfileLocked) return true;

  return gridReadOnly;
}
