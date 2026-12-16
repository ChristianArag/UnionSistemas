# -*- coding: utf-8 -*-
"""Siembra formularios institucionales F_AA_119_v4 de prueba en SQLite (RediseñoBD).

Crea registros completos en `Formulario` y `FormularioDetalle` respetando:
  - El esquema canónico RediseñoBD (`setup_sqlite_schema.sql` / `schema_unificado.sql`).
  - La estructura de campos de `shared/config/plantilla_F_AA_119_v4.json`.
  - Los convenios y proyectos DGIP sembrados en la BD compartida.
  - Múltiples estados de flujo (`borrador`, `en_revision`, `devuelto_por_tutor`,
    `en_revision_secretaria`, `aprobado_para_firmar`, `finalizado`) y modalidades
    (`LABORAL` y `SERVICIO_COMUNITARIO`) para que los paneles de Estudiante, Tutor,
    Secretaría, Reportes y KPIs de la Comisión tengan datos reales al levantar Docker.

Idempotencia:
  - Por defecto (`force=False`), solo siembra si la tabla `Formulario` no tiene
    registros activos (`EsEliminado = 0`), evitando duplicados o sobreescritura
    en reinicios de contenedores.
  - Con `--force` (`force=True`), inserta únicamente los `idFormulario` semilla
    que aún no existan (`INSERT OR IGNORE`).

Uso manual opcional:
  python scripts/seed_formularios.py
  python scripts/seed_formularios.py --db-file /database/union_sistemas.db --force
"""

from __future__ import annotations

import argparse
import json
import os
import sqlite3
import sys
from pathlib import Path
from typing import Any

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

BACKEND_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DB_PATH = BACKEND_ROOT.parent / "storage" / "database" / "epn_informes.db"

VERSION_PLANTILLA = "F_AA_119_v4"
TUTOR_EMAIL = "carlos.andrade@epn.edu.ec"
TUTOR_NOMBRE = "Carlos Eduardo Andrade Morales"
TUTOR_CEDULA = "1712345678"
SECRETARIA_EMAIL = "secretaria@epn.edu.ec"
SECRETARIA_NOMBRE = "Maria Elena Salazar Ortiz"
SECRETARIA_CEDULA = "1709876543"
DECANO_NOMBRE = "Dra. Myriam Peñafiel"
DECANO_CEDULA = "1705432198"


def _horario_estandar(horas_semana: int) -> tuple[dict[str, list[dict[str, str]]], str, int, dict[str, bool]]:
    """Genera un horario semanal coherente con `plantilla_F_AA_119_v4.json`."""
    if horas_semana >= 30:
        inicio, fin = "08:00", "15:00"
        almuerzo, horas_alm = "Sí", 1
        dias_alm = {
            "lunes": True,
            "martes": True,
            "miercoles": True,
            "jueves": True,
            "viernes": True,
        }
    else:
        inicio, fin = "08:00", "12:00"
        almuerzo, horas_alm = "No", 0
        dias_alm = {
            "lunes": False,
            "martes": False,
            "miercoles": False,
            "jueves": False,
            "viernes": False,
        }
    horario = {
        "lunes": [{"inicio": inicio, "fin": fin}],
        "martes": [{"inicio": inicio, "fin": fin}],
        "miercoles": [{"inicio": inicio, "fin": fin}],
        "jueves": [{"inicio": inicio, "fin": fin}],
        "viernes": [{"inicio": inicio, "fin": fin}],
        "sabado": [{"inicio": "", "fin": ""}],
        "domingo": [{"inicio": "", "fin": ""}],
    }
    return horario, almuerzo, horas_alm, dias_alm


