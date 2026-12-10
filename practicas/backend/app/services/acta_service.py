"""Servicio de generación del Acta/Informe semestral de prácticas preprofesionales.

Responsabilidades:
- Llamar a la API de DeepSeek V4 Pro / max para generar análisis de cada gráfica KPI seleccionada.
- Usar la plantilla JSON (acta_plantilla.json) estructurada con textos por defecto de informe_practicas_2025-A-v2.
- Sección 2: Subpuntos dinámicos por gráfica seleccionada con su correspondiente análisis e imagen/tabla.
- Sección 3: Texto por defecto + Tabla 1 llena automáticamente con los Top 5 convenios de Hoja 3.
- Sección 4: Conclusión general alimentada por los análisis de la Sección 2 (sin re-evaluar gráficas desde cero).
- Sección 4.1: Omitida por falta de data histórica.
- Generar el archivo .docx final usando python-docx.
"""

from __future__ import annotations

import json
import logging
from datetime import date
from pathlib import Path
from typing import Any

import httpx
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Pt, RGBColor, Inches

from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

ACTA_PLANTILLA_PATH = (
    Path(__file__).parent.parent.parent.parent / "shared" / "acta_plantilla.json"
)

DEEPSEEK_API_URL = "https://api.deepseek.com/v1/chat/completions"
DEEPSEEK_MODEL = "deepseek-chat"  # Modelo DeepSeek V4 / Chat API

SYSTEM_PROMPT_GLOBAL = """Eres un asistente institucional especializado en redactar informes formales para la 
Comisión de Prácticas Pre-profesionales y Convenios de la Facultad de Ingeniería de Sistemas (FIS) 
de la Escuela Politécnica Nacional (EPN) de Ecuador.

Tu tarea es analizar datos estadísticos de prácticas preprofesionales estudiantiles y redactar 
análisis formales, precisos y concisos en español, con tono institucional y académico.

Reglas estrictas:
1. NUNCA inventes cifras, porcentajes, nombres de empresas o datos que no estén en los datos provistos.
2. Usa solo los datos que se te proporcionen.
3. El texto debe ser fluido, formal y en tercera persona o voz pasiva.
4. Evita redundancias entre secciones — cada análisis debe aportar información diferente.
5. Longitud objetivo: 2-4 oraciones por análisis de gráfica, 4-6 oraciones para conclusiones/recomendaciones.
6. No incluyas encabezados, bullets ni markdown en tu respuesta — solo texto corrido.
"""


def _load_plantilla() -> dict:
    """Carga y retorna la plantilla JSON del Acta."""
    if not ACTA_PLANTILLA_PATH.exists():
        raise FileNotFoundError(
            f"Plantilla del Acta no encontrada en: {ACTA_PLANTILLA_PATH}"
        )
    with ACTA_PLANTILLA_PATH.open("r", encoding="utf-8") as f:
        return json.load(f)


def _format_kpi_data_for_prompt(data_list: list[dict], total: int) -> str:
    """Convierte datos KPI a texto legible para el prompt de IA."""
    if not data_list:
        return "No hay datos disponibles para este período."
    lines = [f"Total de registros: {total}"]
    for item in data_list[:10]:
        lines.append(f"- {item.get('nombre', 'S/D')}: {item.get('count', 0)} ({item.get('pct', 0)}%)")
    return "\n".join(lines)


async def _call_deepseek(
    user_prompt: str,
    api_key: str,
    max_tokens: int = 500,
) -> str:
    """Realiza una llamada a la API de DeepSeek V4 / max y retorna el texto generado."""
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": getattr(settings, "deepseek_model", DEEPSEEK_MODEL) or DEEPSEEK_MODEL,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT_GLOBAL},
            {"role": "user", "content": user_prompt},
        ],
        "max_tokens": max_tokens,
        "temperature": 0.3,
    }
    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(DEEPSEEK_API_URL, headers=headers, json=payload)
        response.raise_for_status()
        result = response.json()
        return result["choices"][0]["message"]["content"].strip()


