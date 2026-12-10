/**
 * Lógica de coincidencia tutor ↔ formulario / estudiante.
 *
 * El campo `tutor_academico_epn` (y el perfil `tutor_academico`) puede
 * almacenar email, UID o nombre del tutor. Todas las variantes se
 * contemplan para el filtrado del dashboard del tutor.
 */

import type { Usuario } from "@/types/user";
import { looksLikeEmail, normalizePersonName, toUpperCaseSafe } from "@/lib/textFormat";

/**
 * ¿El valor almacenado en el formulario corresponde al tutor autenticado?
 * Coincide por: email, UID o nombre (sin títulos académicos).
 */
function matchesAuthenticatedTutor(
  storedTutorValue: string | null | undefined,
  tutor: Pick<Usuario, "uid" | "email" | "nombres" | "apellidos">,
): boolean {
  if (!storedTutorValue?.trim()) return false;

  const stored = storedTutorValue.trim().toLowerCase();
  const email = tutor.email.trim().toLowerCase();
  const uid = tutor.uid.trim().toLowerCase();

  if (stored === email || stored === uid) return true;

  // Email en MAYÚSCULAS vs minúsculas ya cubierto por toLowerCase;
  // también comparar la forma uppercase persistida.
  if (stored === toUpperCaseSafe(tutor.email).toLowerCase()) return true;

  const storedNorm = normalizePersonName(storedTutorValue);
  const tutorNameNorm = normalizePersonName(`${tutor.nombres} ${tutor.apellidos}`);

  if (!storedNorm || !tutorNameNorm) return false;

  // Si el valor almacenado es un email distinto, no hacer match por nombre
  if (looksLikeEmail(storedTutorValue) && stored !== email) return false;

  const parts = storedNorm.split(/\s+/).filter((p) => p.length > 2);
  if (parts.length === 0) return false;

  return parts.every((part) => tutorNameNorm.includes(part));
}

/** ¿El estudiante tiene asignado a este tutor (perfil `users.tutor_academico`)? */
export function studentAssignedToTutor(
  studentTutorField: string | null | undefined,
  tutor: Pick<Usuario, "uid" | "email" | "nombres" | "apellidos">,
): boolean {
  return matchesAuthenticatedTutor(studentTutorField, tutor);
}