def _build_datos_v4(spec: dict[str, Any], est: dict[str, Any]) -> dict[str, Any]:
    """Construye el payload JSON `Formulario.Datos` compatible 100% con F_AA_119_v4."""
    horario, considera_alm, horas_alm, dias_alm = _horario_estandar(spec["horas_semanales"])
    rel_tipo = spec["relacion_tipo"]  # "convenio" | "investigacion" | "vinculacion"
    estado = spec["estado"]
    incluir_fase3 = estado in (
        "en_revision_secretaria",
        "devuelto_por_tutor",
        "devuelto_por_secretaria",
        "aprobado_para_firmar",
        "aprobado",
        "finalizado",
    )
    incluir_fase4 = estado in ("aprobado_para_firmar", "aprobado", "finalizado")

    relacion_inst: dict[str, str] = {
        "convenio_si": "X" if rel_tipo == "convenio" else "",
        "convenio_no": "" if rel_tipo == "convenio" else "X",
        "proyecto_investigacion_si": "X" if rel_tipo == "investigacion" else "",
        "proyecto_investigacion_no": "" if rel_tipo == "investigacion" else "X",
        "proyecto_vinculacion_si": "X" if rel_tipo == "vinculacion" else "",
        "proyecto_vinculacion_no": "" if rel_tipo == "vinculacion" else "X",
        "codigo": spec["relacion_codigo"] if rel_tipo == "convenio" else "",
        "titulo": spec["relacion_titulo"] if rel_tipo == "convenio" else "",
        "proyecto_investigacion_codigo": spec["relacion_codigo"] if rel_tipo == "investigacion" else "",
        "proyecto_investigacion_titulo": spec["relacion_titulo"] if rel_tipo == "investigacion" else "",
        "proyecto_vinculacion_codigo": spec["relacion_codigo"] if rel_tipo == "vinculacion" else "",
        "proyecto_vinculacion_titulo": spec["relacion_titulo"] if rel_tipo == "vinculacion" else "",
    }

    fase3: dict[str, Any] = {
        "seguimiento_y_evaluacion": {
            "conformidad_plan": {
                "conforme_si": "X" if incluir_fase3 and estado != "devuelto_por_tutor" else "",
                "conforme_no": "X" if estado == "devuelto_por_tutor" else "",
                "observaciones": (
                    spec.get("obs_tutor", "El plan de trabajo se cumplió conforme a los objetivos académicos.")
                    if incluir_fase3
                    else ""
                ),
            },
            "novedades_reportadas": (
                "Sin novedades adversas durante el período de ejecución."
                if incluir_fase3 and estado != "devuelto_por_tutor"
                else (spec.get("obs_tutor", "") if estado == "devuelto_por_tutor" else "")
            ),
            "registro_actividades_seguimiento": (
                [
                    {
                        "actividad": "Reunión de inicio y validación del plan de actividades",
                        "fecha": spec["fecha_seg_1"],
                        "resultados_obtenidos": "Plan aprobado y alcance técnico definido con la entidad receptora.",
                    },
                    {
                        "actividad": "Evaluación de avance y revisión de entregables técnicos",
                        "fecha": spec["fecha_seg_2"],
                        "resultados_obtenidos": "Cumplimiento satisfactorio de hitos y bitácora de horas.",
                    },
                ]
                if incluir_fase3
                else [
                    {"actividad": "", "fecha": "", "resultados_obtenidos": ""},
                    {"actividad": "", "fecha": "", "resultados_obtenidos": ""},
                ]
            ),
            "recomendaciones_finales": {
                "recomienda_entidad_receptora_si": "X" if incluir_fase3 and estado != "devuelto_por_tutor" else "",
                "recomienda_entidad_receptora_no": "",
                "recomienda_entidad_receptora_observaciones": (
                    "Entidad receptora con adecuado acompañamiento técnico." if incluir_fase3 else ""
                ),
                "aporta_perfil_egreso_si": "X" if incluir_fase3 and estado != "devuelto_por_tutor" else "",
                "aporta_perfil_egreso_no": "",
                "aporta_perfil_egreso_observaciones": (
                    "Refuerza competencias de ingeniería y trabajo en equipo." if incluir_fase3 else ""
                ),
                "recomienda_aprobacion_si": "X" if incluir_fase3 and estado != "devuelto_por_tutor" else "",
                "recomienda_aprobacion_no": "X" if estado == "devuelto_por_tutor" else "",
                "recomienda_aprobacion_observaciones": (
                    "Se recomienda la aprobación de las horas declaradas."
                    if incluir_fase3 and estado != "devuelto_por_tutor"
                    else (spec.get("obs_tutor", "") if estado == "devuelto_por_tutor" else "")
                ),
                "observaciones_acciones_mejora": (
                    "Continuar fortaleciendo documentación técnica y pruebas automatizadas."
                    if incluir_fase3
                    else ""
                ),
            },
        }
    }

    fase4: dict[str, Any] = {
        "recomendacion_comision": {
            "avala_aprobacion_si": "X" if incluir_fase4 else "",
            "avala_aprobacion_no": "",
            "observaciones": (
                "La Comisión de Prácticas Preprofesionales avala la aprobación del informe F_AA_119."
                if incluir_fase4
                else ""
            ),
        }
    }

    trazabilidad: dict[str, Any] = {
        "tutor_academico": {
            "fecha_revision": spec["fecha_seg_2"] if incluir_fase3 else "",
            "nombre": TUTOR_NOMBRE if incluir_fase3 else "",
            "identificacion": TUTOR_CEDULA if incluir_fase3 else "",
        },
        "entidad_receptora": {
            "fecha_revision": spec["fecha_terminacion"] if estado != "borrador" else "",
            "nombre": spec["responsable_nombre"] if estado != "borrador" else "",
            "identificacion": spec["responsable_cedula"] if estado != "borrador" else "",
        },
        "comision_practicas": {
            "fecha_entrega": spec["fecha_seg_2"] if incluir_fase4 else "",
            "fecha_aprobacion": spec["fecha_aprobacion"] if incluir_fase4 else "",
            "nombre": SECRETARIA_NOMBRE if incluir_fase4 else "",
            "identificacion": SECRETARIA_CEDULA if incluir_fase4 else "",
        },
        "decano_director": {
            "fecha_entrega": spec["fecha_aprobacion"] if estado == "finalizado" else "",
            "fecha_registro_saew": spec["fecha_saew"] if estado == "finalizado" else "",
            "nombre": DECANO_NOMBRE if estado == "finalizado" else "",
            "identificacion": DECANO_CEDULA if estado == "finalizado" else "",
        },
    }

    return {
        "metadatos_formulario": {
            "facultad": est["facultad"],
            "carrera": est["carrera"],
            "modalidad": spec["modalidad"],
            "periodo_academico": spec["periodo"],
            "origen_vacante": spec["origen_vacante"],
        },
        "fase_1_registro_estudiante": {
            "entidad_receptora": {
                "razon_social": spec["empresa"],
                "ruc": spec["ruc"],
                "direccion": spec["direccion"],
                "correo_electronico": spec["correo_entidad"],
                "ciudad": spec["ciudad"],
                "telefono": spec["telefono"],
                "celular": spec["celular"],
                "tipo_entidad": spec["tipo_entidad"],
                "responsable_nombre": spec["responsable_nombre"],
            },
            "datos_practicante": {
                "nombres_apellidos": f"{est['nombres']} {est['apellidos']}".strip(),
                "numero_identificacion": est["cedula"],
                "creditos_aprobados": est["creditos"],
            },
            "informacion_practicas": {
                "tipo_practica": spec["tipo_practica"],
                "campo_amplio": "TECNOLOGIAS DE LA INFORMACION Y LA COMUNICACIÓN (TIC)",
                "campo_especifico": "Tecnologías de la información y la comunicación (TIC)",
                "tutor_academico_epn": TUTOR_EMAIL.upper(),
                "origen_vacante": spec["origen_vacante"],
                "relacion_institucional": relacion_inst,
                "asignaturas_mayor_utilidad": spec["asignaturas"],
            },
        },
        "fase_2_entidad_receptora": {
            "actividades_realizadas": {
                "area_asignada": spec["area_asignada"],
                "periodo": {
                    "fecha_inicio": spec["fecha_inicio"],
                    "fecha_terminacion": spec["fecha_terminacion"],
                },
                "horario_semanal": horario,
                "total_horas_semanales": spec["horas_semanales"],
                "considera_hora_almuerzo": considera_alm,
                "horas_almuerzo": horas_alm,
                "dias_hora_almuerzo": dias_alm,
                "practica_remunerada": "Sí" if spec["remunerada"] else "No",
                "valor_mensual_cancelado": spec["valor_mensual"] if spec["remunerada"] else 0,
                "observaciones_horario": (
                    f"Jornada {spec['modalidad'].lower()} de lunes a viernes."
                ),
                "numero_total_horas_practicas": spec["total_horas"],
                "descripcion_actividades": {
                    "principales_desarrolladas": spec["actividades"],
                    "habilidades_adquiridas": spec["habilidades"],
                },
                "seguimiento_tutor_epn": {
                    "realizado_si": "X" if incluir_fase3 else "",
                    "realizado_no": "" if incluir_fase3 else "X",
                    "observaciones": (
                        "Seguimiento académico realizado mediante sesiones virtuales y revisión de entregables."
                        if incluir_fase3
                        else ""
                    ),
                },
                "evaluacion_cualitativa": {
                    "asistencia_puntualidad_excelente": "X",
                    "asistencia_puntualidad_muy_buena": "",
                    "asistencia_puntualidad_satisfactoria": "",
                    "asistencia_puntualidad_deficiente": "",
                    "desempeno_excelente": "X",
                    "desempeno_muy_buena": "",
                    "desempeno_satisfactoria": "",
                    "desempeno_deficiente": "",
                    "motivacion_excelente": "X",
                    "motivacion_muy_buena": "",
                    "motivacion_satisfactoria": "",
                    "motivacion_deficiente": "",
                    "conocimientos_destrezas_excelente": "",
                    "conocimientos_destrezas_muy_buena": "X",
                    "conocimientos_destrezas_satisfactoria": "",
                    "conocimientos_destrezas_deficiente": "",
                },
            }
        },
        "fase_3_tutor_academico": fase3,
        "fase_4_comision_practicas": fase4,
        "trazabilidad_firmas_y_aprobaciones": trazabilidad,
    }


