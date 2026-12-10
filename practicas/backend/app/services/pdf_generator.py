"""PDF generation: Excel (.xlsx) → PDF via LibreOffice headless or Excel COM.

Pipeline:
1. Abre la plantilla oficial (.xlsx) con openpyxl.
2. Inyecta SOLO los campos del ConfigPlantilla que NO tienen `ui_only=True`
   (los campos de almuerzo, práctica remunerada, etc. son UI-only y se excluyen).
3. Aplica la configuración estricta de impresión A4 (page_setup, márgenes,
   fit-to-width, area de impresión) para que LibreOffice genere un PDF impecable.
4. Convierte el .xlsx temporal a PDF y lo elimina.
"""

from __future__ import annotations

import logging
import os
import platform
import shutil
import subprocess
import tempfile
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import quote

from openpyxl import load_workbook
from openpyxl.styles import Alignment
from openpyxl.utils import coordinate_to_tuple

from app.core.config import Settings
from app.core.exceptions import ExcelGenerationError, ExcelTemplateMissingError
from app.domain.models import ConfigPlantilla
from app.services.path_utils import get_by_path

logger = logging.getLogger(__name__)

# Inicio de actividades de seguimiento en la plantilla PDF LIMPIA
# Este valor corresponde a la primera fila de datos en la tabla de seguimiento
# de la plantilla oficial xlsx (sin filas UI-only). Actualiza este valor si
# cambias la plantilla y la tabla de seguimiento se mueve.
_SEGUIMIENTO_START_ROW = 79
_SEGUIMIENTO_PATH = (
    "fase_3_tutor_academico.seguimiento_y_evaluacion.registro_actividades_seguimiento"
)

# Coordenadas EXPLÍCITAS de celdas textarea en la plantilla PDF LIMPIA.
# Estas coordenadas coinciden con los valores `pdf_celda` del JSON de config.
# Si cambia la plantilla, actualiza SOLO el JSON (campo pdf_celda);
# este dict se puede regenerar con: scripts/populate_pdf_celda.py
_TEXTAREA_CELLS: dict[str, str] = {
    "fase_1_registro_estudiante.informacion_practicas.asignaturas_mayor_utilidad": "A43",
    "fase_2_entidad_receptora.actividades_realizadas.observaciones_horario": "B53",
    "fase_2_entidad_receptora.actividades_realizadas.descripcion_actividades.principales_desarrolladas": "A56",
    "fase_2_entidad_receptora.actividades_realizadas.descripcion_actividades.habilidades_adquiridas": "A58",
    "fase_2_entidad_receptora.actividades_realizadas.seguimiento_tutor_epn.observaciones": "A62",
    "fase_3_tutor_academico.seguimiento_y_evaluacion.conformidad_plan.observaciones": "G74",
    "fase_3_tutor_academico.seguimiento_y_evaluacion.novedades_reportadas": "A76",
    "fase_3_tutor_academico.seguimiento_y_evaluacion.recomendaciones_finales.observaciones_acciones_mejora": "A87",
    "fase_4_comision_practicas.recomendacion_comision.observaciones": "G94",
}

# Altura mínima de fila en puntos para celdas de texto libre (por defecto ~15pt)
_MIN_TEXTAREA_ROW_HEIGHT = 45  # pt ≈ 3 líneas de texto Tahoma 8


