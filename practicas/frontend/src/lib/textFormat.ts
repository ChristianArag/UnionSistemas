/**
 * Utilidades de formato de texto para el formulario F_AA_119.
 *
 * REGLA ESTRICTA: todo texto autocompletado desde el perfil del usuario
 * debe persistirse en MAYÚSCULAS antes de guardarse en el estado local
 * o en la colección `forms` de Firestore.
 */

/** Convierte un valor a string en MAYÚSCULAS de forma segura. */
export function toUpperCaseSafe(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  return String(value).trim().toUpperCase();
}

/** Une partes de nombre y las normaliza a MAYÚSCULAS. */
export function fullNameUpper(
  nombres: string | null | undefined,
  apellidos: string | null | undefined,
): string {
  return toUpperCaseSafe(`${nombres ?? ""} ${apellidos ?? ""}`);
}

/** Detecta si un string parece un email. */
export function looksLikeEmail(value: string | null | undefined): boolean {
  if (!value) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/**
 * Quita títulos académicos (Ing., Dra., etc.) y normaliza a minúsculas
 * para comparaciones fuzzy de nombres.
 */
export function normalizePersonName(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/^(ing\.?|dr\.?|dra\.?|phd\.?|msc\.?|mgtr\.?|lic\.?)\s*/i, "")
    .replace(/[^a-z0-9\s@.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
