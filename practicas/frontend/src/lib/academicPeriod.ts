/**
 * Utilidades para cálculo y detección del Período Académico de la EPN (Escuela Politécnica Nacional).
 * 
 * Regla Académica Oficial EPN:
 * - Primer Período Ordinario (Semestre A): Meses 3 a 9 (Marzo a Septiembre) -> YYYY-A (ej. 2026A).
 * - Segundo Período Ordinario (Semestre B): Meses 10 a 12 (Octubre a Diciembre) -> YYYY-B (ej. 2026B).
 * - Cierre del Ciclo B anterior: Meses 1 y 2 (Enero y Febrero) -> (YYYY-1)-B (ej. Enero 2026 -> 2025B).
 */

export function calcularPeriodoAcademico(
  fechaStrOrDate?: string | Date | null,
): string {
  let d: Date;
  if (!fechaStrOrDate) {
    d = new Date();
  } else if (fechaStrOrDate instanceof Date) {
    d = fechaStrOrDate;
  } else {
    d = new Date(fechaStrOrDate);
  }

  if (isNaN(d.getTime())) {
    d = new Date();
  }

  const year = d.getFullYear();
  const month = d.getMonth() + 1; // 1 a 12

  if (month >= 3 && month <= 9) {
    return `${year}A`;
  } else if (month >= 10) {
    return `${year}B`;
  } else {
    return `${year - 1}B`;
  }
}