FORMULARIOS_SEED: list[dict[str, Any]] = [
    {
        "id": "FORM-SEED-001",
        "email_estudiante": "estudiante@demo.com",
        "fallback_email": "genesis.vasconez@epn.edu.ec",
        "estado": "finalizado",
        "periodo": "2025B",
        "modalidad": "PRESENCIAL",
        "tipo_practica": "LABORAL",
        "origen_vacante": "Convocatoria CPP",
        "empresa": "Tech Solutions S.A.",
        "ruc": "1791234567001",
        "direccion": "Av. Amazonas N34-210 y Naciones Unidas",
        "correo_entidad": "talento@techsolutions.ec",
        "ciudad": "Quito",
        "telefono": "022456789",
        "celular": "0991234567",
        "tipo_entidad": "PRIVADA",
        "responsable_nombre": "Ing. Roberto Paredes",
        "responsable_cedula": "1714567890",
        "relacion_tipo": "convenio",
        "relacion_codigo": "CONV-2026-001",
        "relacion_titulo": "Tech Solutions S.A. - Convenio Marco de Cooperación",
        "area_asignada": "Ingeniería de Software y Desarrollo Web",
        "fecha_inicio": "2025-10-06",
        "fecha_terminacion": "2025-12-12",
        "fecha_seg_1": "2025-10-24",
        "fecha_seg_2": "2025-12-05",
        "fecha_aprobacion": "2025-12-16",
        "fecha_saew": "2025-12-19",
        "creado_en": "2025-10-08 09:15:00",
        "modificado_en": "2025-12-19 16:30:00",
        "horas_semanales": 30,
        "total_horas": 240,
        "remunerada": True,
        "valor_mensual": 450,
        "asignaturas": "Aplicaciones Web, Fundamentos de Bases de Datos, Ingeniería de Software y Requerimientos",
        "actividades": "Desarrollo de microservicios REST con Python y FastAPI, integración de interfaces React y despliegue con Docker.",
        "habilidades": "Python, FastAPI, React, PostgreSQL, Docker, Git, Scrum",
        "palabras_claves": "Python, FastAPI, React, PostgreSQL, Docker",
        "historial": [
            {
                "autor_rol": "tutor",
                "autor_email": TUTOR_EMAIL,
                "autor_nombre": TUTOR_NOMBRE,
                "comentario": "Informe técnico completo y evidencias verificadas. Se remite a Secretaría.",
                "accion": "aprobar",
                "estado_resultante": "en_revision_secretaria",
                "fecha": "2025-12-14T14:20:00Z",
            },
            {
                "autor_rol": "secretaria",
                "autor_email": SECRETARIA_EMAIL,
                "autor_nombre": SECRETARIA_NOMBRE,
                "comentario": "Aprobado por la Comisión de Prácticas y registrado en SAEW.",
                "accion": "finalizar",
                "estado_resultante": "finalizado",
                "fecha": "2025-12-19T16:30:00Z",
            },
        ],
    },
    {
        "id": "FORM-SEED-002",
        "email_estudiante": "estudiante@demo.com",
        "fallback_email": "genesis.vasconez@epn.edu.ec",
        "estado": "borrador",
        "periodo": "2026A",
        "modalidad": "SEMIPRESENCIAL",
        "tipo_practica": "SERVICIO_COMUNITARIO",
        "origen_vacante": "Autogestión",
        "empresa": "GAD Parroquial de Nayón",
        "ruc": "1768012340001",
        "direccion": "Calle Sucre y Quito, Parque Central de Nayón",
        "correo_entidad": "vinculacion@nayon.gob.ec",
        "ciudad": "Quito",
        "telefono": "022884120",
        "celular": "0987654321",
        "tipo_entidad": "PUBLICA",
        "responsable_nombre": "Lic. Patricia Morales",
        "responsable_cedula": "1711223344",
        "relacion_tipo": "vinculacion",
        "relacion_codigo": "PV-2025-001",
        "relacion_titulo": "Transformación Digital y Alfabetización Tecnológica para Comunidades Rurales",
        "area_asignada": "Capacitación Digital y Soporte Comunitario",
        "fecha_inicio": "2026-04-06",
        "fecha_terminacion": "2026-05-29",
        "fecha_seg_1": "",
        "fecha_seg_2": "",
        "fecha_aprobacion": "",
        "fecha_saew": "",
        "creado_en": "2026-04-10 10:00:00",
        "modificado_en": "2026-04-12 11:20:00",
        "horas_semanales": 20,
        "total_horas": 96,
        "remunerada": False,
        "valor_mensual": 0,
        "asignaturas": "Prácticas de Servicio Comunitario, Aplicaciones Web, Sistemas Operativos",
        "actividades": "Talleres de alfabetización digital y configuración de portal informativo comunitario.",
        "habilidades": "Aplicaciones Web, Linux, Scrum, Bases de Datos",
        "palabras_claves": "Servicio Comunitario, Alfabetización Digital, Linux, Web",
        "historial": [],
    },
    {
        "id": "FORM-SEED-003",
        "email_estudiante": "genesis.vasconez@epn.edu.ec",
        "estado": "finalizado",
        "periodo": "2025B",
        "modalidad": "PRESENCIAL",
        "tipo_practica": "LABORAL",
        "origen_vacante": "Convocatoria CPP",
        "empresa": "Banco Pichincha C.A.",
        "ruc": "1790010937001",
        "direccion": "Av. Amazonas 4560 y Pereira",
        "correo_entidad": "pasantias@pichincha.com",
        "ciudad": "Quito",
        "telefono": "022999999",
        "celular": "0992345678",
        "tipo_entidad": "PRIVADA",
        "responsable_nombre": "Ing. Andrés Villacís",
        "responsable_cedula": "1715566778",
        "relacion_tipo": "convenio",
        "relacion_codigo": "CONV-2026-002",
        "relacion_titulo": "Banco Pichincha C.A. - Convenio de Prácticas Preprofesionales",
        "area_asignada": "Arquitectura de Canales Digitales",
        "fecha_inicio": "2025-10-01",
        "fecha_terminacion": "2025-12-05",
        "fecha_seg_1": "2025-10-20",
        "fecha_seg_2": "2025-11-28",
        "fecha_aprobacion": "2025-12-11",
        "fecha_saew": "2025-12-15",
        "creado_en": "2025-10-03 08:45:00",
        "modificado_en": "2025-12-15 15:10:00",
        "horas_semanales": 30,
        "total_horas": 240,
        "remunerada": True,
        "valor_mensual": 470,
        "asignaturas": "Ingeniería de Software y Requerimientos, Fundamentos de Bases de Datos, Calidad de Software",
        "actividades": "Implementación de servicios backend en Java Spring Boot, consultas SQL en Oracle y automatización de pruebas QA.",
        "habilidades": "Java, Spring Boot, Oracle, SQL, CI/CD, QA, Seguridad",
        "palabras_claves": "Java, Spring Boot, Oracle, SQL, QA, Seguridad",
        "historial": [
            {
                "autor_rol": "tutor",
                "autor_email": TUTOR_EMAIL,
                "autor_nombre": TUTOR_NOMBRE,
                "comentario": "Excelente desempeño en el área de canales digitales. Aprobado por tutoría.",
                "accion": "aprobar",
                "estado_resultante": "en_revision_secretaria",
                "fecha": "2025-12-08T10:15:00Z",
            },
            {
                "autor_rol": "secretaria",
                "autor_email": SECRETARIA_EMAIL,
                "autor_nombre": SECRETARIA_NOMBRE,
                "comentario": "Expediente completo y registrado en SAEW.",
                "accion": "finalizar",
                "estado_resultante": "finalizado",
                "fecha": "2025-12-15T15:10:00Z",
            },
        ],
    },
    {
        "id": "FORM-SEED-004",
        "email_estudiante": "genesis.vasconez@epn.edu.ec",
        "estado": "en_revision",
        "periodo": "2026A",
        "modalidad": "SEMIPRESENCIAL",
        "tipo_practica": "SERVICIO_COMUNITARIO",
        "origen_vacante": "Convocatoria CPP",
        "empresa": "Cámara de Pequeños Industriales de Pichincha",
        "ruc": "1790456123001",
        "direccion": "Av. Amazonas y República, Edificio Las Cámaras",
        "correo_entidad": "proyectos@capeipi.org.ec",
        "ciudad": "Quito",
        "telefono": "022443322",
        "celular": "0993456789",
        "tipo_entidad": "ONG",
        "responsable_nombre": "Ing. Gabriel Baquero",
        "responsable_cedula": "1713344556",
        "relacion_tipo": "vinculacion",
        "relacion_codigo": "PV-2025-002",
        "relacion_titulo": "Desarrollo de Sistemas Web para PyMEs de la Provincia de Pichincha",
        "area_asignada": "Desarrollo de Soluciones Web para PyMEs",
        "fecha_inicio": "2026-03-16",
        "fecha_terminacion": "2026-05-08",
        "fecha_seg_1": "",
        "fecha_seg_2": "",
        "fecha_aprobacion": "",
        "fecha_saew": "",
        "creado_en": "2026-03-18 11:00:00",
        "modificado_en": "2026-05-10 09:30:00",
        "horas_semanales": 20,
        "total_horas": 96,
        "remunerada": False,
        "valor_mensual": 0,
        "asignaturas": "Aplicaciones Web, Fundamentos de Bases de Datos, Prácticas de Servicio Comunitario",
        "actividades": "Construcción de catálogo web de inventario y facturación básica para emprendimientos locales.",
        "habilidades": "TypeScript, Next.js, React, PostgreSQL, Git",
        "palabras_claves": "TypeScript, Next.js, PostgreSQL, PyMEs",
        "historial": [],
    },
    {
        "id": "FORM-SEED-005",
        "email_estudiante": "miguel.torres@epn.edu.ec",
        "estado": "finalizado",
        "periodo": "2025B",
        "modalidad": "EN_LINEA",
        "tipo_practica": "LABORAL",
        "origen_vacante": "Autogestión",
        "empresa": "Kruger Corp",
        "ruc": "1791287654001",
        "direccion": "Av. González Suárez N27-142 y San Ignacio",
        "correo_entidad": "talento@krugercorp.com",
        "ciudad": "Quito",
        "telefono": "023829100",
        "celular": "0994567890",
        "tipo_entidad": "PRIVADA",
        "responsable_nombre": "Ing. Sofía Benítez",
        "responsable_cedula": "1716677889",
        "relacion_tipo": "convenio",
        "relacion_codigo": "CONV-2026-005",
        "relacion_titulo": "Kruger Corp - Convenio de Innovación y Desarrollo Tecnológico",
        "area_asignada": "Innovación, Cloud e Inteligencia Artificial",
        "fecha_inicio": "2025-10-13",
        "fecha_terminacion": "2025-12-19",
        "fecha_seg_1": "2025-10-31",
        "fecha_seg_2": "2025-12-12",
        "fecha_aprobacion": "2025-12-22",
        "fecha_saew": "2025-12-26",
        "creado_en": "2025-10-15 14:00:00",
        "modificado_en": "2025-12-26 11:00:00",
        "horas_semanales": 30,
        "total_horas": 240,
        "remunerada": True,
        "valor_mensual": 500,
        "asignaturas": "Inteligencia Artificial, Estructura de Datos y Algoritmos I, Arquitectura de Software",
        "actividades": "Entrenamiento de modelos de Machine Learning en Python, contenerización en Docker y despliegue en AWS.",
        "habilidades": "Python, Machine Learning, Docker, AWS, Kubernetes, DevOps",
        "palabras_claves": "Python, Machine Learning, Docker, AWS, Kubernetes",
        "historial": [
            {
                "autor_rol": "tutor",
                "autor_email": TUTOR_EMAIL,
                "autor_nombre": TUTOR_NOMBRE,
                "comentario": "Cumple con creces los objetivos técnicos y el cronograma planteado.",
                "accion": "aprobar",
                "estado_resultante": "en_revision_secretaria",
                "fecha": "2025-12-20T16:00:00Z",
            },
            {
                "autor_rol": "secretaria",
                "autor_email": SECRETARIA_EMAIL,
                "autor_nombre": SECRETARIA_NOMBRE,
                "comentario": "Trámite finalizado y validado por Comisión.",
                "accion": "finalizar",
                "estado_resultante": "finalizado",
                "fecha": "2025-12-26T11:00:00Z",
            },
        ],
    },
    {
        "id": "FORM-SEED-006",
        "email_estudiante": "miguel.torres@epn.edu.ec",
        "estado": "en_revision_secretaria",
        "periodo": "2026A",
        "modalidad": "PRESENCIAL",
        "tipo_practica": "LABORAL",
        "origen_vacante": "Convocatoria CPP",
        "empresa": "Corporación Favorita C.A.",
        "ruc": "1790016919001",
        "direccion": "Av. General Enríquez Km 4.5, Sangolquí",
        "correo_entidad": "practicas@favorita.com",
        "ciudad": "Quito",
        "telefono": "022996500",
        "celular": "0995678901",
        "tipo_entidad": "PRIVADA",
        "responsable_nombre": "Ing. Javier Cevallos",
        "responsable_cedula": "1717788990",
        "relacion_tipo": "convenio",
        "relacion_codigo": "CONV-2026-003",
        "relacion_titulo": "Corporación Favorita C.A. - Convenio Interinstitucional",
        "area_asignada": "Analítica de Datos y Business Intelligence",
        "fecha_inicio": "2026-03-09",
        "fecha_terminacion": "2026-05-15",
        "fecha_seg_1": "2026-03-27",
        "fecha_seg_2": "2026-05-08",
        "fecha_aprobacion": "",
        "fecha_saew": "",
        "creado_en": "2026-03-11 09:00:00",
        "modificado_en": "2026-05-18 10:45:00",
        "horas_semanales": 30,
        "total_horas": 240,
        "remunerada": True,
        "valor_mensual": 460,
        "asignaturas": "Fundamentos de Bases de Datos, Ciencia de Datos, Programación II",
        "actividades": "Diseño de tableros gerenciales en Power BI, procesos ETL en Python y consultas analíticas en SQL Server.",
        "habilidades": "Power BI, SQL Server, Python, Data Science, Excel",
        "palabras_claves": "Power BI, SQL Server, Python, Data Science",
        "historial": [
            {
                "autor_rol": "tutor",
                "autor_email": TUTOR_EMAIL,
                "autor_nombre": TUTOR_NOMBRE,
                "comentario": "Revisión académica aprobada. Pendiente validación final de Secretaría.",
                "accion": "aprobar",
                "estado_resultante": "en_revision_secretaria",
                "fecha": "2026-05-18T10:45:00Z",
            }
        ],
    },
    {
        "id": "FORM-SEED-007",
        "email_estudiante": "valeria.mora@epn.edu.ec",
        "estado": "finalizado",
        "periodo": "2025B",
        "modalidad": "SEMIPRESENCIAL",
        "tipo_practica": "SERVICIO_COMUNITARIO",
        "origen_vacante": "Convocatoria CPP",
        "empresa": "Secretaría de Gestión de Riesgos — Zona 9",
        "ruc": "1768154320001",
        "direccion": "Av. 10 de Agosto y Patria",
        "correo_entidad": "proyectos.z9@gestionderiesgos.gob.ec",
        "ciudad": "Quito",
        "telefono": "022554411",
        "celular": "0996789012",
        "tipo_entidad": "PUBLICA",
        "responsable_nombre": "Dra. Myriam Peñafiel",
        "responsable_cedula": "1705432198",
        "relacion_tipo": "vinculacion",
        "relacion_codigo": "PV-2025-003",
        "relacion_titulo": "Plataforma de Gestión de Riesgos Ambientales en Sectores Vulnerables",
        "area_asignada": "Monitoreo Geoespacial y Alertas Tempranas",
        "fecha_inicio": "2025-10-20",
        "fecha_terminacion": "2025-12-05",
        "fecha_seg_1": "2025-11-05",
        "fecha_seg_2": "2025-12-01",
        "fecha_aprobacion": "2025-12-09",
        "fecha_saew": "2025-12-12",
        "creado_en": "2025-10-21 10:30:00",
        "modificado_en": "2025-12-12 17:00:00",
        "horas_semanales": 20,
        "total_horas": 96,
        "remunerada": False,
        "valor_mensual": 0,
        "asignaturas": "Prácticas de Servicio Comunitario, Fundamentos de Bases de Datos, Aplicaciones Web",
        "actividades": "Desarrollo de visor web de incidencias ambientales y reportes automatizados para líderes barriales.",
        "habilidades": "Python, IA, Bases de Datos, React, Git",
        "palabras_claves": "Servicio Comunitario, Riesgos Ambientales, Python, React",
        "historial": [
            {
                "autor_rol": "tutor",
                "autor_email": TUTOR_EMAIL,
                "autor_nombre": TUTOR_NOMBRE,
                "comentario": "Aporte destacado al proyecto de vinculación comunitaria.",
                "accion": "aprobar",
                "estado_resultante": "en_revision_secretaria",
                "fecha": "2025-12-06T12:00:00Z",
            },
            {
                "autor_rol": "secretaria",
                "autor_email": SECRETARIA_EMAIL,
                "autor_nombre": SECRETARIA_NOMBRE,
                "comentario": "Aprobado por Comisión y registrado en SAEW.",
                "accion": "finalizar",
                "estado_resultante": "finalizado",
                "fecha": "2025-12-12T17:00:00Z",
            },
        ],
    },
    {
        "id": "FORM-SEED-008",
        "email_estudiante": "valeria.mora@epn.edu.ec",
        "estado": "devuelto_por_tutor",
        "periodo": "2026A",
        "modalidad": "PRESENCIAL",
        "tipo_practica": "LABORAL",
        "origen_vacante": "Autogestión",
        "empresa": "Laboratorio de Ciberseguridad EPN — FIS",
        "ruc": "1760005620001",
        "direccion": "Av. Ladrón de Guevara E11-253, Campus Politécnico",
        "correo_entidad": "lab.ciberseguridad@epn.edu.ec",
        "ciudad": "Quito",
        "telefono": "022976300",
        "celular": "0997890123",
        "tipo_entidad": "PUBLICA",
        "responsable_nombre": "Dr. Marco Santórum",
        "responsable_cedula": "1708899001",
        "relacion_tipo": "investigacion",
        "relacion_codigo": "PI-2025-002",
        "relacion_titulo": "Modelos de Ciberseguridad y Criptografía para Infraestructuras Críticas",
        "area_asignada": "Investigación en Seguridad Informática",
        "fecha_inicio": "2026-03-16",
        "fecha_terminacion": "2026-05-15",
        "fecha_seg_1": "2026-04-03",
        "fecha_seg_2": "2026-05-08",
        "fecha_aprobacion": "",
        "fecha_saew": "",
        "creado_en": "2026-03-19 08:30:00",
        "modificado_en": "2026-05-12 13:15:00",
        "horas_semanales": 20,
        "total_horas": 160,
        "remunerada": False,
        "valor_mensual": 0,
        "asignaturas": "Seguridad, Redes, Sistemas Operativos, Programación II",
        "actividades": "Pruebas de penetración controladas, análisis de tráfico TCP/IP y endurecimiento de servidores Linux.",
        "habilidades": "Ciberseguridad, Redes, Linux, Python, TCP/IP",
        "palabras_claves": "Ciberseguridad, Redes, Linux, Python",
        "obs_tutor": "Por favor detallar con mayor precisión el desglose de horas por entregable en la Fase 2 antes de reenviar.",
        "comentarios_encargado": "Por favor detallar con mayor precisión el desglose de horas por entregable en la Fase 2 antes de reenviar.",
        "historial": [
            {
                "autor_rol": "tutor",
                "autor_email": TUTOR_EMAIL,
                "autor_nombre": TUTOR_NOMBRE,
                "comentario": "Por favor detallar con mayor precisión el desglose de horas por entregable en la Fase 2 antes de reenviar.",
                "accion": "devolver",
                "estado_resultante": "devuelto_por_tutor",
                "fecha": "2026-05-12T13:15:00Z",
            }
        ],
    },
    {
        "id": "FORM-SEED-009",
        "email_estudiante": "diana.mora@epn.edu.ec",
        "estado": "finalizado",
        "periodo": "2025B",
        "modalidad": "PRESENCIAL",
        "tipo_practica": "LABORAL",
        "origen_vacante": "Convocatoria CPP",
        "empresa": "EPMAPS - Empresa Pública Metropolitana de Agua Potable",
        "ruc": "1768154260001",
        "direccion": "Av. Mariana de Jesús entre Italia y Alemania",
        "correo_entidad": "talento.humano@aguaquito.gob.ec",
        "ciudad": "Quito",
        "telefono": "022994400",
        "celular": "0998901234",
        "tipo_entidad": "PUBLICA",
        "responsable_nombre": "Ing. Fernando Espinoza",
        "responsable_cedula": "1712233445",
        "relacion_tipo": "convenio",
        "relacion_codigo": "CONV-2026-004",
        "relacion_titulo": "EPMAPS - Empresa Pública Metropolitana de Agua Potable",
        "area_asignada": "Telemetría y Automatización Industrial",
        "fecha_inicio": "2025-10-06",
        "fecha_terminacion": "2025-12-12",
        "fecha_seg_1": "2025-10-27",
        "fecha_seg_2": "2025-12-04",
        "fecha_aprobacion": "2025-12-15",
        "fecha_saew": "2025-12-18",
        "creado_en": "2025-10-07 09:00:00",
        "modificado_en": "2025-12-18 14:40:00",
        "horas_semanales": 30,
        "total_horas": 240,
        "remunerada": False,
        "valor_mensual": 0,
        "asignaturas": "Sistemas Embebidos, Automatización, Redes",
        "actividades": "Mantenimiento de nodos IoT de monitoreo hídrico, programación de microcontroladores en C++ y diagnóstico de enlaces.",
        "habilidades": "IoT, Sistemas Embebidos, C++, Automatización, Redes",
        "palabras_claves": "IoT, Sistemas Embebidos, C++, Automatización",
        "historial": [
            {
                "autor_rol": "tutor",
                "autor_email": TUTOR_EMAIL,
                "autor_nombre": TUTOR_NOMBRE,
                "comentario": "Informe conforme con los requisitos técnicos de la carrera.",
                "accion": "aprobar",
                "estado_resultante": "en_revision_secretaria",
                "fecha": "2025-12-13T11:30:00Z",
            },
            {
                "autor_rol": "secretaria",
                "autor_email": SECRETARIA_EMAIL,
                "autor_nombre": SECRETARIA_NOMBRE,
                "comentario": "Aprobado por Comisión y registrado en SAEW.",
                "accion": "finalizar",
                "estado_resultante": "finalizado",
                "fecha": "2025-12-18T14:40:00Z",
            },
        ],
    },
    {
        "id": "FORM-SEED-010",
        "email_estudiante": "diana.mora@epn.edu.ec",
        "estado": "aprobado_para_firmar",
        "periodo": "2026A",
        "modalidad": "DUAL",
        "tipo_practica": "LABORAL",
        "origen_vacante": "Convocatoria CPP",
        "empresa": "Centro de Investigación en Eficiencia Energética EPN",
        "ruc": "1760005620001",
        "direccion": "Av. Ladrón de Guevara E11-253, Edificio Ingeniería Eléctrica",
        "correo_entidad": "energia.iot@epn.edu.ec",
        "ciudad": "Quito",
        "telefono": "022976310",
        "celular": "0999012345",
        "tipo_entidad": "PUBLICA",
        "responsable_nombre": "Ing. Carlos Andrade",
        "responsable_cedula": TUTOR_CEDULA,
        "relacion_tipo": "investigacion",
        "relacion_codigo": "PI-2025-003",
        "relacion_titulo": "Optimización Energética mediante Internet de las Cosas (IoT)",
        "area_asignada": "Sensores Inteligentes y Analítica Energética",
        "fecha_inicio": "2026-03-02",
        "fecha_terminacion": "2026-04-30",
        "fecha_seg_1": "2026-03-20",
        "fecha_seg_2": "2026-04-24",
        "fecha_aprobacion": "2026-05-05",
        "fecha_saew": "",
        "creado_en": "2026-03-04 08:20:00",
        "modificado_en": "2026-05-05 16:00:00",
        "horas_semanales": 20,
        "total_horas": 160,
        "remunerada": False,
        "valor_mensual": 0,
        "asignaturas": "Sistemas Embebidos, Fundamentos de Bases de Datos, Programación I",
        "actividades": "Recolección de métricas eléctricas con sensores IoT, ingesta en Python sobre Linux y almacenamiento en SQLite/PostgreSQL.",
        "habilidades": "IoT, Python, Linux, Bases de Datos, Automatización",
        "palabras_claves": "IoT, Python, Linux, Eficiencia Energética",
        "historial": [
            {
                "autor_rol": "tutor",
                "autor_email": TUTOR_EMAIL,
                "autor_nombre": TUTOR_NOMBRE,
                "comentario": "Validación académica satisfactoria. Se eleva a Secretaría.",
                "accion": "aprobar",
                "estado_resultante": "en_revision_secretaria",
                "fecha": "2026-05-02T09:50:00Z",
            },
            {
                "autor_rol": "secretaria",
                "autor_email": SECRETARIA_EMAIL,
                "autor_nombre": SECRETARIA_NOMBRE,
                "comentario": "Aprobado por Comisión; habilitado para descarga y firma electrónica del estudiante.",
                "accion": "aprobar",
                "estado_resultante": "aprobado_para_firmar",
                "fecha": "2026-05-05T16:00:00Z",
            },
        ],
    },
]


