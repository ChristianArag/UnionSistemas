"""Endpoints de KPIs — Comisión de Prácticas / Secretaría."""

from __future__ import annotations

import asyncio
import logging
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.deps import get_formulario_service
from app.services.formulario_service import FormularioService
from app.services.kpi_service import KpiComisionService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/secretaria", tags=["secretaria-kpis"])


def _compute_kpis_sync(
    forms: list[Any],
    semestre: str | None,
    modalidad: str | None,
) -> dict[str, Any]:
    kpi = KpiComisionService()
    result = kpi.compute(forms, semestre=semestre, modalidad=modalidad)
    result["estadisticas_acta"] = kpi.as_estadisticas_acta(result)
    return result


@router.get("/kpis-comision")
async def kpis_comision(
    service: Annotated[FormularioService, Depends(get_formulario_service)],
    semestre: str | None = Query(
        default=None,
        description="Periodo académico (ej. 2025B, 2025-A). Omitir o 'TODOS' para no filtrar.",
    ),
    modalidad: str | None = Query(
        default="todos",
        description="laborales|comunitario|todos",
    ),
) -> dict[str, Any]:
    """
    Devuelve los 7 indicadores oficiales de la Comisión de Prácticas
    más `estadisticas_acta` para el módulo Informes / DeepSeek.
    """
    try:
        forms = await service.formulario_repo.list_all()
        # compute() puede tocar DGIP (sync): fuera del event loop
        return await asyncio.to_thread(_compute_kpis_sync, forms, semestre, modalidad)
    except Exception as exc:  # noqa: BLE001
        logger.exception("[KPI] Error calculando KPIs comisión")
        raise HTTPException(
            status_code=500,
            detail=f"No se pudieron calcular los KPIs de comisión: {exc}",
        ) from exc
