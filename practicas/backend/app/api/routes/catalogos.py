"""Catalog endpoints for DGIP SQL Server views (Convenios, Proyectos de Investigación, Proyectos de Vinculación)."""

from __future__ import annotations

from typing import Any
from fastapi import APIRouter
from app.services.dgip_service import get_dgip_service

router = APIRouter(prefix="/catalogos", tags=["catalogos"])

DEFAULT_CONVENIOS = [
    {
        "codigo": "CONV-2026-001",
        "titulo": "Tech Solutions S.A. - Convenio Marco de Cooperación",
    },
    {
        "codigo": "CONV-2026-002",
        "titulo": "Banco Pichincha C.A. - Convenio de Prácticas Preprofesionales",
    },
    {
        "codigo": "CONV-2026-003",
        "titulo": "Corporación Favorita C.A. - Convenio Interinstitucional",
    },
    {
        "codigo": "CONV-2026-004",
        "titulo": "EPMAPS - Empresa Pública Metropolitana de Agua Potable",
    },
    {
        "codigo": "CONV-2026-005",
        "titulo": "Kruger Corp - Convenio de Innovación y Desarrollo Tecnológico",
    },
]

DEFAULT_PROYECTOS_INVESTIGACION = [
    {
        "codigo": "PI-2025-001",
        "titulo": "Investigación en Inteligencia Artificial y Machine Learning Aplicado a la Salud",
    },
    {
        "codigo": "PI-2025-002",
        "titulo": "Modelos de Ciberseguridad y Criptografía para Infraestructuras Críticas",
    },
    {
        "codigo": "PI-2025-003",
        "titulo": "Optimización Energética mediante Internet de las Cosas (IoT)",
    },
]

DEFAULT_PROYECTOS_VINCULACION = [
    {
        "codigo": "PV-2025-001",
        "titulo": "Transformación Digital y Alfabetización Tecnológica para Comunidades Rurales",
    },
    {
        "codigo": "PV-2025-002",
        "titulo": "Desarrollo de Sistemas Web para PyMEs de la Provincia de Pichincha",
    },
    {
        "codigo": "PV-2025-003",
        "titulo": "Plataforma de Gestión de Riesgos Ambientales en Sectores Vulnerables",
    },
]


DEFAULT_ASIGNATURAS = [
    "Álgebra Lineal",
    "Cálculo en una Variable",
    "Mecánica Newtoniana",
    "Programación I",
    "Comunicación Oral y Escrita",
    "Ecuaciones Diferenciales Ordinarias",
    "Matemáticas Computacionales y Teoría de la Computación",
    "Fundamentos de Electrónica para Computación",
    "Programación II",
    "Análisis Socioeconómico y Político del Ecuador",
    "Probabilidad y Estadísticas Básicas",
    "Sistemas Operativos",
    "Arquitectura de Computadores",
    "Estructura de Datos y Algoritmos I",
    "Fundamentos de Redes y Conectividad",
    "Asignatura de Artes y Humanidades",
    "Ingeniería de Software y Requerimientos",
    "Compiladores y Lenguajes",
    "Fundamentos de Sistemas de Información",
    "Estructura de Datos y Algoritmos II",
    "Fundamentos de Bases de Datos",
    "Asignatura de Economía y Sociedad",
    "Gestión Organizacional",
    "Diseño de Software",
    "Computación Gráfica",
    "Inteligencia Artificial y Aprendizaje Automático",
    "Bases de Datos Distribuidas",
    "Prácticas de Servicio Comunitario",
    "Aplicaciones Web",
    "Metodologías Ágiles",
    "Construcción y Evolución de Software",
    "Tecnologías de Seguridad",
    "Calidad de Software",
    "Gestión de Procesos y Calidad",
    "Ingeniería Financiera",
    "Aplicaciones Móviles",
    "Interacción Humano Computador",
    "Usabilidad y Accesibilidad",
    "Business Intelligence",
    "Verificación y Validación de Software",
    "Automatización de Procesos",
    "Aplicaciones Web Avanzadas",
    "Desarrollo de Juegos Interactivos",
    "Auditoría Informática",
    "Profesionalismo en Informática",
    "Desarrollo de Software Seguro",
    "Diseño de Integración Curricular para Proyección al Mundo Complejo",
    "Sistemas Embebidos",
    "Gestión de Proyectos de Software",
    "Prácticas Laborales",
    "Trabajo de Integración Curricular / Examen Complexivo",
]


@router.get("/convenios")
async def listar_convenios() -> list[dict[str, Any]]:
    dgip = get_dgip_service()
    if dgip:
        raw = dgip.get_convenios()
        if raw:
            return [
                {
                    "codigo": str(r.get("numero_convenio") or r.get("codigo", "")),
                    "titulo": str(r.get("empresa") or r.get("titulo", "")),
                }
                for r in raw
            ]
    return DEFAULT_CONVENIOS


@router.get("/proyectos-investigacion")
async def listar_proyectos_investigacion() -> list[dict[str, Any]]:
    dgip = get_dgip_service()
    if dgip:
        raw = dgip.get_proyectos_investigacion()
        if raw:
            return [
                {
                    "codigo": str(r.get("codigo_proyecto") or r.get("codigo", "")),
                    "titulo": str(r.get("titulo_proyecto") or r.get("titulo", "")),
                }
                for r in raw
            ]
    return DEFAULT_PROYECTOS_INVESTIGACION


@router.get("/proyectos-vinculacion")
async def listar_proyectos_vinculacion() -> list[dict[str, Any]]:
    dgip = get_dgip_service()
    if dgip:
        raw = dgip.get_proyectos_vinculacion()
        if raw:
            return [
                {
                    "codigo": str(r.get("codigo_proyecto") or r.get("codigo", "")),
                    "titulo": str(r.get("titulo_proyecto") or r.get("titulo", "")),
                }
                for r in raw
            ]
    return DEFAULT_PROYECTOS_VINCULACION


@router.get("/asignaturas")
async def listar_asignaturas(carrera: str = "") -> list[str]:
    dgip = get_dgip_service()
    if dgip:
        raw = dgip.get_asignaturas(carrera)
        if raw:
            return [str(r.get("asignatura", "")).strip() for r in raw if r.get("asignatura")]
    return DEFAULT_ASIGNATURAS


@router.get("/relacion-institucional")
async def obtener_catalogos_relacion_institucional() -> dict[str, list[dict[str, Any]]]:
    convenios = await listar_convenios()
    proyectos_inv = await listar_proyectos_investigacion()
    proyectos_vinc = await listar_proyectos_vinculacion()
    return {
        "convenios": convenios,
        "proyectos_investigacion": proyectos_inv,
        "proyectos_vinculacion": proyectos_vinc,
    }