def _resolve_student(conn: sqlite3.Connection, email: str, fallback_email: str | None = None) -> dict[str, Any] | None:
    """Resuelve un estudiante real en `Usuario` por email (tolerante a IDs `pe-*` o `est-*`)."""
    candidates = [email] + ([fallback_email] if fallback_email else [])
    for candidate in candidates:
        row = conn.execute(
            """
            SELECT idUsuario, Email, Nombres, Apellidos, Cedula, Carrera, CreditosAprobados, Facultad
            FROM Usuario
            WHERE lower(Email) = lower(?) AND EsEliminado = 0
            LIMIT 1
            """,
            (candidate,),
        ).fetchone()
        if row is not None:
            return {
                "id": str(row["idUsuario"]),
                "email": str(row["Email"]),
                "nombres": str(row["Nombres"] or "Estudiante"),
                "apellidos": str(row["Apellidos"] or ""),
                "cedula": str(row["Cedula"] or "1700000000"),
                "carrera": str(row["Carrera"] or "(RRA20) Software"),
                "creditos": int(row["CreditosAprobados"] or 150),
                "facultad": str(row["Facultad"] or "Facultad de Ingeniería de Sistemas"),
            }
    return None


def _table_columns(conn: sqlite3.Connection, table: str) -> set[str]:
    return {str(r["name"]) for r in conn.execute(f'PRAGMA table_info("{table}")').fetchall()}