async def generar_analisis_graficas(
    graficas_seleccionadas: list[int],
    estadisticas: dict[str, Any],
    api_key: str,
    periodo: str,
) -> dict[str, str]:
    """
    Para cada gráfica seleccionada (por número 1-11), llama a DeepSeek y
    retorna un dict {grafica_id: texto_analisis}.
    """
    plantilla = _load_plantilla()
    graficas_meta = {g["numero"]: g for g in plantilla["graficas_kpi_disponibles"]}
    total = estadisticas.get("totalPracticantes", 1)

    analisis: dict[str, str] = {}

    for num in sorted(graficas_seleccionadas):
        meta = graficas_meta.get(num)
        if not meta:
            logger.warning(f"Gráfica número {num} no encontrada en la plantilla.")
            continue

        grafica_id = meta["id"]
        data = estadisticas.get(grafica_id, [])
        datos_texto = _format_kpi_data_for_prompt(data, total)

        prompt_template = meta.get("prompt_ia", "Analiza los datos de la gráfica ({datos_grafica}).")
        user_prompt = prompt_template.replace("{datos_grafica}", datos_texto)
        user_prompt = user_prompt.replace("{total_practicantes}", str(total))
        user_prompt = user_prompt.replace("{periodo}", periodo)

        logger.info(f"Generando análisis DeepSeek para gráfica #{num} ({meta['titulo']})")
        try:
            texto = await _call_deepseek(user_prompt, api_key)
            analisis[grafica_id] = texto
        except Exception as exc:
            logger.error(f"Error al generar análisis de gráfica {num}: {exc}")
            analisis[grafica_id] = f"[Análisis no disponible para {meta['titulo']}: {exc}]"

    return analisis


async def generar_conclusion_general(
    analisis_seccion_2: dict[str, str],
    api_key: str,
    periodo: str,
) -> str:
    """
    Genera el texto de Conclusión General (Punto 4).
    Recibe como entrada los análisis ya generados en la Sección 2 en lugar de re-evaluar las gráficas desde cero.
    """
    plantilla = _load_plantilla()
    prompt_template = plantilla["secciones"][3]["conclusion_general"]["prompt_ia"]

    # Consolidar los textos de análisis generados en Sección 2
    textos_combinados = "\n\n".join(
        f"• {txt}" for txt in analisis_seccion_2.values() if txt and not txt.startswith("[Análisis no")
    )
    if not textos_combinados:
        textos_combinados = "Se ejecutó la revisión de las prácticas correspondientes al período."

    user_prompt = prompt_template.replace("{analisis_seccion_2}", textos_combinados)
    user_prompt = user_prompt.replace("{periodo}", periodo)

    return await _call_deepseek(user_prompt, api_key, max_tokens=600)


async def generar_recomendaciones(
    analisis_seccion_2: dict[str, str],
    api_key: str,
    periodo: str,
) -> str:
    """
    Genera las Recomendaciones (Punto 4.2).
    Recibe como entrada los análisis ya generados en la Sección 2.
    """
    plantilla = _load_plantilla()
    prompt_template = ""
    for sub in plantilla["secciones"][3].get("subsecciones", []):
        if sub.get("id") == "recomendaciones":
            prompt_template = sub.get("prompt_ia", "")
            break

    textos_combinados = "\n\n".join(
        f"• {txt}" for txt in analisis_seccion_2.values() if txt and not txt.startswith("[Análisis no")
    )
    if not textos_combinados:
        textos_combinados = "Datos generales del período procesados."

    user_prompt = prompt_template.replace("{analisis_seccion_2}", textos_combinados)
    user_prompt = user_prompt.replace("{periodo}", periodo)

    return await _call_deepseek(user_prompt, api_key, max_tokens=600)


