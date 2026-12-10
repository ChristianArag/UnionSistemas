/**
 * Domain types derived from esquema_formulario.json (F_AA_119_v4).
 * Keep in sync with shared/config and backend Pydantic models.
 */

import { calcularPeriodoAcademico } from "@/lib/academicPeriod";

type TipoEntidad = "PUBLICA" | "PRIVADA" | "ONG";
type TipoPractica = "LABORAL" | "SERVICIO_COMUNITARIO";
type TipoRelacionInstitucional =
  | "CONVENIO"
  | "PROYECTO_INVESTIGACION"
  | "PROYECTO_VINCULACION"
  | "NINGUNO";
type EvaluacionCualitativa =
  | "EXCELENTE"
  | "MUY_BUENA"
  | "SATISFACTORIA"
  | "DEFICIENTE";

interface FranjaHoraria {
  inicio: string; // HH:mm
  fin: string;
  /** @deprecated Preferir considera_hora_almuerzo + horas_almuerzo en Observaciones */
  almuerzo_inicio?: string;
  /** @deprecated Preferir considera_hora_almuerzo + horas_almuerzo en Observaciones */
  almuerzo_fin?: string;
}

export interface HorarioSemanal {
  lunes: FranjaHoraria[];
  martes: FranjaHoraria[];
  miercoles: FranjaHoraria[];
  jueves: FranjaHoraria[];
  viernes: FranjaHoraria[];
  sabado: FranjaHoraria[];
  domingo: FranjaHoraria[];
}

interface ActividadSeguimiento {
  actividad: string;
  fecha: string; // YYYY-MM-DD
  resultados_obtenidos: string;
}

interface FirmaActor {
  fecha_revision: string | null;
  estado_firma: boolean;
  nombre: string;
  identificacion: string;
}

interface FirmaComision {
  fecha_entrega: string | null;
  fecha_aprobacion: string | null;
  estado_firma: boolean;
  nombre: string;
  identificacion: string;
}

interface FirmaDecano {
  fecha_entrega?: string | null;
  fecha_registro_saew: string | null;
  estado_firma: boolean;
  nombre: string;
  identificacion: string;
}

