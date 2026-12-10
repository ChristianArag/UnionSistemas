/**
 * Tipado estricto del documento en la colección `forms` (SDK cliente).
 * No confundir con `formularios_historico` (solo backend / Admin SDK).
 */

import type { InformePracticas } from "@/types/informe";
import { getByPath } from "@/lib/utils";

/** Estados del flujo de revisión (colección `forms`) */
export type FormEstado =
  | "borrador"
  | "en_revision"
  | "devuelto_por_tutor"
  | "devuelto_por_secretaria"
  | "en_revision_secretaria"
  | "aprobado"
  | "aprobado_para_firmar"
  | "finalizado"
  | "rechazado";

interface FormDatosEstudiante {
  nombres?: string | null;
  apellidos?: string | null;
  cedula?: string | null;
  carrera?: string | null;
}

export interface HistorialComentario {
  autor_rol: "tutor" | "secretaria" | "estudiante" | "sistema";
  autor_email?: string | null;
  autor_nombre?: string | null;
  comentario: string;
  accion: "devolver" | "aprobar" | "enviar" | "otro";
  estado_resultante: FormEstado;
  fecha: string; // ISO
}

/**
 * Documento de la colección `forms`.
 *
 * `tutor_academico_epn` es un campo de primer nivel (denormalizado) usado
 * para consultas: `where("tutor_academico_epn", "==", tutorEmail)`.
 */
export interface FormDocument {
  id: string;
  version_plantilla: string;
  estado: FormEstado;
  tutor_academico_epn: string | null;
  estudiante_id?: string | null;
  estudiante_identificacion?: string | null;
  empresa?: string | null;
  horas?: number | null;
  comentarios_encargado?: string | null;
  historial_comentarios?: HistorialComentario[] | null;
  datos_estudiante?: FormDatosEstudiante | null;
  datos: InformePracticas | Record<string, unknown>;
  creado_en?: unknown;
  actualizado_en?: unknown;
  creado_por?: string | null;
  origen_carga?: "flujo_normal" | "historico_pdf";
  migrado?: number | null;
  migrado_detalle?: string | null;
  pdf_hash?: string | null;
  pdf_base64?: string | null;
}

/** Etiquetas de UI para el dashboard del tutor */
export function etiquetaEstadoTutor(estado: FormEstado): string {
  const map: Record<FormEstado, string> = {
    borrador: "Borrador",
    en_revision: "Enviado a revisión",
    devuelto_por_tutor: "Devuelto por Tutor",
    devuelto_por_secretaria: "Devuelto por Secretaría",
    en_revision_secretaria: "En revisión Secretaría",
    aprobado: "Aprobado para Firma",
    aprobado_para_firmar: "Aprobado para Firma",
    finalizado: "Finalizado",
    rechazado: "Rechazado",
  };
  return map[estado] ?? estado;
}

export function normalizeTutorEmail(
  email: string | null | undefined,
): string | null {
  if (!email?.trim()) return null;
  return email.trim().toLowerCase();
}

export function extractNumeroIdentificacion(doc: FormDocument): string {
  if (doc.datos_estudiante?.cedula?.trim()) {
    return doc.datos_estudiante.cedula.trim();
  }
  if (doc.estudiante_identificacion?.trim()) {
    return doc.estudiante_identificacion.trim();
  }

  const cedula = getByPath(
    doc.datos,
    "fase_1_registro_estudiante.datos_practicante.numero_identificacion",
  );
  if (typeof cedula === "string" && cedula.trim()) return cedula.trim();
  return "—";
}

export function extractStudentNameUpper(doc: FormDocument): string {
  const fromResumen =
    `${doc.datos_estudiante?.nombres ?? ""} ${doc.datos_estudiante?.apellidos ?? ""}`.trim();
  if (fromResumen) return fromResumen.toUpperCase();

  const nombre = getByPath(
    doc.datos,
    "fase_1_registro_estudiante.datos_practicante.nombres_apellidos",
  );
  if (typeof nombre === "string" && nombre.trim()) {
    return nombre.trim().toUpperCase();
  }

  return (doc.estudiante_identificacion || "ESTUDIANTE").toUpperCase();
}

/** Tipo de práctica: LABORAL | SERVICIO_COMUNITARIO (y variantes). */
export function extractTipoPractica(doc: FormDocument): string {
  const raw = getByPath(
    doc.datos,
    "fase_1_registro_estudiante.informacion_practicas.tipo_practica",
  );
  if (typeof raw !== "string" || !raw.trim()) return "—";

  const upper = raw.trim().toUpperCase().replace(/\s+/g, "_");
  if (upper.includes("COMUNITAR") || upper.includes("COMUNIDAD")) {
    return "SERVICIO COMUNITARIO";
  }
  if (upper.includes("LABORAL")) return "LABORAL";
  return raw.trim().toUpperCase();
}

/** ¿El estudiante puede editar el informe en este estado? */
export function isStudentEditableEstado(estado: FormEstado): boolean {
  return (
    estado === "borrador" ||
    estado === "devuelto_por_tutor" ||
    estado === "devuelto_por_secretaria" ||
    estado === "rechazado"
  );
}
