"""Plantilla configuration endpoints."""

from __future__ import annotations

import io
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from openpyxl import load_workbook
from openpyxl.utils import get_column_letter

from app.api.deps import get_formulario_service, get_plantilla_service
from app.core.config import Settings, get_settings
from app.core.exceptions import PlantillaNotFoundError
from app.domain.models import ConfigPlantilla
from app.services.formulario_service import FormularioService, PlantillaService

router = APIRouter(prefix="/plantillas", tags=["plantillas"])


@router.get("/activa", response_model=ConfigPlantilla)
async def obtener_plantilla_activa(
    service: Annotated[PlantillaService, Depends(get_plantilla_service)],
) -> ConfigPlantilla:
    try:
        return await service.get_activa()
    except PlantillaNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/{version}", response_model=ConfigPlantilla)
async def obtener_plantilla(
    version: str,
    service: Annotated[PlantillaService, Depends(get_plantilla_service)],
) -> ConfigPlantilla:
    normalized_version = version
    if version == "template_f_aa_119_v4":
        normalized_version = "F_AA_119_v4"
    try:
        return await service.get_by_version(normalized_version)
    except PlantillaNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("", response_model=list[ConfigPlantilla])
async def listar_plantillas(
    service: Annotated[PlantillaService, Depends(get_plantilla_service)],
) -> list[ConfigPlantilla]:
    return await service.list_all()


@router.put("/{version}", response_model=ConfigPlantilla)
async def actualizar_plantilla(
    version: str,
    config: ConfigPlantilla,
    formulario_service: Annotated[FormularioService, Depends(get_formulario_service)],
) -> ConfigPlantilla:
    if config.version != version:
        raise HTTPException(
            status_code=400,
            detail="La versión del cuerpo no coincide con la URL",
        )
    return await formulario_service.upsert_plantilla(config)


@router.delete("/{version}")
async def eliminar_plantilla(
    version: str,
    service: Annotated[PlantillaService, Depends(get_plantilla_service)],
) -> dict[str, str]:
    activa = await service.get_activa()
    if activa and activa.version == version:
        raise HTTPException(
            status_code=400,
            detail="No se puede eliminar la plantilla activa del sistema.",
        )
    deleted = await service.delete(version)
    if not deleted:
        raise HTTPException(
            status_code=404,
            detail=f"Plantilla {version} no encontrada.",
        )
    return {"status": "ok", "message": f"Plantilla {version} eliminada correctamente"}