export interface InformePracticas {
  metadatos_formulario: {
    tipo_documento: string;
    version: string;
    institucion: string;
    facultad: string;
    carrera: string;
    modalidad: string;
    periodo_academico?: string;
    semestre?: string;
  };
  fase_1_registro_estudiante: {
    entidad_receptora: {
      razon_social: string;
      ruc: string;
      direccion: string;
      correo_electronico: string;
      ciudad: string;
      telefono: string;
      celular: string;
      tipo_entidad: TipoEntidad | "";
      responsable_nombre: string;
      tutor_general?: string;
      tutor_especifico?: string;
    };
    datos_practicante: {
      nombres_apellidos: string;
      numero_identificacion: string;
      creditos_aprobados: number | null;
    };
    consentimiento_informacion: {
      acepta_declaracion_juramentada: boolean;
    };
    informacion_practicas: {
      tipo_practica: TipoPractica | "";
      campo_amplio: string;
      campo_especifico: string;
      tutor_academico_epn: string;
      relacion_institucional: {
        tipo?: TipoRelacionInstitucional | "";
        codigo: string | null;
        titulo: string | null;
        convenio_si?: string | null;
        convenio_no?: string | null;
        proyecto_investigacion_si?: string | null;
        proyecto_investigacion_no?: string | null;
        proyecto_investigacion_codigo?: string | null;
        proyecto_investigacion_titulo?: string | null;
        proyecto_vinculacion_si?: string | null;
        proyecto_vinculacion_no?: string | null;
        proyecto_vinculacion_codigo?: string | null;
        proyecto_vinculacion_titulo?: string | null;
      };
      asignaturas_mayor_utilidad: string;
    };
  };
  fase_2_entidad_receptora: {
    actividades_realizadas: {
      area_asignada: string;
      periodo: {
        fecha_inicio: string;
        fecha_terminacion: string;
      };
      horario_semanal: HorarioSemanal;
      total_horas_semanales: number | null;
      observaciones_horario: string;
      desglose_dias_festivos?: { horas_descontadas: number; notas: string[] } | null;
      numero_total_horas_practicas: number | null;
      /** Comisión EPN: descuenta duración de almuerzo del total de horas */
      considera_hora_almuerzo?: boolean | null;
      /** Alias persistido (misma semántica que considera_hora_almuerzo) */
      almuerzo_considera?: boolean | null;
      /** Duración del almuerzo en horas (solo si considera_hora_almuerzo = true) */
      horas_almuerzo?: number | null;
      /** Alias persistido (misma semántica que horas_almuerzo) */
      almuerzo_horas?: number | null;
      /** Días de la semana en que aplica la hora de almuerzo */
      dias_hora_almuerzo?: {
        lunes?: boolean;
        martes?: boolean;
        miercoles?: boolean;
        jueves?: boolean;
        viernes?: boolean;
        sabado?: boolean;
        domingo?: boolean;
      } | null;
      /** Comisión EPN: práctica remunerada (Sí/No como booleano) */
      practica_remunerada?: boolean | null;
      /** Monto mensual cuando practica_remunerada = true */
      valor_mensual_cancelado?: number | null;
      pasantia_pagada: {
        es_pagada?: boolean;
        es_pagada_si?: string | null;
        es_pagada_no?: string | null;
        valor_mensual: number | null;
      };
      descripcion_actividades: {
        principales_desarrolladas: string;
        habilidades_adquiridas: string;
      };
      seguimiento_tutor_epn: {
        realizado?: boolean;
        realizado_si?: string | null;
        realizado_no?: string | null;
        observaciones: string | null;
      };
      evaluacion_cualitativa: {
        asistencia_puntualidad?: EvaluacionCualitativa | "";
        asistencia_puntualidad_excelente?: string | null;
        asistencia_puntualidad_muy_buena?: string | null;
        asistencia_puntualidad_satisfactoria?: string | null;
        asistencia_puntualidad_deficiente?: string | null;

        desempeno?: EvaluacionCualitativa | "";
        desempeno_excelente?: string | null;
        desempeno_muy_buena?: string | null;
        desempeno_satisfactoria?: string | null;
        desempeno_deficiente?: string | null;

        motivacion?: EvaluacionCualitativa | "";
        motivacion_excelente?: string | null;
        motivacion_muy_buena?: string | null;
        motivacion_satisfactoria?: string | null;
        motivacion_deficiente?: string | null;

        conocimientos_destrezas?: EvaluacionCualitativa | "";
        conocimientos_destrezas_excelente?: string | null;
        conocimientos_destrezas_muy_buena?: string | null;
        conocimientos_destrezas_satisfactoria?: string | null;
        conocimientos_destrezas_deficiente?: string | null;
      };
    };
  };
  fase_3_tutor_academico: {
    seguimiento_y_evaluacion: {
      conformidad_plan: {
        conforme?: boolean;
        conforme_si?: string | null;
        conforme_no?: string | null;
        observaciones: string | null;
      };
      novedades_reportadas: string;
      registro_actividades_seguimiento: ActividadSeguimiento[];
      recomendaciones_finales: {
        recomienda_entidad_receptora?: boolean;
        recomienda_entidad_receptora_si?: string | null;
        recomienda_entidad_receptora_no?: string | null;
        aporta_perfil_egreso?: boolean;
        aporta_perfil_egreso_si?: string | null;
        aporta_perfil_egreso_no?: string | null;
        recomienda_aprobacion?: boolean;
        recomienda_aprobacion_si?: string | null;
        recomienda_aprobacion_no?: string | null;
        observaciones_acciones_mejora: string;
      };
    };
  };
  fase_4_comision_practicas: {
    recomendacion_comision: {
      avala_aprobacion?: boolean;
      avala_aprobacion_si?: string | null;
      avala_aprobacion_no?: string | null;
      observaciones: string | null;
    };
  };
  trazabilidad_firmas_y_aprobaciones: {
    tutor_academico: FirmaActor;
    entidad_receptora: FirmaActor;
    comision_practicas: FirmaComision;
    decano_director: FirmaDecano;
  };
}

