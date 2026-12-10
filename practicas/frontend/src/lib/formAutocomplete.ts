/**
 * Autocompletado del Formulario F_AA_119 desde el perfil del estudiante.
 *
 * Inyecta campos readonly (nombres, cédula, carrera, créditos, tutor,
 * autoridades) y fuerza MAYÚSCULAS en todo texto autocompletado.
 */

import type { InformePracticas } from "@/types/informe";
import type { Usuario } from "@/types/user";
import { fullNameUpper, toUpperCaseSafe } from "@/lib/textFormat";

const AUTORIDADES_FIJAS = {
  comision: {
    nombre: "DRA. MYRIAM PEÑAFIEL",
    identificacion: "1705828711",
  },
  decano: {
    nombre: "DRA. ROSA NAVARRETE",
    identificacion: "1001303849",
  },
} as const;

const DEFAULT_TUTOR_INFO = {
  nombre: "ING. CARLOS EDUARDO ANDRADE MORALES",
  identificacion: "1712345678",
} as const;

function resolveTutorDetails(tutorInput?: string | null): {
  nombre: string;
  identificacion: string;
} {
  const clean = (tutorInput || "").trim().toUpperCase();
  if (
    !clean ||
    clean.includes("CARLOS.ANDRADE") ||
    clean.includes("CARLOS ANDRADE") ||
    clean.includes("ANDRADE")
  ) {
    return {
      nombre: DEFAULT_TUTOR_INFO.nombre,
      identificacion: DEFAULT_TUTOR_INFO.identificacion,
    };
  }
  return {
    nombre: clean,
    identificacion: DEFAULT_TUTOR_INFO.identificacion,
  };
}

/** Paths inyectados desde el perfil / autoridades: no editables. */
export const READONLY_PATHS = new Set<string>([
  "metadatos_formulario.institucion",
  "metadatos_formulario.version",
  "metadatos_formulario.tipo_documento",
  "metadatos_formulario.facultad",
  "metadatos_formulario.carrera",
  "fase_1_registro_estudiante.datos_practicante.nombres_apellidos",
  "fase_1_registro_estudiante.datos_practicante.numero_identificacion",
  "fase_1_registro_estudiante.datos_practicante.creditos_aprobados",
  "fase_1_registro_estudiante.informacion_practicas.tutor_academico_epn",
  "fase_2_entidad_receptora.actividades_realizadas.total_horas_semanales",
  "fase_2_entidad_receptora.actividades_realizadas.numero_total_horas_practicas",
  "trazabilidad_firmas_y_aprobaciones.comision_practicas.nombre",
  "trazabilidad_firmas_y_aprobaciones.comision_practicas.identificacion",
  "trazabilidad_firmas_y_aprobaciones.decano_director.nombre",
  "trazabilidad_firmas_y_aprobaciones.decano_director.identificacion",
]);

function resolveFacultad(facultad?: string | null, carrera?: string | null): string {
  const cleanFac = toUpperCaseSafe(facultad);
  if (cleanFac && cleanFac !== "UNDEFINED" && cleanFac !== "NULL") return cleanFac;

  const cleanCar = toUpperCaseSafe(carrera);
  if (cleanCar.includes("SISTEMAS") || cleanCar.includes("COMPUTACION") || cleanCar.includes("COMPUTACIÓN") || cleanCar.includes("SOFTWARE")) {
    return "FACULTAD DE INGENIERÍA DE SISTEMAS";
  }
  if (cleanCar.includes("ELECTRONICA") || cleanCar.includes("ELECTRÓNICA") || cleanCar.includes("AUTOMATIZACION") || cleanCar.includes("AUTOMATIZACIÓN")) {
    return "FACULTAD DE INGENIERÍA ELÉCTRICA Y ELECTRÓNICA";
  }
  if (cleanCar.includes("TECNOLOGIA") || cleanCar.includes("TECNOLOGÍA") || cleanCar.includes("ESFOT")) {
    return "ESCUELA DE FORMACIÓN DE TECNÓLOGOS (ESFOT)";
  }
  return "FACULTAD DE INGENIERÍA DE SISTEMAS";
}

/**
 * Inyecta datos del perfil del estudiante + autoridades fijas.
 * Todo texto autocompletado se fuerza a MAYÚSCULAS.
 */
export function mergeProfileIntoInforme(
  base: InformePracticas,
  user: Usuario,
): InformePracticas {
  const nombreCompleto = fullNameUpper(user.nombres, user.apellidos);
  const tutorAcademico = toUpperCaseSafe(user.tutor_academico);
  const tutorDetails = resolveTutorDetails(
    tutorAcademico ||
      base.fase_1_registro_estudiante?.informacion_practicas?.tutor_academico_epn,
  );
  const responsableNombre = toUpperCaseSafe(
    base.fase_1_registro_estudiante?.entidad_receptora?.responsable_nombre,
  );

  return {
    ...base,
    metadatos_formulario: {
      ...base.metadatos_formulario,
      carrera:
        toUpperCaseSafe(user.carrera) || base.metadatos_formulario.carrera || "(RRA20) SOFTWARE",
      facultad:
        resolveFacultad(user.facultad, user.carrera) || base.metadatos_formulario.facultad || "FACULTAD DE INGENIERIA DE SISTEMAS",
      modalidad:
        toUpperCaseSafe(base.metadatos_formulario.modalidad) || "PRESENCIAL",
    },
    fase_1_registro_estudiante: {
      ...base.fase_1_registro_estudiante,
      datos_practicante: {
        ...base.fase_1_registro_estudiante.datos_practicante,
        nombres_apellidos:
          nombreCompleto ||
          base.fase_1_registro_estudiante.datos_practicante.nombres_apellidos,
        numero_identificacion:
          toUpperCaseSafe(user.cedula) ||
          base.fase_1_registro_estudiante.datos_practicante
            .numero_identificacion,
        creditos_aprobados:
          user.creditos_aprobados ??
          base.fase_1_registro_estudiante.datos_practicante.creditos_aprobados,
      },
      informacion_practicas: {
        ...base.fase_1_registro_estudiante.informacion_practicas,
        tutor_academico_epn:
          tutorAcademico ||
          base.fase_1_registro_estudiante.informacion_practicas
            .tutor_academico_epn,
      },
    },
    trazabilidad_firmas_y_aprobaciones: {
      ...base.trazabilidad_firmas_y_aprobaciones,
      tutor_academico: {
        ...base.trazabilidad_firmas_y_aprobaciones.tutor_academico,
        nombre:
          base.trazabilidad_firmas_y_aprobaciones.tutor_academico.nombre ||
          tutorDetails.nombre,
        identificacion:
          base.trazabilidad_firmas_y_aprobaciones.tutor_academico.identificacion ||
          tutorDetails.identificacion,
      },
      entidad_receptora: {
        ...base.trazabilidad_firmas_y_aprobaciones.entidad_receptora,
        nombre:
          responsableNombre ||
          base.trazabilidad_firmas_y_aprobaciones.entidad_receptora.nombre,
      },
      comision_practicas: {
        ...base.trazabilidad_firmas_y_aprobaciones.comision_practicas,
        nombre: AUTORIDADES_FIJAS.comision.nombre,
        identificacion: AUTORIDADES_FIJAS.comision.identificacion,
      },
      decano_director: {
        ...base.trazabilidad_firmas_y_aprobaciones.decano_director,
        nombre: AUTORIDADES_FIJAS.decano.nombre,
        identificacion: AUTORIDADES_FIJAS.decano.identificacion,
      },
    },
  };
}
