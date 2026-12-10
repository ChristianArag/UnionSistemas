import type { InformePracticas } from "@/types/informe";
import type { FormEstado, HistorialComentario } from "@/types/formDocument";

export type EstadoFormulario = FormEstado;

export interface FormularioHistorico {
  id?: string;
  version_plantilla: string;
  estado: EstadoFormulario;
  /**
   * Email del tutor (campo de primer nivel).
   * Usado por el dashboard: where("tutor_academico_epn", "==", email).
   */
  tutor_academico_epn?: string | null;
  estudiante_id?: string | null;
  estudiante_identificacion?: string | null;
  empresa?: string | null;
  horas?: number | null;
  comentarios_encargado?: string | null;
  historial_comentarios?: HistorialComentario[] | null;
  datos_estudiante?: DatosEstudianteResumen | null;
  datos: InformePracticas | Record<string, unknown>;
  creado_en?: string | null;
  actualizado_en?: string | null;
  creado_por?: string | null;
  migrado?: number | null;
  migrado_detalle?: string | null;
}

interface DatosEstudianteResumen {
  nombres?: string | null;
  apellidos?: string | null;
  cedula?: string | null;
  carrera?: string | null;
}

export function etiquetaEstado(estado: EstadoFormulario): string {
  const map: Record<EstadoFormulario, string> = {
    borrador: "En Trámite",
    en_revision: "En Revisión (Tutor)",
    devuelto_por_tutor: "Devuelto por Tutor",
    devuelto_por_secretaria: "Devuelto por Secretaría",
    en_revision_secretaria: "En Revisión (Secretaría)",
    aprobado: "Aprobado para Firma",
    aprobado_para_firmar: "Aprobado para Firma",
    finalizado: "FINALIZADO",
    rechazado: "No Aprobado",
  };
  return map[estado] ?? estado;
}

/**
 * Retorna las clases Tailwind de color de texto representativas para cada estado de trámite.
 * Diseñado para mostrar el estado en texto coloreado limpio, sin fondo ni contenedor de cuadro.
 */
export function colorTextoEstado(estado: EstadoFormulario): string {
  switch (estado) {
    case "borrador":
      return "text-amber-600";
    case "en_revision":
      return "text-blue-600";
    case "devuelto_por_tutor":
      return "text-orange-600";
    case "en_revision_secretaria":
      return "text-indigo-600";
    case "devuelto_por_secretaria":
      return "text-rose-600";
    case "aprobado":
    case "aprobado_para_firmar":
      return "text-emerald-600";
    case "finalizado":
      return "text-emerald-700";
    case "rechazado":
      return "text-red-600";
    default:
      return "text-slate-600";
  }
}