class PdfGeneratorService:
    """Genera el formulario F_AA_119 en PDF a partir de la plantilla oficial XLSX."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._settings.generated_path.mkdir(parents=True, exist_ok=True)

    def generate(self, config: ConfigPlantilla, datos: dict[str, Any]) -> Path:
        """Genera el .xlsx oficial (con configuración de impresión A4) y lo convierte a PDF."""
        xlsx_path = self._build_official_xlsx(config, datos)
        pdf_path = xlsx_path.with_suffix(".pdf")
        try:
            self._xlsx_to_pdf(xlsx_path, pdf_path)
        finally:
            if xlsx_path.exists():
                try:
                    xlsx_path.unlink()
                except Exception:
                    pass
        if not pdf_path.exists():
            raise RuntimeError("La conversión a PDF no generó el archivo de salida.")
        return pdf_path

    # ──────────────────────────────────────────────────────────────
    # XLSX construction
    # ──────────────────────────────────────────────────────────────

    def _build_official_xlsx(self, config: ConfigPlantilla, datos: dict[str, Any]) -> Path:
        """
        Abre la plantilla oficial, inyecta SOLO campos oficiales (excluye ui_only),
        ajusta alturas de filas con texto largo, aplica page setup A4 y guarda.
        """
        template_file = self._settings.templates_path / Path(config.plantilla_xlsx_path).name
        if not template_file.exists():
            raise ExcelTemplateMissingError(
                f"Plantilla oficial no encontrada: {template_file}. "
                "El PDF requiere el archivo .xlsx original."
            )

        try:
            wb = load_workbook(template_file)
        except Exception as exc:
            raise ExcelGenerationError(f"No se pudo abrir la plantilla XLSX: {exc}") from exc

        ws = wb["FORMULARIO"] if "FORMULARIO" in wb.sheetnames else wb.active
        if ws is None:
            raise ExcelGenerationError("El libro no tiene hoja activa.")

        # 1. Inyectar campos oficiales (excluir ui_only)
        # Se usa campo.pdf_celda si está definido (coordenada explícita en la plantilla
        # PDF limpia); en caso contrario se usa campo.celda como fallback.
        # Esto elimina toda matemática de offset hardcodeada del código Python:
        # si cambia la plantilla, solo se actualiza el JSON.
        for campo in config.campos:
            if campo.ui_only:
                continue  # campo exclusivo de la UI web — NO va en el PDF oficial
            # Observaciones se escriben compuestas en B53 (paso 2)
            if campo.path.endswith("observaciones_horario"):
                continue
            raw = get_by_path(datos, campo.path)
            if raw is None or raw == "":
                continue
            val = self._coerce_value(raw)
            # Usar coordenada PDF explícita del JSON, o la UI como fallback
            target_celda = campo.pdf_celda or campo.celda
            self._set_cell(ws, target_celda, val)

        # 2. Componer y escribir el bloque de Observaciones enriquecido (B53)
        # Combina: almuerzo, práctica remunerada, y texto libre — todo en la celda
        # oficial de Observaciones de la plantilla F_AA_119, sin agregar filas extra.
        self._inject_observaciones_compuestas(ws, datos)

        # 3. Inyección dinámica de actividades de seguimiento del tutor
        self._inject_seguimiento(ws, datos)

        # 4. Auto-ajuste de altura en celdas de texto libre
        self._adjust_textarea_heights(ws, datos)

        # 5. Configuración de saltos de página para mantener firmas unificadas
        self._configure_signature_page_breaks(ws)

        # 6. Configuración de página A4 estricta para PDF impecable
        self._apply_print_setup(ws, config)

        # 7. Guardar xlsx temporal
        output = (
            self._settings.generated_path
            / f"PDF_{config.version}_{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}_{uuid.uuid4().hex[:8]}.xlsx"
        )
        wb.save(output)
        logger.info("XLSX temporal para PDF generado: %s", output)
        return output

    @staticmethod
    def _coerce_value(raw: Any) -> Any:
        if isinstance(raw, bool):
            return "SÍ" if raw else "NO"
        if isinstance(raw, (list, dict)):
            return str(raw)
        return raw

    @staticmethod
    def _inject_observaciones_compuestas(
        ws: Any, datos: dict[str, Any]
    ) -> None:
        """
        Construye una cadena de texto estructurada con los campos de control
        (almuerzo, remuneración) y las observaciones libres del horario, y la
        escribe en la celda oficial B53 de Observaciones de la plantilla PDF.

        Esto garantiza que la información sea visible en el PDF sin alterar
        el número de filas de la plantilla oficial F_AA_119 v4.
        """
        actividades = get_by_path(
            datos,
            "fase_2_entidad_receptora.actividades_realizadas",
        ) or {}
        if not isinstance(actividades, dict):
            return

        partes: list[str] = []

        # ─ Fila 1: Hora de Almuerzo (toggle + duración) ─
        considera = actividades.get("considera_hora_almuerzo")
        if considera is None:
            considera = actividades.get("almuerzo_considera")
        es_almuerzo = considera in (True, "Sí", "Si", "sí", "si", "SI", "SÍ", "1")
        es_no_almuerzo = considera in (False, "No", "NO", "no", "0")
        horas_alm = actividades.get("horas_almuerzo")
        if horas_alm in (None, ""):
            horas_alm = actividades.get("almuerzo_horas")
        if es_almuerzo:
            horas_str = f" — {horas_alm} h" if horas_alm not in (None, "") else ""
            
            # Agregar información de días seleccionados
            dias_almuerzo = actividades.get("dias_hora_almuerzo", {})
            if isinstance(dias_almuerzo, dict):
                dias_nombres = {
                    "lunes": "Lun", "martes": "Mar", "miercoles": "Mie", 
                    "jueves": "Jue", "viernes": "Vie", "sabado": "Sáb", "domingo": "Dom"
                }
                dias_seleccionados = [
                    dias_nombres[dia] for dia in ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"]
                    if dias_almuerzo.get(dia) is True
                ]
                dias_str = f" — Días: {', '.join(dias_seleccionados)}" if dias_seleccionados else ""
            else:
                dias_str = ""
            
            partes.append(f"[Considera Hora de Almuerzo: SÍ{horas_str}{dias_str}]")
        elif es_no_almuerzo:
            partes.append("[Considera Hora de Almuerzo: NO]")
        else:
            # Compatibilidad con formularios antiguos (almuerzo por día)
            horario = actividades.get("horario_semanal") or {}
            dias = [
                "lunes", "martes", "miercoles", "jueves",
                "viernes", "sabado", "domingo",
            ]
            almuerzo_dias: list[str] = []
            for dia in dias:
                franjas = horario.get(dia) or []
                franja = franjas[0] if franjas else {}
                if isinstance(franja, dict):
                    inicio = franja.get("almuerzo_inicio", "")
                    fin = franja.get("almuerzo_fin", "")
                    if inicio and fin:
                        almuerzo_dias.append(f"{dia.capitalize()} {inicio}-{fin}")
            if almuerzo_dias:
                partes.append(f"[Almuerzo: {', '.join(almuerzo_dias)}]")

        # ─ Fila 2: Práctica Remunerada / Pasantía ─
        practica_rem = actividades.get("practica_remunerada")
        valor = actividades.get("valor_mensual_cancelado")
        es_remunerada = practica_rem in (True, "Sí", "Si", "sí", "si", "SI", "SÍ", "1")
        es_no_remunerada = practica_rem in (False, "No", "NO", "no", "0")
        if es_remunerada:
            valor_str = f" — ${valor}" if valor not in (None, "") else ""
            partes.append(f"[Práctica Remunerada: SÍ{valor_str}]")
        elif es_no_remunerada:
            partes.append("[Práctica Remunerada: NO]")

        # ─ Fila 3: Observaciones Generales ─
        obs_horario = (actividades.get("observaciones_horario") or "").strip()
        if obs_horario:
            partes.append(obs_horario)

        if not partes:
            return

        texto_final = "  |  ".join(partes)
        logger.debug("Observaciones compuestas B53: %s", texto_final[:120])
        PdfGeneratorService._set_cell(ws, "B53", texto_final)

        # wrap_text obligatorio para evitar desborde horizontal / páginas huérfanas
        cell = ws["B53"]
        if type(cell).__name__ == "MergedCell":
            row, col = coordinate_to_tuple("B53")
            for rng in ws.merged_cells.ranges:
                if rng.min_row <= row <= rng.max_row and rng.min_col <= col <= rng.max_col:
                    cell = ws.cell(row=rng.min_row, column=rng.min_col)
                    break
        cell.alignment = Alignment(wrap_text=True, vertical="top")
        segments = texto_final.replace(" | ", "\n").split("\n")
        line_count = sum(max(1, -(-len(seg) // 160)) for seg in segments) or 1
        ws.row_dimensions[53].height = max(30.0, min(90.0, line_count * 12.0))

    @staticmethod
    def _set_cell(ws: Any, celda: str, val: Any) -> None:
        """Escribe en la celda correcta aunque sea una MergedCell."""
        cell = ws[celda]
        if type(cell).__name__ == "MergedCell":
            row, col = coordinate_to_tuple(celda)
            for rng in ws.merged_cells.ranges:
                if rng.min_row <= row <= rng.max_row and rng.min_col <= col <= rng.max_col:
                    top = ws.cell(row=rng.min_row, column=rng.min_col)
                    top.value = val
                    return
        else:
            cell.value = val

    def _inject_seguimiento(self, ws: Any, datos: dict[str, Any]) -> None:
        """Inyecta la lista de actividades de seguimiento del tutor (dinámicas)."""
        from openpyxl.styles import Border, Font, Side

        seguimiento_list = get_by_path(datos, _SEGUIMIENTO_PATH)
        if not isinstance(seguimiento_list, list) or not seguimiento_list:
            return

        border_medium = Border(
            left=Side(style="medium", color="000000"),
            right=Side(style="medium", color="000000"),
            top=Side(style="medium", color="000000"),
            bottom=Side(style="medium", color="000000"),
        )
        align_center = Alignment(horizontal="center", vertical="center", wrap_text=True)
        font_tahoma = Font(name="Tahoma", size=8)

        for idx, item in enumerate(seguimiento_list):
            if not isinstance(item, dict):
                continue
            row = _SEGUIMIENTO_START_ROW + idx

            # Desmerger fila si fuera necesario
            for rng in list(ws.merged_cells.ranges):
                if rng.min_row <= row <= rng.max_row:
                    try:
                        ws.unmerge_cells(str(rng))
                    except Exception:
                        pass

            for merge_range in (f"A{row}:C{row}", f"D{row}:E{row}", f"F{row}:J{row}"):
                try:
                    ws.merge_cells(merge_range)
                except Exception:
                    pass

            for col_idx in range(1, 11):
                c = ws.cell(row=row, column=col_idx)
                c.border = border_medium
                c.alignment = align_center
                c.font = font_tahoma

            actividad = item.get("actividad")
            fecha = item.get("fecha")
            resultados = item.get("resultados_obtenidos")

            if actividad:
                self._set_cell(ws, f"A{row}", self._coerce_value(actividad))
            if fecha:
                self._set_cell(ws, f"D{row}", self._coerce_value(fecha))
            if resultados:
                self._set_cell(ws, f"F{row}", self._coerce_value(resultados))

    @staticmethod
    def _adjust_textarea_heights(ws: Any, datos: dict[str, Any]) -> None:
        """
        Ajusta la altura de las filas que contienen texto largo en celdas textarea.

        LibreOffice headless no calcula altura dinámica para celdas con wrap_text,
        por lo que es necesario estimarla y establecerla explícitamente en openpyxl
        ANTES de pasar el archivo a LibreOffice.

        Lógica:
        - Se estima la cantidad de líneas en base al ancho efectivo de la celda.
        - Las celdas en col A tienen ~80 chars/línea (ancho estrecho).
        - Las celdas merge B:J tienen ~160 chars/línea (ancho amplio).
        - Cada línea ocupa ~12pt en Tahoma 8pt con interlineado.
        """
        # Ancho efectivo estimado por columna de inicio de la celda.
        # CRÍTICO: merges de ancho completo (A:J / B:J) caben ~160 chars/línea.
        # Usar 80 duplicaba la altura de fila y empujaba firmas a páginas huérfanas.
        CHARS_PER_LINE: dict[str, int] = {
            "A": 160,  # merges A:J de textareas oficiales (actividades, habilidades…)
            "B": 160,  # merge B:J (observaciones horario)
            "C": 150,  # merge C:J
            "G": 80,   # merge G:J (más estrecho)
        }
        LINE_HEIGHT_PT = 12.0  # Tahoma 8pt con interlineado ~1.5
        MIN_HEIGHT_PT = 30.0   # Mínimo 2 líneas visibles

        for path, celda in _TEXTAREA_CELLS.items():
            # Altura de B53 ya calculada sobre el texto compuesto (almuerzo+rem+obs)
            if path.endswith("observaciones_horario"):
                continue
            val = get_by_path(datos, path)
            if not val or not isinstance(val, str) or not val.strip():
                continue

            row_num, _ = coordinate_to_tuple(celda)
            col_letter = "".join(ch for ch in celda if ch.isalpha()).upper()
            # Solo la primera letra de columna (soporta AA…; aquí max = J)
            col_key = col_letter[0] if col_letter else "A"
            chars_per_line = CHARS_PER_LINE.get(col_key, 160)

            # Contar líneas explícitas (saltos de línea del usuario)
            explicit_lines = val.count("\n") + 1
            # Estimar líneas por wrap de texto
            wrap_lines = sum(
                max(1, -(-len(segment) // chars_per_line))
                for segment in val.split("\n")
            )
            total_lines = max(explicit_lines, wrap_lines)
            desired_height = max(MIN_HEIGHT_PT, total_lines * LINE_HEIGHT_PT)

            row_dim = ws.row_dimensions[row_num]
            current = row_dim.height or 15.0
            if desired_height > current:
                row_dim.height = float(desired_height)

            # Activar wrap_text en la celda destino
            cell = ws[celda]
            if type(cell).__name__ != "MergedCell":
                cell.alignment = Alignment(wrap_text=True, vertical="top")
            else:
                # Buscar la celda maestra del merge y aplicar alineación
                r, c = coordinate_to_tuple(celda)
                for rng in ws.merged_cells.ranges:
                    if rng.min_row <= r <= rng.max_row and rng.min_col <= c <= rng.max_col:
                        master = ws.cell(row=rng.min_row, column=rng.min_col)
                        master.alignment = Alignment(wrap_text=True, vertical="top")
                        break

    @staticmethod
    def _configure_signature_page_breaks(ws: Any) -> None:
        """
        Configura saltos de página y alturas de fila para mantener la sección de firmas
        unificada y visualmente correcta en el PDF.
        
        - Asegura que las 4 firmas (filas 96-114) aparezcan juntas
        - Ajusta alturas mínimas para espacios de firma adecuados
        - Configura un salto de página antes de la sección de firmas si es necesario
        """
        try:
            # ── Configurar alturas mínimas para la sección de firmas ──────────────────
            # Estas alturas aseguran espacios visuales apropiados para las firmas
            signature_row_heights = {
                96: 25,   # Título "8. FIRMAS DE RESPONSABILIDAD" 
                97: 20,   # Subtítulo "TUTOR ACADÉMICO DE PRÁCTICAS EPN"
                98: 18,   # Fecha de Revisión
                99: 35,   # Espacio para firma del tutor
                100: 18,  # Línea de separación
                101: 18,  # Título "Tutor"
                102: 18,  # Nombre del tutor
                103: 18,  # C.I. del tutor
                104: 25,  # Espacio adicional
                105: 20,  # Subtítulo "COMISIÓN DE PRÁCTICAS PREPROFESIONALES"
                106: 18,  # Fecha de Revisión (Comisión)
                107: 18,  # Fecha de Entrega
                108: 18,  # Fecha de Aprobación
                109: 35,  # Espacio para firma de la comisión
                110: 18,  # Título "Presidente de la Comisión..."
                111: 25,  # Espacio adicional
                112: 18,  # Nombre de la comisión
                113: 18,  # C.I. de la comisión
                114: 20,  # Fila final - espacio inferior
            }
            
            for row_num, height in signature_row_heights.items():
                if row_num <= ws.max_row:
                    current_height = ws.row_dimensions[row_num].height
                    # Solo ajustar si la altura actual es menor o nula
                    if current_height is None or current_height < height:
                        ws.row_dimensions[row_num].height = height
            
            # ── Configurar salto de página estratégico para firmas ──────────────────
            # Forzar que la sección de firmas comience en una página nueva
            # Esto garantiza que todas las 4 firmas aparezcan juntas
            ws.row_dimensions[95].page_break = True  # Salto antes de la fila 96 (firmas)
            
            # ── Optimización adicional: reducir espaciado excesivo en secciones previas ──
            # Para evitar que el contenido anterior sea demasiado extenso y empuje las firmas
            sections_to_optimize = [
                (80, 94),  # Sección antes de firmas - reducir espaciado excesivo
            ]
            
            for start_row, end_row in sections_to_optimize:
                for row_num in range(start_row, end_row + 1):
                    if row_num <= ws.max_row:
                        current_height = ws.row_dimensions[row_num].height
                        # Limitar altura máxima para evitar espaciado excesivo
                        if current_height and current_height > 30:
                            ws.row_dimensions[row_num].height = min(current_height, 25)
            
            logger.debug("Configuración de firmas aplicada: alturas ajustadas, salto de página en fila 95")
            
        except Exception as e:
            # No fallar el PDF si hay problemas con la configuración de firmas
            logger.warning("Error configurando saltos de página para firmas: %s", e)

    @staticmethod
    def _apply_print_setup(ws: Any, config: ConfigPlantilla) -> None:
        """
        Configura el área de impresión y el page setup para que LibreOffice
        genere un PDF A4 Portrait sin cortes horizontales y con márgenes precisos.

        IMPORTANTE — Diagnóstico de defectos corregidos en esta versión:
        - La plantilla base tiene `scale=74`, que debe anularse explícitamente
          con `scale=None` para que `fitToWidth=1` tenga efecto real en LibreOffice.
        - La plantilla reporta max_column=11 (columna K vacía) pero el formulario
          es de 10 columnas (A:J). El print_area se fija explícitamente a A1:J114.
        - Los márgenes oficiales aprobados son 0.4" simétricos.
        """
        from openpyxl.worksheet.page import PageMargins

        # ── Área de impresión: SIEMPRE A1:J114 ───────────────────────────────────────
        # Hardcodeado a J (no dinámico) porque la plantilla reporta K por artefacto
        # de openpyxl, y LibreOffice incluye la columna K en blanco causando
        # desbordamiento horizontal del PDF.
        ws.print_area = "A1:J114"

        # ── Configuración de página ───────────────────────────────────────────────
        ws.page_setup.orientation = "portrait"
        ws.page_setup.paperSize = 9        # 9 = A4 en openpyxl
        ws.sheet_properties.pageSetUpPr.fitToPage = True
        # CRÍTICO: anular scale=74 de la plantilla ANTES de fitToWidth.
        # Si scale queda activo, LibreOffice ignora fitToWidth y corta márgenes.
        ws.page_setup.scale = None
        ws.page_setup.fitToWidth = 1       # Todo el ancho en 1 sola página
        ws.page_setup.fitToHeight = 0      # Alto fluye naturalmente (múltiples páginas OK)

        # ── Márgenes simétricos (pulgadas) — Comisión: 0.4" ─────────────────────
        ws.page_margins = PageMargins(
            top=0.4,
            bottom=0.4,
            left=0.4,
            right=0.4,
            header=0.2,
            footer=0.2,
        )

        # ── Encabezado institucional solo en la primera página ──────────────
        # No repetir filas 1:8 en cada hoja (print titles). El encabezado queda
        # únicamente como contenido de la primera página del PDF.
        ws.print_title_rows = None
        ws.print_title_cols = None

        logger.debug(
            "Page setup A4 aplicado: fitToWidth=1, scale=None, "
            "márgenes=0.4in, print_area=A1:J114, sin print_title_rows"
        )

    # ──────────────────────────────────────────────────────────────
    # PDF conversion
    # ──────────────────────────────────────────────────────────────

    @classmethod
    def _xlsx_to_pdf(cls, xlsx_path: Path, pdf_path: Path) -> None:
        soffice = cls._find_soffice()
        if soffice:
            cls._xlsx_to_pdf_libreoffice(soffice, xlsx_path, pdf_path)
            return

        if platform.system() == "Windows":
            cls._xlsx_to_pdf_excel_com(xlsx_path, pdf_path)
            return

        raise RuntimeError(
            "No se encontró LibreOffice (`soffice`/`libreoffice`) para convertir "
            "Excel a PDF. En Docker debe instalarse `libreoffice-calc-nogui`."
        )

    @staticmethod
    def _find_soffice() -> str | None:
        env_bin = os.environ.get("LIBREOFFICE_PATH") or os.environ.get("SOFFICE_BIN")
        if env_bin and Path(env_bin).exists():
            return env_bin

        for name in ("soffice", "libreoffice"):
            found = shutil.which(name)
            if found:
                return found

        if platform.system() == "Windows":
            candidates = [
                r"C:\Program Files\LibreOffice\program\soffice.exe",
                r"C:\Program Files (x86)\LibreOffice\program\soffice.exe",
            ]
            for path in candidates:
                if Path(path).exists():
                    return path
        return None

    @staticmethod
    def _xlsx_to_pdf_libreoffice(soffice: str, xlsx_path: Path, pdf_path: Path) -> None:
        """Convierte xlsx → pdf con LibreOffice headless."""
        out_dir = pdf_path.parent
        out_dir.mkdir(parents=True, exist_ok=True)

        # Perfil único evita bloqueos si hay conversiones concurrentes
        profile_dir = Path(tempfile.mkdtemp(prefix=f"lo_profile_{uuid.uuid4().hex}_"))
        profile_url = "file:///" + quote(profile_dir.resolve().as_posix())

        cmd = [
            soffice,
            f"-env:UserInstallation={profile_url}",
            "--headless",
            "--nologo",
            "--nofirststartwizard",
            "--norestore",
            "--convert-to",
            # Filtro explícito Calc: LibreOffice respeta fitToWidth / print_area
            # del XLSX. Sin él, usa impresora por defecto e ignora page_setup.
            "pdf:calc_pdf_Export",
            "--outdir",
            str(out_dir.resolve()),
            str(xlsx_path.resolve()),
        ]

        logger.info("Convirtiendo a PDF con LibreOffice: %s", soffice)
        try:
            result = subprocess.run(
                cmd,
                check=False,
                capture_output=True,
                text=True,
                timeout=180,
            )
        except subprocess.TimeoutExpired as exc:
            raise RuntimeError(
                "LibreOffice agotó el tiempo al convertir el Excel a PDF."
            ) from exc
        finally:
            shutil.rmtree(profile_dir, ignore_errors=True)

        produced = out_dir / f"{xlsx_path.stem}.pdf"
        if result.returncode != 0 or not produced.exists():
            stderr = (result.stderr or "").strip()
            stdout = (result.stdout or "").strip()
            logger.error(
                "LibreOffice falló (code=%s). stdout=%s stderr=%s",
                result.returncode, stdout[:500], stderr[:500],
            )
            raise RuntimeError(
                "Error al convertir Excel a PDF con LibreOffice: "
                f"{stderr or stdout or f'exit {result.returncode}'}"
            )

        if produced.resolve() != pdf_path.resolve():
            produced.replace(pdf_path)

        logger.info("PDF generado (LibreOffice): %s", pdf_path)

    @staticmethod
    def _xlsx_to_pdf_excel_com(xlsx_path: Path, pdf_path: Path) -> None:
        """Fallback Windows: Excel COM (`pywin32`)."""
        try:
            import pythoncom  # type: ignore[import]
            import win32com.client  # type: ignore[import]

            pythoncom.CoInitialize()
        except ImportError as exc:
            raise RuntimeError(
                "No hay LibreOffice ni pywin32 disponible para exportar PDF. "
                "Instala LibreOffice o ejecuta: pip install pywin32"
            ) from exc

        excel = None
        wb = None
        try:
            excel = win32com.client.Dispatch("Excel.Application")
            excel.Visible = False
            excel.DisplayAlerts = False

            wb = excel.Workbooks.Open(str(xlsx_path.resolve()))
            ws_com = wb.Worksheets(1)

            # Configurar a través de COM también (doble seguro)
            ws_com.PageSetup.Orientation = 1       # xlPortrait
            ws_com.PageSetup.PaperSize = 9         # xlPaperA4
            ws_com.PageSetup.FitToPagesWide = 1
            ws_com.PageSetup.FitToPagesTall = False
            ws_com.PageSetup.Zoom = False
            ws_com.PageSetup.TopMargin = excel.InchesToPoints(0.4)
            ws_com.PageSetup.BottomMargin = excel.InchesToPoints(0.4)
            ws_com.PageSetup.LeftMargin = excel.InchesToPoints(0.4)
            ws_com.PageSetup.RightMargin = excel.InchesToPoints(0.4)
            ws_com.PageSetup.HeaderMargin = excel.InchesToPoints(0.2)
            ws_com.PageSetup.FooterMargin = excel.InchesToPoints(0.2)

            wb.ExportAsFixedFormat(
                Type=0,
                Filename=str(pdf_path.resolve()),
                Quality=0,
                IncludeDocProperties=True,
                IgnorePrintAreas=False,
                OpenAfterPublish=False,
            )
            logger.info("PDF generado (Excel COM): %s", pdf_path)
        except Exception as exc:
            logger.exception("Error al convertir xlsx a PDF via COM")
            raise RuntimeError(f"Error al exportar PDF via Excel COM: {exc}") from exc
        finally:
            if wb is not None:
                try:
                    wb.Close(SaveChanges=False)
                except Exception:
                    pass
            if excel is not None:
                try:
                    excel.Quit()
                except Exception:
                    pass
            try:
                import pythoncom  # type: ignore[import]
                pythoncom.CoUninitialize()
            except Exception:
                pass