@router.post("/importar", response_model=ConfigPlantilla)
async def importar_plantilla_xlsx(
    version: Annotated[str, Form(...)],
    plantilla_service: Annotated[PlantillaService, Depends(get_plantilla_service)],
    formulario_service: Annotated[FormularioService, Depends(get_formulario_service)],
    settings: Annotated[Settings, Depends(get_settings)],
    file: UploadFile = File(...),
) -> ConfigPlantilla:
    # 1. Validar nombre de versión
    clean_version = version.strip().upper().replace(" ", "_")
    if not clean_version:
        raise HTTPException(
            status_code=400,
            detail="El nombre de versión no puede estar vacío.",
        )

    # Verificar si ya existe
    existing = await plantilla_service.list_all()
    if any(p.version.upper() == clean_version for p in existing):
        raise HTTPException(
            status_code=400,
            detail=f"La versión '{clean_version}' ya existe en el sistema.",
        )

    # 2. Leer bytes del archivo
    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(
            status_code=400,
            detail="El archivo subido está vacío.",
        )

    # 3. Guardar el archivo físico en el directorio de plantillas
    settings.templates_path.mkdir(parents=True, exist_ok=True)
    filename = f"{clean_version}.xlsx"
    dest_path = settings.templates_path / filename
    try:
        with open(dest_path, "wb") as f:
            f.write(file_bytes)
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"No se pudo guardar el archivo Excel en el servidor: {str(exc)}",
        ) from exc

    # 4. Obtener metadatos y fases de la plantilla activa actual para clonar
    active_fases = []
    tipo_documento = "INFORME DE PRÁCTICAS PREPROFESIONALES"
    institucion = "ESCUELA POLITÉCNICA NACIONAL"
    try:
        activa = await plantilla_service.get_activa()
        if activa:
            active_fases = activa.fases
            tipo_documento = activa.tipo_documento
            institucion = activa.institucion
    except Exception:
        pass

    # 5. Parsear el XLSX
    try:
        wb = load_workbook(io.BytesIO(file_bytes), data_only=True)
        ws = wb["FORMULARIO"] if "FORMULARIO" in wb.sheetnames else wb.active

        max_row = min(ws.max_row, 120)
        max_col = min(ws.max_column, 26)
        max_col_letter = get_column_letter(max_col)

        # Extraer merges
        merges = []
        for r_range in ws.merged_cells.ranges:
            merges.append(str(r_range))

        # Mapa de celdas cubiertas
        from openpyxl.utils.cell import range_boundaries
        covered_cells = set()
        for m_range in merges:
            min_col, min_row, max_col_idx, max_row_idx = range_boundaries(m_range)
            for r in range(min_row, max_row_idx + 1):
                for c in range(min_col, max_col_idx + 1):
                    if r == min_row and c == min_col:
                        continue
                    covered_cells.add(f"{get_column_letter(c)}{r}")

        # Extraer etiquetas estáticas
        etiquetas_estaticas = []
        for r in range(1, max_row + 1):
            for c in range(1, max_col + 1):
                col_letter = get_column_letter(c)
                address = f"{col_letter}{r}"
                if address in covered_cells:
                    continue

                cell = ws.cell(row=r, column=c)
                val = cell.value
                if val is not None:
                    val_str = str(val).strip()
                    if val_str:
                        # Estilo por defecto
                        estilo = "label"
                        
                        # Clasificación simple del estilo basada en color
                        fill = cell.fill
                        if fill and fill.fill_type == "solid" and fill.fgColor:
                            color_rgb = str(fill.fgColor.rgb)
                            if color_rgb.startswith("FF0033") or color_rgb.startswith("FF1F4E"):
                                estilo = "titulo"
                            elif color_rgb.startswith("FFBCD6") or color_rgb.startswith("FFD6E3"):
                                estilo = "seccion"
                            elif color_rgb.startswith("FFFFF2") or color_rgb.startswith("FFFFE0"):
                                estilo = "aviso"
                        
                        etiquetas_estaticas.append({
                            "celda": address,
                            "texto": val_str,
                            "estilo": estilo
                        })

        # Extraer anchos de columnas
        column_widths = {}
        for c in range(1, max_col + 1):
            col_letter = get_column_letter(c)
            w = ws.column_dimensions[col_letter].width
            if w is not None and w > 0:
                column_widths[col_letter] = float(w)
            else:
                column_widths[col_letter] = 11.5

        # Re-mapear fases utilizando el atributo 'titulo' en lugar de 'nombre'
        fases_dict = []
        if active_fases:
            for f in active_fases:
                fases_dict.append({
                    "id": f.id,
                    "titulo": f.titulo,
                    "rango_filas": f.rango_filas,
                    "orden": f.orden
                })
        else:
            fases_dict = [
                {"id": "fase_1_registro_estudiante", "titulo": "Fase 1: Registro del Estudiante", "rango_filas": [1, 25], "orden": 1},
                {"id": "fase_2_entidad_receptora", "titulo": "Fase 2: Datos de la Entidad Receptora", "rango_filas": [26, 60], "orden": 2},
                {"id": "fase_3_seguimiento_tutor", "titulo": "Fase 3: Seguimiento del Tutor", "rango_filas": [61, 80], "orden": 3},
                {"id": "fase_4_evaluacion_tutor", "titulo": "Fase 4: Evaluación del Tutor", "rango_filas": [81, 100], "orden": 4},
                {"id": "fase_5_evaluacion_entidad", "titulo": "Fase 5: Evaluación de la Entidad", "rango_filas": [101, 120], "orden": 5}
            ]

        # 6. Crear ConfigPlantilla
        config_model = ConfigPlantilla(
            id=clean_version,
            version=clean_version,
            tipo_documento=tipo_documento,
            institucion=institucion,
            activa=False,
            plantilla_xlsx_path=filename,
            grid={
                "max_row": max_row,
                "max_col": max_col_letter,
                "column_widths": column_widths
            },
            merges=merges,
            etiquetas_estaticas=etiquetas_estaticas,
            campos=[],
            fases=fases_dict
        )

        # 7. Guardar en repositorio
        await formulario_service.upsert_plantilla(config_model)
        return config_model

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Error al procesar el archivo Excel: {str(exc)}"
        ) from exc