export function createEmptyInforme(version = "F_AA_119_v4"): InformePracticas {
  const currentPeriod = calcularPeriodoAcademico();
  const emptyHorario = (): FranjaHoraria[] => [
    { inicio: "", fin: "" },
  ];
  return {
    metadatos_formulario: {
      tipo_documento: "INFORME DE PRÁCTICAS PREPROFESIONALES",
      version,
      institucion: "ESCUELA POLITÉCNICA NACIONAL",
      facultad: "FACULTAD DE INGENIERÍA DE SISTEMAS",
      carrera: "INGENIERÍA EN SISTEMAS",
      modalidad: "PRESENCIAL",
      periodo_academico: currentPeriod,
      semestre: currentPeriod,
    },
    fase_1_registro_estudiante: {
      entidad_receptora: {
        razon_social: "",
        ruc: "",
        direccion: "",
        correo_electronico: "",
        ciudad: "",
        telefono: "",
        celular: "",
        tipo_entidad: "",
        responsable_nombre: "",
      },
      datos_practicante: {
        nombres_apellidos: "",
        numero_identificacion: "",
        creditos_aprobados: null,
      },
      consentimiento_informacion: {
        acepta_declaracion_juramentada: false,
      },
      informacion_practicas: {
        tipo_practica: "",
        campo_amplio: "",
        campo_especifico: "",
        tutor_academico_epn: "",
        relacion_institucional: {
          tipo: "",
          codigo: null,
          titulo: null,
          convenio_si: "",
          convenio_no: "",
          proyecto_investigacion_si: "",
          proyecto_investigacion_no: "",
          proyecto_investigacion_codigo: "",
          proyecto_investigacion_titulo: "",
          proyecto_vinculacion_si: "",
          proyecto_vinculacion_no: "",
          proyecto_vinculacion_codigo: "",
          proyecto_vinculacion_titulo: "",
        },
        asignaturas_mayor_utilidad: "",
      },
    },
    fase_2_entidad_receptora: {
      actividades_realizadas: {
        area_asignada: "",
        periodo: { fecha_inicio: "", fecha_terminacion: "" },
        horario_semanal: {
          lunes: emptyHorario(),
          martes: emptyHorario(),
          miercoles: emptyHorario(),
          jueves: emptyHorario(),
          viernes: emptyHorario(),
          sabado: emptyHorario(),
          domingo: emptyHorario(),
        },
        total_horas_semanales: null,
        observaciones_horario: "",
        numero_total_horas_practicas: null,
        considera_hora_almuerzo: null,
        almuerzo_considera: null,
        horas_almuerzo: null,
        almuerzo_horas: null,
        dias_hora_almuerzo: {
          lunes: true,
          martes: true,
          miercoles: true,
          jueves: true,
          viernes: true,
          sabado: false,
          domingo: false,
        },
        practica_remunerada: null,
        valor_mensual_cancelado: null,
        pasantia_pagada: { es_pagada: false, es_pagada_si: "", es_pagada_no: "", valor_mensual: null },
        descripcion_actividades: {
          principales_desarrolladas: "",
          habilidades_adquiridas: "",
        },
        seguimiento_tutor_epn: { realizado: false, realizado_si: "", realizado_no: "", observaciones: null },
        evaluacion_cualitativa: {
          asistencia_puntualidad: "",
          asistencia_puntualidad_excelente: "",
          asistencia_puntualidad_muy_buena: "",
          asistencia_puntualidad_satisfactoria: "",
          asistencia_puntualidad_deficiente: "",

          desempeno: "",
          desempeno_excelente: "",
          desempeno_muy_buena: "",
          desempeno_satisfactoria: "",
          desempeno_deficiente: "",

          motivacion: "",
          motivacion_excelente: "",
          motivacion_muy_buena: "",
          motivacion_satisfactoria: "",
          motivacion_deficiente: "",

          conocimientos_destrezas: "",
          conocimientos_destrezas_excelente: "",
          conocimientos_destrezas_muy_buena: "",
          conocimientos_destrezas_satisfactoria: "",
          conocimientos_destrezas_deficiente: "",
        },
      },
    },
    fase_3_tutor_academico: {
      seguimiento_y_evaluacion: {
        conformidad_plan: { conforme: false, conforme_si: "", conforme_no: "", observaciones: null },
        novedades_reportadas: "",
        registro_actividades_seguimiento: [
          { actividad: "", fecha: "", resultados_obtenidos: "" },
          { actividad: "", fecha: "", resultados_obtenidos: "" },
        ],
        recomendaciones_finales: {
          recomienda_entidad_receptora: false,
          recomienda_entidad_receptora_si: "",
          recomienda_entidad_receptora_no: "",
          aporta_perfil_egreso: false,
          aporta_perfil_egreso_si: "",
          aporta_perfil_egreso_no: "",
          recomienda_aprobacion: false,
          recomienda_aprobacion_si: "",
          recomienda_aprobacion_no: "",
          observaciones_acciones_mejora: "",
        },
      },
    },
    fase_4_comision_practicas: {
      recomendacion_comision: {
        avala_aprobacion: false,
        avala_aprobacion_si: "",
        avala_aprobacion_no: "",
        observaciones: null,
      },
    },
    trazabilidad_firmas_y_aprobaciones: {
      tutor_academico: {
        fecha_revision: null,
        estado_firma: false,
        nombre: "",
        identificacion: "",
      },
      entidad_receptora: {
        fecha_revision: null,
        estado_firma: false,
        nombre: "",
        identificacion: "",
      },
      comision_practicas: {
        fecha_entrega: null,
        fecha_aprobacion: null,
        estado_firma: false,
        nombre: "",
        identificacion: "",
      },
      decano_director: {
        fecha_entrega: null,
        fecha_registro_saew: null,
        estado_firma: false,
        nombre: "",
        identificacion: "",
      },
    },
  };
}