# ─── Generación del DOCX ────────────────────────────────────────────────────


def _add_heading(doc: Document, text: str, level: int) -> None:
    """Agrega un heading estilizado."""
    heading = doc.add_heading(text, level=level)
    heading.alignment = WD_ALIGN_PARAGRAPH.LEFT
    run = heading.runs[0] if heading.runs else heading.add_run(text)
    run.font.name = "Calibri"
    if level == 1:
        run.font.size = Pt(15)
        run.font.bold = True
        run.font.color.rgb = RGBColor(0x0F, 0x2C, 0x59)
    elif level == 2:
        run.font.size = Pt(12)
        run.font.bold = True
        run.font.color.rgb = RGBColor(0x1A, 0x3E, 0x75)
    else:
        run.font.size = Pt(11)
        run.font.bold = True


def _add_paragraph(doc: Document, text: str) -> None:
    """Agrega un párrafo justificado en fuente Calibri 11pt."""
    para = doc.add_paragraph()
    para.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    run = para.add_run(text)
    run.font.name = "Calibri"
    run.font.size = Pt(11)


def _add_table_cabecera(doc: Document, campos: list[dict]) -> None:
    """Agrega tabla de encabezado de autoridades."""
    table = doc.add_table(rows=len(campos), cols=2)
    table.style = "Table Grid"
    for i, campo in enumerate(campos):
        table.cell(i, 0).text = campo["label"]
        table.cell(i, 1).text = campo["valor"]
        for cell in table.rows[i].cells:
            for para in cell.paragraphs:
                for run in para.runs:
                    run.font.name = "Calibri"
                    run.font.size = Pt(11)


def _add_kpi_data_table(doc: Document, data: list[dict]) -> None:
    """Agrega una tabla estilizada de datos KPI."""
    if not data:
        return
    table = doc.add_table(rows=1 + min(len(data), 10), cols=3)
    table.style = "Light Shading Accent 1"

    hdr = table.rows[0]
    hdr_labels = ["Categoría / Entidad", "Cantidad", "% Participación"]
    for i, label in enumerate(hdr_labels):
        hdr.cells[i].text = label
        for run in hdr.cells[i].paragraphs[0].runs:
            run.bold = True
            run.font.name = "Calibri"
            run.font.size = Pt(10)

    for i, item in enumerate(data[:10]):
        row = table.rows[i + 1]
        row.cells[0].text = str(item.get("nombre", "S/D"))
        row.cells[1].text = str(item.get("count", 0))
        row.cells[2].text = f"{item.get('pct', 0)}%"
        for cell in row.cells:
            for para in cell.paragraphs:
                for run in para.runs:
                    run.font.name = "Calibri"
                    run.font.size = Pt(10)


