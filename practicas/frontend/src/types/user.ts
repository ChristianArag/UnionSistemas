export type RolUsuario = "estudiante" | "tutor" | "secretaria";

export interface Usuario {
  uid: string;
  email: string;
  nombres: string;
  apellidos: string;
  rol: RolUsuario;
  cedula?: string | null;
  carrera?: string | null;
  creditos_aprobados?: number | null;
  tutor_academico?: string | null;
  facultad?: string | null;
  sin_cuenta_auth?: boolean;
  es_historico?: boolean;
}

/** Indica si el rol tiene facultades de revisión/evaluación (no es estudiante). */
export function esRevisor(rol: RolUsuario): boolean {
  return rol === "tutor" || rol === "secretaria";
}

export function etiquetaRol(rol: RolUsuario): string {
  const map: Record<RolUsuario, string> = {
    estudiante: "ESTUDIANTE",
    tutor: "TUTOR ACADÉMICO",
    secretaria: "SECRETARÍA",
  };
  return map[rol] ?? String(rol).toUpperCase();
}
