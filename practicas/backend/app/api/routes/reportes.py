"""Endpoints de reportería — Secretaría / Comisión de Prácticas."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse

from app.api.deps import get_excel_matrix_service, get_formulario_service
from app.services.excel_matrix_service import ExcelMatrixService
from app.services.formulario_service import FormularioService
from app.services.reportes_service import build_solicitudes_semanales

router = APIRouter(prefix="/reportes", tags=["reportes"])


@router.get("/solicitudes-semanales")
async def solicitudes_semanales(
    service: Annotated[FormularioService, Depends(get_formulario_service)],
    semestre: str | None = Query(
        default=None,
        description="Periodo académico (ej. 2025B). Omitir o 'TODOS' para no filtrar.",
    ),
) -> dict:
    """
    Agrupa solicitudes entrantes por semana ISO para actas de comisión.
    Retorna listado plano: Nombre, Cédula, Empresa, Tipo de Práctica.
    """
    forms = await service.formulario_repo.list_all()
    return build_solicitudes_semanales(forms, semestre=semestre)


@router.get("/exportar-practicas-convenios")
async def exportar_practicas_convenios(
    service: Annotated[FormularioService, Depends(get_formulario_service)],
    matrix_service: Annotated[ExcelMatrixService, Depends(get_excel_matrix_service)],
    semestre: str | None = Query(default=None),
) -> FileResponse:
    """
    Excel Comisión: Hoja 1 «Prácticas» + Hoja 2 «Convenios».
    """
    forms = await service.formulario_repo.list_all()
    try:
        path = await matrix_service.export_practicas_convenios(forms, semestre=semestre)
        return FileResponse(
            path=path,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            filename=path.name,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=500, detail=f"Error al generar Excel Prácticas/Convenios: {exc}"
        ) from exc