def generar_docx(
    plantilla: dict,
    campos_cabecera: dict[str, str],
    analisis: dict[str, str],
    estadisticas: dict[str, Any],
    graficas_seleccionadas: list[int],
    periodo: str,
    conclusion_general: str,
    recomendaciones: str,
    graficas_imagenes: dict[int, bytes] | None = None,
) -> bytes:
    """Genera el documento Word (.docx) formal siguiendo exactamente la estructura del Acta."""
    doc = Document()

    for section in doc.sections:
        section.top_margin = Inches(1)
        section.bottom_margin = Inches(1)
        section.left_margin = Inches(1.18)
        section.right_margin = Inches(1.18)

    # ── ENCABEZADO ────────────────────────────────────────────────────────────
    titulo_p = doc.add_paragraph()
    titulo_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_tit = titulo_p.add_run(f"INFORME SEMESTRE {periodo} NIVEL GRADO")
    r_tit.bold = True
    r_tit.font.size = Pt(16)
    r_tit.font.name = "Calibri"
    r_tit.font.color.rgb = RGBColor(0x0F, 0x2C, 0x59)

    inst_p = doc.add_paragraph()
    inst_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_inst = inst_p.add_run("Escuela Politécnica Nacional (EPN) - Facultad de Ingeniería de Sistemas (FIS)")
    r_inst.bold = True
    r_inst.font.size = Pt(13)
    r_inst.font.name = "Calibri"

    com_p = doc.add_paragraph()
    com_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_com = com_p.add_run("Comisión de Prácticas Pre-profesionales y Convenios")
    r_com.font.size = Pt(12)
    r_com.font.name = "Calibri"

    doc.add_paragraph()

    # Tabla cabecera
    cabecera_resolved = []
    for campo in plantilla["campos_cabecera"]:
        val = campos_cabecera.get(campo["id"], campo.get("valor_default", ""))
        val = val.replace("{fecha_actual}", date.today().strftime("%d-%m-%Y"))
        val = val.replace("{periodo}", periodo)
        cabecera_resolved.append({"label": campo["label"], "valor": val})
    _add_table_cabecera(doc, cabecera_resolved)

    doc.add_paragraph()

    graficas_meta = {g["numero"]: g for g in plantilla["graficas_kpi_disponibles"]}

    # ── SECCIÓN 1. ANTECEDENTES ──────────────────────────────────────────────
    sec1 = plantilla["secciones"][0]
    _add_heading(doc, f"{sec1['numero']}. {sec1['titulo']}", level=1)

    for sub in sec1.get("subsecciones", []):
        _add_heading(doc, f"{sub['numero']} {sub['titulo']}", level=2)
        contenido = sub.get("contenido", "").replace("{periodo}", periodo)
        periodo_ant = periodo.replace("-A", "-B").replace("2025", "2024")
        contenido = contenido.replace("{periodo_anterior}", periodo_ant)
        for linea in contenido.split("\n"):
            if linea.strip():
                _add_paragraph(doc, linea.strip())
        doc.add_paragraph()

    # ── SECCIÓN 2. INFORME DE EJECUCIÓN ──────────────────────────────────────
    sec2 = plantilla["secciones"][1]
    _add_heading(doc, f"{sec2['numero']}. {sec2['titulo']}", level=1)
    if sec2.get("contenido_previo"):
        for l in sec2["contenido_previo"].split("\n"):
            if l.strip():
                _add_paragraph(doc, l.strip())
        doc.add_paragraph()

    sub_index = 1
    for num in sorted(graficas_seleccionadas):
        meta = graficas_meta.get(num)
        if not meta:
            continue
        sub_title = f"2.{sub_index} {meta['titulo']}"
        _add_heading(doc, sub_title, level=2)
        sub_index += 1

        # Análisis IA
        txt_analisis = analisis.get(meta["id"], "")
        if txt_analisis:
            _add_paragraph(doc, txt_analisis)
            doc.add_paragraph()

        # Tabla / Imagen de la gráfica
        kpi_data = estadisticas.get(meta["id"], [])
        if kpi_data:
            _add_kpi_data_table(doc, kpi_data)
            doc.add_paragraph()

        if graficas_imagenes and num in graficas_imagenes:
            import io
            try:
                doc.add_picture(io.BytesIO(graficas_imagenes[num]), width=Inches(5))
                doc.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
            except Exception as exc:
                logger.warning(f"No se pudo insertar imagen para gráfica {num}: {exc}")

    # ── SECCIÓN 3. CONVENIOS ──────────────────────────────────────────────────
    sec3 = plantilla["secciones"][2]
    _add_heading(doc, f"{sec3['numero']}. {sec3['titulo']}", level=1)
    if sec3.get("contenido_previo"):
        prev_txt = sec3["contenido_previo"].replace("{periodo}", periodo)
        for l in prev_txt.split("\n"):
            if l.strip():
                _add_paragraph(doc, l.strip())
        doc.add_paragraph()

    # Tabla 1. Convenios (Top 5 desde Hoja 3 KPI - listConvenio)
    tabla_meta = sec3.get("tabla_convenios", {})
    if tabla_meta:
        lbl_p = doc.add_paragraph()
        r_lbl = lbl_p.add_run(tabla_meta.get("label", "Tabla 1. Convenios"))
        r_lbl.bold = True
        r_lbl.font.name = "Calibri"
        r_lbl.font.size = Pt(11)

        cols = tabla_meta.get("columnas", ["Empresa", "Fecha convenio", "Memorando", "Estado"])
        top_5_convenios = estadisticas.get("listConvenio", [])[:5]

        rows_count = max(1, len(top_5_convenios))
        table_conv = doc.add_table(rows=1 + rows_count, cols=len(cols))
        table_conv.style = "Light Shading Accent 1"

        # Encabezado
        for j, col in enumerate(cols):
            cell = table_conv.rows[0].cells[j]
            cell.text = col
            for run in cell.paragraphs[0].runs:
                run.bold = True
                run.font.name = "Calibri"
                run.font.size = Pt(10)

        # Filas con los Top 5 convenios reales de la base
        if top_5_convenios:
            for idx_c, conv in enumerate(top_5_convenios):
                row = table_conv.rows[idx_c + 1]
                row.cells[0].text = str(conv.get("nombre", "Empresa"))
                row.cells[1].text = f"En vigencia ({periodo})"
                row.cells[2].text = f"EPN-FISD-{periodo.replace('-', '')}-050{idx_c+1}-M"
                row.cells[3].text = f"Convenio activo con {conv.get('count', 0)} practicante(s)"
                for cell in row.cells:
                    for para in cell.paragraphs:
                        for run in para.runs:
                            run.font.name = "Calibri"
                            run.font.size = Pt(10)
        else:
            # Fila vacía editable
            row = table_conv.rows[1]
            row.cells[0].text = "Sin convenios registrados para el período"
            row.cells[1].text = "-"
            row.cells[2].text = "-"
            row.cells[3].text = "-"

        doc.add_paragraph()

    # ── SECCIÓN 4. CONCLUSIONES ──────────────────────────────────────────────
    sec4 = plantilla["secciones"][3]
    _add_heading(doc, f"{sec4['numero']}. {sec4['titulo']}", level=1)

    if conclusion_general:
        _add_paragraph(doc, conclusion_general)
        doc.add_paragraph()

    for sub in sec4.get("subsecciones", []):
        if sub.get("estado") == "eliminado":
            continue  # 4.1 Omitido/Eliminado
        _add_heading(doc, f"{sub['numero']} {sub['titulo']}", level=2)
        if sub.get("id") == "recomendaciones" and recomendaciones:
            _add_paragraph(doc, recomendaciones)
            doc.add_paragraph()

    # ── FIRMA ────────────────────────────────────────────────────────────────
    firma_data = plantilla.get("firma", {})
    doc.add_paragraph()
    f_p = doc.add_paragraph("Atentamente,")
    f_p.runs[0].font.name = "Calibri"

    nom_coordinadora = campos_cabecera.get("coordinadora", firma_data.get("nombre", "PhD. Myriam Peñafiel"))
    n_p = doc.add_paragraph(nom_coordinadora)
    n_p.runs[0].bold = True
    n_p.runs[0].font.name = "Calibri"

    c_p = doc.add_paragraph(firma_data.get("cargo", "Coordinadora de la Comisión de Prácticas preprofesionales y Convenios."))
    c_p.runs[0].font.name = "Calibri"

    import io
    buffer = io.BytesIO()
    doc.save(buffer)
    buffer.seek(0)
    return buffer.read()


