"""Router FastAPI para el módulo Acta — Sección de Secretaría.

Endpoints:
- GET  /acta/plantilla                  → Retorna la estructura de la plantilla JSON del Acta.
- POST /acta/generar-analisis           → Llama a DeepSeek y retorna análisis por gráficas seleccionadas.
- POST /acta/generar-docx               → Genera, registra en SQLite y descarga el .docx final del informe.
- GET  /acta/historial                  → Lista los informes .docx generados previamente.
- GET  /acta/historial/{id}/descargar   → Descarga un .docx específico del historial.
- DELETE /acta/historial/{id}           → Elimina un informe .docx del historial y disco.
"""

from __future__ import annotations

import io
import logging
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db
from app.core.config import get_settings
from app.services import acta_service

logger = logging.getLogger(__name__)
settings = get_settings()

router = APIRouter(prefix="/acta", tags=["acta"])


# ─── Schemas ────────────────────────────────────────────────────────────────


class EstadisticasKpi(BaseModel):
    """Datos de los 7 KPIs de Comisión enviados al flujo DeepSeek / DOCX."""

    totalPracticantes: int = 0
    listFormalizacion: list[dict] = Field(
        default_factory=list,
        description="Gráfica 1 — Formalización y Relacionamiento Estratégico",
    )
    listCobertura: list[dict] = Field(
        default_factory=list,
        description="Gráfica 2 — Cobertura Institucional (CPP vs Autogestión)",
    )
    listSostenibilidad: list[dict] = Field(
        default_factory=list,
        description="Gráfica 3 — Sostenibilidad de la Red",
    )
    listTechStack: list[dict] = Field(
        default_factory=list,
        description="Gráfica 4 — Calidad y Pertinencia Académica (Tech Stack)",
    )
    listEficacia: list[dict] = Field(
        default_factory=list,
        description="Gráfica 5 — Eficacia de Culminación del Trámite",
    )
    listEficiencia: list[dict] = Field(
        default_factory=list,
        description="Gráfica 6 — Eficiencia Operativa del Proceso",
    )
    listPartners: list[dict] = Field(
        default_factory=list,
        description="Gráfica 7 — Ranking de Partners Estratégicos",
    )
    listConvenio: list[dict] = Field(
        default_factory=list,
        description="Top partners para tabla de convenios (Sección 3)",
    )
    # Compatibilidad hacia atrás (listas vacías)
    listEmpresas: list[dict] = Field(default_factory=list)
    listTutores: list[dict] = Field(default_factory=list)
    listTipos: list[dict] = Field(default_factory=list)
    listConval: list[dict] = Field(default_factory=list)
    listTipoConval: list[dict] = Field(default_factory=list)
    listGestion: list[dict] = Field(default_factory=list)
    listPagadas: list[dict] = Field(default_factory=list)
    listCarrera: list[dict] = Field(default_factory=list)
    listEstado: list[dict] = Field(default_factory=list)
    listOrigen: list[dict] = Field(default_factory=list)


class GenerarAnalisisRequest(BaseModel):
    graficas_seleccionadas: list[int] = Field(
        ...,
        description="Números de gráficas a analizar (1-7)",
        min_length=1,
    )
    estadisticas: EstadisticasKpi
    api_key: str = Field(..., description="API Key de DeepSeek")
    periodo: str = Field(default="2025-A", description="Período académico")


class GenerarDocxRequest(BaseModel):
    graficas_seleccionadas: list[int] = Field(default_factory=list)
    estadisticas: EstadisticasKpi
    analisis: dict[str, str] = Field(
        default_factory=dict,
        description="Textos de análisis generados por IA, keyed by grafica_id",
    )
    campos_cabecera: dict[str, str] = Field(
        default_factory=dict,
        description="Valores de coordinadora, miembro, secretaria, fecha",
    )
    periodo: str = Field(default="2025-A")
    conclusion_general: str = Field(default="")
    recomendaciones: str = Field(default="")
    creado_por: str = Field(default="Secretaría")


# ─── Endpoints ───────────────────────────────────────────────────────────────