def seed_formularios(db_path: Path | str, *, force: bool = False) -> dict[str, int]:
    """Siembra los formularios F_AA_119_v4 de prueba de forma idempotente.

    Retorna un diccionario con `inserted`, `skipped` y `total_existing`.
    """
    path = Path(db_path)
    if not path.exists():
        raise FileNotFoundError(f"No existe la base de datos SQLite en: {path}")

    conn = sqlite3.connect(str(path), timeout=10.0)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA busy_timeout = 5000;")
        conn.execute("PRAGMA foreign_keys = ON;")

        existing_count = int(
            conn.execute("SELECT COUNT(*) FROM Formulario WHERE EsEliminado = 0").fetchone()[0]
        )
        if existing_count > 0 and not force:
            return {
                "inserted": 0,
                "skipped": len(FORMULARIOS_SEED),
                "total_existing": existing_count,
            }

        form_cols = _table_columns(conn, "Formulario")
        det_cols = _table_columns(conn, "FormularioDetalle")
        has_comentarios_col = "ComentariosEncargado" in form_cols
        has_migrado_form = "Migrado" in form_cols and "MigradoDetalle" in form_cols
        has_migrado_det = "Migrado" in det_cols and "MigradoDetalle" in det_cols

        inserted = 0
        skipped = 0

        for spec in FORMULARIOS_SEED:
            form_id = spec["id"]
            already = conn.execute(
                "SELECT 1 FROM Formulario WHERE idFormulario = ?",
                (form_id,),
            ).fetchone()
            if already is not None:
                skipped += 1
                continue

            est = _resolve_student(conn, spec["email_estudiante"], spec.get("fallback_email"))
            if est is None:
                skipped += 1
                continue

            datos_json = json.dumps(_build_datos_v4(spec, est), ensure_ascii=False)
            datos_est_json = json.dumps(
                {
                    "nombres": est["nombres"],
                    "apellidos": est["apellidos"],
                    "cedula": est["cedula"],
                    "carrera": est["carrera"],
                },
                ensure_ascii=False,
            )
            historial_json = json.dumps(spec["historial"], ensure_ascii=False)
            comentarios_enc = spec.get("comentarios_encargado")

            cols = [
                "idFormulario",
                "VersionPlantilla",
                "Estado",
                "idEstudiante",
                "TutorAcademicoEpn",
                "Datos",
                "HistorialComentarios",
                "DatosEstudiante",
                "FechaCreacion",
                "FechaModificacion",
                "idUsuarioCrea",
                "EsEliminado",
            ]
            vals: list[Any] = [
                form_id,
                VERSION_PLANTILLA,
                spec["estado"],
                est["id"],
                TUTOR_EMAIL.upper(),
                datos_json,
                historial_json,
                datos_est_json,
                spec["creado_en"],
                spec["modificado_en"],
                est["id"],
                0,
            ]
            if has_comentarios_col:
                cols.append("ComentariosEncargado")
                vals.append(comentarios_enc)
            if has_migrado_form:
                cols.extend(["Migrado", "MigradoDetalle"])
                vals.extend([0, ""])

            placeholders = ", ".join("?" for _ in cols)
            conn.execute(
                f'INSERT INTO Formulario ({", ".join(cols)}) VALUES ({placeholders})',
                vals,
            )

            d_cols = [
                "idFormulario",
                "idUsuario",
                "Tipo",
                "PalabrasClaves",
                "Empresa",
                "TotalHoras",
                "Estado",
                "FechaCreacion",
                "FechaModificacion",
                "idUsuarioCrea",
                "EsEliminado",
            ]
            d_vals: list[Any] = [
                form_id,
                est["id"],
                spec["tipo_practica"],
                spec["palabras_claves"],
                spec["empresa"],
                int(spec["total_horas"]),
                "Activo",
                spec["creado_en"],
                spec["modificado_en"],
                est["id"],
                0,
            ]
            if has_migrado_det:
                d_cols.extend(["Migrado", "MigradoDetalle"])
                d_vals.extend([0, ""])

            d_placeholders = ", ".join("?" for _ in d_cols)
            conn.execute(
                f'INSERT INTO FormularioDetalle ({", ".join(d_cols)}) VALUES ({d_placeholders})',
                d_vals,
            )
            inserted += 1

        conn.commit()
        total_now = int(
            conn.execute("SELECT COUNT(*) FROM Formulario WHERE EsEliminado = 0").fetchone()[0]
        )
        return {
            "inserted": inserted,
            "skipped": skipped,
            "total_existing": total_now,
        }
    finally:
        conn.close()


def _resolve_default_db() -> Path:
    env_url = os.environ.get("SQLITE_URL", "").strip()
    if env_url.startswith("sqlite+aiosqlite:///"):
        raw = env_url[len("sqlite+aiosqlite:///") :]
        if raw and raw != ":memory:":
            return Path(raw)
    env_file = os.environ.get("DB_FILE", "").strip()
    if env_file:
        return Path(env_file)
    return DEFAULT_DB_PATH


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Siembra formularios institucionales F_AA_119_v4 en SQLite."
    )
    parser.add_argument(
        "--db-file",
        default=str(_resolve_default_db()),
        help="Ruta al archivo SQLite (por defecto SQLITE_URL/DB_FILE o storage/database/epn_informes.db).",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Inserta los formularios semilla faltantes aunque la tabla Formulario ya tenga registros.",
    )
    args = parser.parse_args()

    result = seed_formularios(args.db_file, force=args.force)
    print(
        f"[OK] Seed formularios F_AA_119_v4 ({args.db_file}): "
        f"insertados={result['inserted']}, omitidos={result['skipped']}, "
        f"total_activos={result['total_existing']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