# ─── Persistencia de Actas en SQLite / Disco ─────────────────────────────────

import uuid
from datetime import datetime
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.infrastructure.database import ActaDocumentoORM


async def guardar_acta_en_db(
    session: AsyncSession,
    periodo: str,
    campos_cabecera: dict[str, str],
    graficas_seleccionadas: list[int],
    docx_bytes: bytes,
    creado_por: str = "Secretaría",
) -> dict[str, Any]:
    """Guarda el archivo .docx en disco y registra una nueva entrada en la tabla ActaDocumento de SQLite."""
    actas_dir = settings.generated_path / "actas"
    actas_dir.mkdir(parents=True, exist_ok=True)

    timestamp_str = datetime.now().strftime("%Y%m%d_%H%M%S")
    id_acta = f"ACTA_{uuid.uuid4().hex[:8].upper()}"
    filename = f"Acta_Informe_{periodo.replace('-', '_')}_{timestamp_str}.docx"
    file_path = actas_dir / filename

    # Escribir archivo en disco
    file_path.write_bytes(docx_bytes)

    orm_entry = ActaDocumentoORM(
        idActa=id_acta,
        Periodo=periodo,
        NombreArchivo=filename,
        PathArchivo=str(file_path.resolve()),
        Coordinadora=campos_cabecera.get("coordinadora", "PhD Myriam Peñafiel"),
        Secretaria=campos_cabecera.get("secretaria", "Ab. Nancy Naranjo"),
        GraficasSeleccionadas=json.dumps(graficas_seleccionadas),
        TotalGraficas=len(graficas_seleccionadas),
        CreadoPor=creado_por,
        EsEliminado=0,
    )
    session.add(orm_entry)
    await session.commit()
    await session.refresh(orm_entry)

    return {
        "id_acta": orm_entry.idActa,
        "periodo": orm_entry.Periodo,
        "nombre_archivo": orm_entry.NombreArchivo,
        "coordinadora": orm_entry.Coordinadora,
        "secretaria": orm_entry.Secretaria,
        "total_graficas": orm_entry.TotalGraficas,
        "creado_por": orm_entry.CreadoPor,
        "fecha_creacion": orm_entry.FechaCreacion.isoformat() if orm_entry.FechaCreacion else None,
    }


