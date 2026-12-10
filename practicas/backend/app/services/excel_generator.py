"""Excel generation driven entirely by ConfigPlantilla mappings."""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from uuid import uuid4

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.workbook.workbook import Workbook as WorkbookType

from app.core.config import Settings
from app.core.exceptions import ExcelGenerationError, ExcelTemplateMissingError
from app.domain.models import ConfigPlantilla
from app.services.path_utils import get_by_path

logger = logging.getLogger(__name__)

THIN = Border(
    left=Side(style="thin", color="B0B0B0"),
    right=Side(style="thin", color="B0B0B0"),
    top=Side(style="thin", color="B0B0B0"),
    bottom=Side(style="thin", color="B0B0B0"),
)
HEADER_FILL = PatternFill("solid", fgColor="217346")
SECTION_FILL = PatternFill("solid", fgColor="D9EAD3")
LABEL_FILL = PatternFill("solid", fgColor="F2F2F2")
INPUT_FILL = PatternFill("solid", fgColor="FFFFFF")


class ExcelGeneratorService:
    """
    Opens the official institutional .xlsx (when present) and injects values
    into cells defined by the active ConfigPlantilla. If the official file is
    missing, builds a structural workbook from the mapping so development can
    proceed without the binary template.
    """

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._settings.generated_path.mkdir(parents=True, exist_ok=True)
        self._settings.templates_path.mkdir(parents=True, exist_ok=True)

    def generate(self, config: ConfigPlantilla, datos: dict[str, Any]) -> Path:
        try:
            wb = self._load_or_scaffold(config)
            if "FORMULARIO" in wb.sheetnames:
                ws = wb["FORMULARIO"]
            else:
                ws = wb.active
            if ws is None:
                raise ExcelGenerationError("El libro no tiene hoja activa")

            for campo in config.campos:
                if getattr(campo, "ui_only", False):
                    continue
                # Observaciones se escriben compuestas en B53 (bloque oficial)
                if campo.path.endswith("observaciones_horario"):
                    continue

                raw = get_by_path(datos, campo.path)
                if raw is None or raw == "":
                    continue

                target = getattr(campo, "pdf_celda", None) or campo.celda
                cell = ws[target]
                val_coerced = self._coerce_value(raw)
                if type(cell).__name__ == "MergedCell":
                    from openpyxl.utils import coordinate_to_tuple
                    row, col = coordinate_to_tuple(target)
                    for rng in ws.merged_cells.ranges:
                        if rng.min_row <= row <= rng.max_row and rng.min_col <= col <= rng.max_col:
                            top_left_cell = ws.cell(row=rng.min_row, column=rng.min_col)
                            if top_left_cell.value and isinstance(top_left_cell.value, str):
                                val_str = str(val_coerced)
                                if val_str not in top_left_cell.value:
                                    top_left_cell.value = f"{top_left_cell.value}\n{val_str}"
                            else:
                                top_left_cell.value = val_coerced
                            break
                else:
                    cell.value = val_coerced

            # Observaciones oficiales (almuerzo + remuneración + texto libre) → B53
            from app.services.pdf_generator import PdfGeneratorService
            PdfGeneratorService._inject_observaciones_compuestas(ws, datos)

            # ─── Inyección dinámica de Actividades de Seguimiento (Índices 0, 1, 2, 3...) ─
            seguimiento_list = get_by_path(
                datos,
                "fase_3_tutor_academico.seguimiento_y_evaluacion.registro_actividades_seguimiento"
            )
            if isinstance(seguimiento_list, list) and len(seguimiento_list) > 0:
                border_medium = Border(
                    left=Side(style="medium", color="000000"),
                    right=Side(style="medium", color="000000"),
                    top=Side(style="medium", color="000000"),
                    bottom=Side(style="medium", color="000000"),
                )
                align_center = Alignment(horizontal="center", vertical="center", wrap_text=True)
                font_tahoma = Font(name="Tahoma", size=8, bold=False)

                for idx, item in enumerate(seguimiento_list):
                    if not isinstance(item, dict):
                        continue
                    row = 79 + idx

                    # Descombinar cualquier rango existente que solape con esta fila
                    for rng in list(ws.merged_cells.ranges):
                        if rng.min_row <= row <= rng.max_row:
                            ws.unmerge_cells(str(rng))

                    # Asegurar merges por columnas A:C, D:E, F:J
                    try:
                        ws.merge_cells(f"A{row}:C{row}")
                        ws.merge_cells(f"D{row}:E{row}")
                        ws.merge_cells(f"F{row}:J{row}")
                    except Exception:
                        pass

                    # Aplicar bordes, fuente y alineación en cada celda del rango A:J
                    for col_idx in range(1, 11):
                        c = ws.cell(row=row, column=col_idx)
                        c.border = border_medium
                        c.alignment = align_center
                        c.font = font_tahoma

                    actividad_val = item.get("actividad")
                    fecha_val = item.get("fecha")
                    resultados_val = item.get("resultados_obtenidos")

                    if actividad_val:
                        self._set_cell_value(ws, f"A{row}", self._coerce_value(actividad_val))
                    if fecha_val:
                        self._set_cell_value(ws, f"D{row}", self._coerce_value(fecha_val))
                    if resultados_val:
                        self._set_cell_value(ws, f"F{row}", self._coerce_value(resultados_val))

            output = (
                self._settings.generated_path
                / f"{config.version}_{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}_{uuid4().hex[:8]}.xlsx"
            )
            wb.save(output)
            logger.info("Excel generado: %s", output)
            return output
        except ExcelTemplateMissingError:
            raise
        except Exception as exc:  # noqa: BLE001 — surface as domain error
            logger.exception("Fallo en generación Excel")
            raise ExcelGenerationError(str(exc)) from exc

    def _load_or_scaffold(self, config: ConfigPlantilla) -> WorkbookType:
        template_file = self._settings.templates_path / Path(config.plantilla_xlsx_path).name
        if template_file.exists():
            return load_workbook(template_file)

        # Development fallback: scaffold from mapping metadata
        logger.warning(
            "Plantilla oficial ausente en %s — generando scaffold desde config.",
            template_file,
        )
        return self._scaffold_workbook(config)

    def _scaffold_workbook(self, config: ConfigPlantilla) -> WorkbookType:
        wb = Workbook()
        ws = wb.active
        assert ws is not None
        ws.title = "Informe"

        max_col_idx = self._col_to_index(config.grid.max_col)
        for col in range(1, max_col_idx + 1):
            ws.column_dimensions[get_column_letter(col)].width = 18
        ws.column_dimensions["A"].width = 36

        for etiqueta in config.etiquetas_estaticas:
            cell = ws[etiqueta.celda]
            cell.value = etiqueta.texto
            cell.border = THIN
            if etiqueta.estilo == "titulo":
                cell.font = Font(bold=True, color="FFFFFF", size=12)
                cell.fill = HEADER_FILL
            elif etiqueta.estilo == "seccion":
                cell.font = Font(bold=True, size=11)
                cell.fill = SECTION_FILL
            else:
                cell.fill = LABEL_FILL

        for campo in config.campos:
            # Ensure label column exists when not covered by etiquetas
            label_cell_addr = f"A{campo.fila_ui}"
            if ws[label_cell_addr].value is None:
                ws[label_cell_addr].value = campo.label
                ws[label_cell_addr].fill = LABEL_FILL
                ws[label_cell_addr].border = THIN

            input_cell = ws[campo.celda]
            input_cell.fill = INPUT_FILL
            input_cell.border = THIN

        ws.freeze_panes = "B2"
        return wb

    @staticmethod
    def _coerce_value(raw: Any) -> Any:
        if isinstance(raw, bool):
            return "SÍ" if raw else "NO"
        if isinstance(raw, (list, dict)):
            return str(raw)
        return raw

    @staticmethod
    def _col_to_index(col: str) -> int:
        result = 0
        for ch in col.upper():
            result = result * 26 + (ord(ch) - ord("A") + 1)
        return result

    @staticmethod
    def _set_cell_value(ws: Any, celda: str, val: Any) -> None:
        cell = ws[celda]
        if type(cell).__name__ == "MergedCell":
            from openpyxl.utils import coordinate_to_tuple
            row, col = coordinate_to_tuple(celda)
            for rng in ws.merged_cells.ranges:
                if rng.min_row <= row <= rng.max_row and rng.min_col <= col <= rng.max_col:
                    top_left_cell = ws.cell(row=rng.min_row, column=rng.min_col)
                    top_left_cell.value = val
                    return
        else:
            cell.value = val