@router.get("/plantilla")
async def get_plantilla_acta() -> dict:
    """Retorna la estructura completa de la plantilla JSON del Acta."""
    try:
        return acta_service._load_plantilla()
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@router.post("/generar-analisis")
async def generar_analisis(payload: GenerarAnalisisRequest) -> dict[str, Any]:
    """Genera el análisis de las gráficas seleccionadas usando DeepSeek."""
    if not payload.api_key:
        raise HTTPException(
            status_code=400,
            detail="Se requiere la API Key de DeepSeek para generar el análisis.",
        )

    estadisticas_dict = payload.estadisticas.model_dump()

    try:
        analisis = await acta_service.generar_analisis_graficas(
            graficas_seleccionadas=payload.graficas_seleccionadas,
            estadisticas=estadisticas_dict,
            api_key=payload.api_key,
            periodo=payload.periodo,
        )

        conclusion = await acta_service.generar_conclusion_general(
            analisis_seccion_2=analisis,
            api_key=payload.api_key,
            periodo=payload.periodo,
        )

        recomendaciones = await acta_service.generar_recomendaciones(
            analisis_seccion_2=analisis,
            api_key=payload.api_key,
            periodo=payload.periodo,
        )

        return {
            "analisis": analisis,
            "conclusion_general": conclusion,
            "recomendaciones": recomendaciones,
        }

    except Exception as exc:
        logger.error(f"Error en generar_analisis: {exc}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(exc))


@router.post("/generar-docx")
async def generar_docx(
    payload: GenerarDocxRequest,
    session: AsyncSession = Depends(get_db),
) -> StreamingResponse:
    """Genera el .docx, registra la entrada en SQLite y lo entrega para descarga."""
    try:
        plantilla = acta_service._load_plantilla()
        estadisticas_dict = payload.estadisticas.model_dump()

        docx_bytes = acta_service.generar_docx(
            plantilla=plantilla,
            campos_cabecera=payload.campos_cabecera,
            analisis=payload.analisis,
            estadisticas=estadisticas_dict,
            graficas_seleccionadas=payload.graficas_seleccionadas,
            periodo=payload.periodo,
            conclusion_general=payload.conclusion_general,
            recomendaciones=payload.recomendaciones,
        )

        # Registrar en SQLite y guardar en disco
        record = await acta_service.guardar_acta_en_db(
            session=session,
            periodo=payload.periodo,
            campos_cabecera=payload.campos_cabecera,
            graficas_seleccionadas=payload.graficas_seleccionadas,
            docx_bytes=docx_bytes,
            creado_por=payload.creado_por,
        )

        filename = record["nombre_archivo"]
        return StreamingResponse(
            io.BytesIO(docx_bytes),
            media_type=(
                "application/vnd.openxmlformats-officedocument"
                ".wordprocessingml.document"
            ),
            headers={
                "Content-Disposition": f'attachment; filename="{filename}"',
                "Access-Control-Expose-Headers": "Content-Disposition",
            },
        )

    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        logger.error(f"Error en generar_docx: {exc}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(exc))


@router.post("/guardar")
async def guardar_acta_historial(
    payload: GenerarDocxRequest,
    session: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    """Genera el .docx y lo registra en la base de datos SQLite / disco sin forzar streaming."""
    try:
        plantilla = acta_service._load_plantilla()
        estadisticas_dict = payload.estadisticas.model_dump()

        docx_bytes = acta_service.generar_docx(
            plantilla=plantilla,
            campos_cabecera=payload.campos_cabecera,
            analisis=payload.analisis,
            estadisticas=estadisticas_dict,
            graficas_seleccionadas=payload.graficas_seleccionadas,
            periodo=payload.periodo,
            conclusion_general=payload.conclusion_general,
            recomendaciones=payload.recomendaciones,
        )

        record = await acta_service.guardar_acta_en_db(
            session=session,
            periodo=payload.periodo,
            campos_cabecera=payload.campos_cabecera,
            graficas_seleccionadas=payload.graficas_seleccionadas,
            docx_bytes=docx_bytes,
            creado_por=payload.creado_por,
        )

        return {"status": "ok", "acta": record}

    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        logger.error(f"Error en guardar_acta_historial: {exc}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(exc))


# ─── Endpoints de Historial ───────────────────────────────────────────────────


@router.get("/historial")
async def listar_historial_actas(
    session: AsyncSession = Depends(get_db),
) -> list[dict[str, Any]]:
    """Retorna el historial de actas/informes en .docx guardados en SQLite."""
    try:
        return await acta_service.listar_actas_db(session)
    except Exception as exc:
        logger.error(f"Error al listar historial de actas: {exc}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(exc))


@router.get("/historial/{id_acta}/descargar")
async def descargar_acta_historial(
    id_acta: str,
    session: AsyncSession = Depends(get_db),
) -> FileResponse:
    """Descarga un archivo .docx del historial mediante su ID."""
    acta = await acta_service.obtener_acta_db(session, id_acta)
    if not acta:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Informe de Acta con ID {id_acta} no encontrado.",
        )

    file_path = Path(acta.PathArchivo)
    if not file_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"El archivo físico {acta.NombreArchivo} no se encuentra en el servidor.",
        )

    return FileResponse(
        path=file_path,
        filename=acta.NombreArchivo,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )


@router.delete("/historial/{id_acta}")
async def eliminar_acta_historial(
    id_acta: str,
    session: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    """Elimina (soft-delete) un acta del historial de SQLite y borra su archivo en disco."""
    exito = await acta_service.eliminar_acta_db(session, id_acta)
    if not exito:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Informe de Acta con ID {id_acta} no encontrado.",
        )

    return {"status": "ok", "message": f"Acta {id_acta} eliminada exitosamente."}