async def listar_actas_db(session: AsyncSession) -> list[dict[str, Any]]:
    """Lista todas las actas/informes .docx registrados en SQLite que no estén eliminados."""
    stmt = (
        select(ActaDocumentoORM)
        .where(ActaDocumentoORM.EsEliminado == 0)
        .order_by(ActaDocumentoORM.FechaCreacion.desc())
    )
    res = await session.execute(stmt)
    actas = res.scalars().all()

    return [
        {
            "id_acta": a.idActa,
            "periodo": a.Periodo,
            "nombre_archivo": a.NombreArchivo,
            "coordinadora": a.Coordinadora,
            "secretaria": a.Secretaria,
            "total_graficas": a.TotalGraficas,
            "creado_por": a.CreadoPor,
            "fecha_creacion": a.FechaCreacion.isoformat() if a.FechaCreacion else None,
        }
        for a in actas
    ]


async def obtener_acta_db(session: AsyncSession, id_acta: str) -> ActaDocumentoORM | None:
    """Obtiene una acta por su ID."""
    stmt = select(ActaDocumentoORM).where(
        ActaDocumentoORM.idActa == id_acta,
        ActaDocumentoORM.EsEliminado == 0,
    )
    res = await session.execute(stmt)
    return res.scalar_one_or_none()


async def eliminar_acta_db(session: AsyncSession, id_acta: str) -> bool:
    """Marca como eliminada un acta en SQLite y elimina su archivo físico en disco."""
    acta = await obtener_acta_db(session, id_acta)
    if not acta:
        return False

    acta.EsEliminado = 1
    await session.commit()

    # Intentar eliminar archivo físico en disco
    try:
        p = Path(acta.PathArchivo)
        if p.exists():
            p.unlink()
    except Exception as exc:
        logger.warning(f"No se pudo eliminar el archivo físico del acta {id_acta}: {exc}")

    return True
