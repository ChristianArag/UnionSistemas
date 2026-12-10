"""
Extracción de datos del Formulario F_AA_119 v4 desde PDF (pdfplumber).

Solo lógica de parseo interno. No altera endpoints ni esquemas.
Cada bloque de extracción está aislado en try/except: si falla o está
en blanco, se retorna "" / None / [] sin abortar el proceso.
"""

from __future__ import annotations

import base64
import hashlib
import io
import re
from typing import Any

import pdfplumber

from app.services.path_utils import set_by_path


class PdfExtractionError(Exception):
    """Excepción al extraer o validar un PDF del formulario F_AA_119 v4."""

    pass


# ─── Helpers de texto / celdas ────────────────────────────────────────────────


def clean_text(val: Any) -> str:
    """Normaliza celdas/None a string limpio."""
    if val is None:
        return ""
    return str(val).replace("\xa0", " ").strip()


def cell_join(val: Any) -> str:
    """Une saltos de línea internos de una celda en un solo espacio."""
    return re.sub(r"\s+", " ", clean_text(val))


def is_mark(val: Any) -> bool:
    """True si la celda contiene una marca X/x (con o sin ruido)."""
    t = clean_text(val).upper()
    if not t:
        return False
    return t == "X" or bool(re.search(r"\bX\b", t))


def normalize_time(val: Any) -> str:
    """
    Convierte celdas de horario a HH:MM.
    Descarta placeholders 'hh:mm' y basura no horaria.
    """
    try:
        t = clean_text(val)
        if not t:
            return ""
        low = t.lower().replace(" ", "")
        if low in {"hh:mm", "h:mm", "--:--", "-"}:
            return ""
        m = re.search(r"(\d{1,2}):(\d{2})", t)
        if not m:
            return ""
        return f"{int(m.group(1)):02d}:{m.group(2)}"
    except Exception:
        return ""


def _parse_raw_date(d_str: Any) -> tuple[int, int, int] | None:
    """Extrae (a, b, year) de una fecha d/m/y o m/d/y. None si no parsea."""
    try:
        t = clean_text(d_str)
        if not t:
            return None
        m = re.match(r"^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$", t)
        if not m:
            return None
        return int(m.group(1)), int(m.group(2)), int(m.group(3))
    except Exception:
        return None


def _date_force_mode(a: int, b: int) -> str | None:
    """
    'dmy' si el primer número > 12 (día claro).
    'mdy' si el segundo > 12 (día claro en estilo US).
    None si es ambiguo (ambos <= 12).
    """
    if a > 12:
        return "dmy"
    if b > 12:
        return "mdy"
    return None


def _parts_to_iso(a: int, b: int, year: int, mode: str) -> str:
    if mode == "dmy":
        day, month = a, b
    else:
        month, day = a, b
    if not (1 <= month <= 12 and 1 <= day <= 31):
        return ""
    return f"{year:04d}-{month:02d}-{day:02d}"


def to_iso_date(d_str: Any, *, prefer: str = "dmy") -> str:
    """
    Normaliza fechas a YYYY-MM-DD.
    - a>12 → DMY (18/8/2025)
    - b>12 → MDY (7/23/2024)
    - Ambiguo (5/9/2025): por defecto DMY (formularios EPN/Ecuador).
      Usar prefer='mdy' solo cuando el contexto del par lo indique.
    """
    try:
        t = clean_text(d_str)
        if not t:
            return ""
        raw = _parse_raw_date(t)
        if not raw:
            return t
        a, b, year = raw
        force = _date_force_mode(a, b)
        mode = force or (prefer if prefer in ("dmy", "mdy") else "dmy")
        iso = _parts_to_iso(a, b, year, mode)
        return iso or t
    except Exception:
        return clean_text(d_str)


def resolve_iso_date_pair(inicio_raw: Any, fin_raw: Any) -> tuple[str, str]:
    """
    Resuelve Inicio/Terminación como par coherente.

    Si una fecha fuerza MDY (p.ej. 7/23/2024) o DMY (p.ej. 18/8/2025),
    las ambiguas del mismo par usan ese modo. Así:
      7/23/2024 + 10/11/2024 → 2024-07-23 / 2024-10-11 (MDY)
      18/8/2025 + 5/9/2025   → 2025-08-18 / 2025-09-05 (DMY)
    """
    ini_s, fin_s = clean_text(inicio_raw), clean_text(fin_raw)
    ri, rf = _parse_raw_date(ini_s), _parse_raw_date(fin_s)

    if not ri and not rf:
        return to_iso_date(ini_s), to_iso_date(fin_s)
    if ri and not rf:
        return to_iso_date(ini_s), to_iso_date(fin_s)
    if rf and not ri:
        return to_iso_date(ini_s), to_iso_date(fin_s)

    assert ri is not None and rf is not None
    force_i, force_f = _date_force_mode(ri[0], ri[1]), _date_force_mode(rf[0], rf[1])

    mode: str
    if force_i and force_f and force_i != force_f:
        # Cada una con su fuerza propia
        return (
            _parts_to_iso(ri[0], ri[1], ri[2], force_i) or to_iso_date(ini_s),
            _parts_to_iso(rf[0], rf[1], rf[2], force_f) or to_iso_date(fin_s),
        )
    if force_i or force_f:
        mode = force_i or force_f  # type: ignore[assignment]
    else:
        # Ambas ambiguas: probar DMY y MDY; preferir el par con fin >= inicio
        dmy = (
            _parts_to_iso(ri[0], ri[1], ri[2], "dmy"),
            _parts_to_iso(rf[0], rf[1], rf[2], "dmy"),
        )
        mdy = (
            _parts_to_iso(ri[0], ri[1], ri[2], "mdy"),
            _parts_to_iso(rf[0], rf[1], rf[2], "mdy"),
        )
        dmy_ok = bool(dmy[0] and dmy[1] and dmy[1] >= dmy[0])
        mdy_ok = bool(mdy[0] and mdy[1] and mdy[1] >= mdy[0])
        if dmy_ok and not mdy_ok:
            return dmy
        if mdy_ok and not dmy_ok:
            return mdy
        # Empate o ambos inválidos: default Ecuador DMY
        return dmy if dmy[0] and dmy[1] else mdy

    return (
        _parts_to_iso(ri[0], ri[1], ri[2], mode) or to_iso_date(ini_s),
        _parts_to_iso(rf[0], rf[1], rf[2], mode) or to_iso_date(fin_s),
    )


def table_blob(table: list[list[Any]] | None) -> str:
    """Concatena el contenido de una tabla para búsquedas de encabezado."""
    if not table:
        return ""
    parts: list[str] = []
    for row in table:
        for c in row or []:
            if c:
                parts.append(str(c))
    return " ".join(parts).upper()


def find_tables(all_tables: list, *needles: str) -> list:
    """Devuelve tablas cuyo blob contiene TODOS los needles (case-insensitive)."""
    found = []
    needles_u = [n.upper() for n in needles]
    for table in all_tables:
        blob = table_blob(table)
        if all(n in blob for n in needles_u):
            found.append(table)
    return found


def slice_between(
    text: str,
    start_patterns: list[str],
    end_patterns: list[str],
) -> str:
    """
    Recorta el texto entre el primer inicio encontrado y el primer fin posterior.
    Usa re.DOTALL implícito vía índices (soporta multilínea).
    """
    try:
        if not text:
            return ""
        start_idx = -1
        start_len = 0
        for pat in start_patterns:
            m = re.search(pat, text, re.IGNORECASE)
            if m and (start_idx < 0 or m.start() < start_idx):
                start_idx = m.end()
                start_len = m.end() - m.start()
                _ = start_len  # silence lint
        if start_idx < 0:
            return ""

        rest = text[start_idx:]
        end_idx = len(rest)
        for pat in end_patterns:
            m = re.search(pat, rest, re.IGNORECASE)
            if m and m.start() < end_idx:
                end_idx = m.start()
        return clean_text(rest[:end_idx])
    except Exception:
        return ""


# ─── Parsers críticos (bugs 1–3) ──────────────────────────────────────────────


def parse_horario_semanal(all_tables: list) -> dict[str, Any]:
    """
    BUG 1 — Aísla la matriz del Horario Semanal vía extract_tables().

    Busca la tabla que contiene Lunes…Domingo + filas Inicio/Fin.
    NO usa texto plano (evita derrame hacia Observaciones).
    """
    result: dict[str, Any] = {
        "horario": {d: {"inicio": "", "fin": ""} for d in (
            "lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"
        )},
        "total_horas_semanales": None,
        "fecha_inicio": "",
        "fecha_terminacion": "",
        "observaciones": "",
        "horas_practicas": None,
        "pasantia_si": "",
        "pasantia_no": "",
        "valor_mensual": "",
        "principales_actividades": "",
        "area_asignada": "",
    }

    try:
        candidatos = find_tables(all_tables, "LUNES", "MARTES") or find_tables(
            all_tables, "HORARIO SEMANAL"
        )
        if not candidatos:
            return result

        # Preferir la tabla más completa (la de actividades suele ser la mayor)
        table = max(candidatos, key=lambda t: len(t) if t else 0)
        dias_keys = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"]

        for row in table:
            if not row:
                continue
            label = cell_join(row[0]).lower()

            # Área asignada
            if "área asignada" in label or "area asignada" in label:
                # valor suele estar en col 2
                for c in row[1:]:
                    v = cell_join(c)
                    if v:
                        result["area_asignada"] = v
                        break

            # Fechas reporte (raw → resolver como par DMY/MDY coherente)
            row_txt = " ".join(cell_join(c) for c in row if c)
            if re.search(r"Inicio:\s*\S+", row_txt, re.I) and re.search(r"Terminaci", row_txt, re.I):
                raw_ini, raw_fin = "", ""
                m_ini = re.search(r"Inicio:\s*(\S+)", row_txt, re.I)
                m_fin = re.search(r"Terminaci[oó]n:\s*(\S+)", row_txt, re.I)
                if m_ini:
                    raw_ini = m_ini.group(1)
                if m_fin:
                    raw_fin = m_fin.group(1)
                # También celdas sueltas: ['Reporte', None, 'Inicio:', '7/23/2024', ...]
                for i, c in enumerate(row):
                    cv = cell_join(c).lower()
                    if cv.startswith("inicio") and i + 1 < len(row):
                        nxt = cell_join(row[i + 1])
                        if re.match(r"\d", nxt or ""):
                            raw_ini = nxt
                    if "terminaci" in cv and i + 1 < len(row):
                        nxt = cell_join(row[i + 1])
                        if re.match(r"\d", nxt or ""):
                            raw_fin = nxt
                iso_ini, iso_fin = resolve_iso_date_pair(raw_ini, raw_fin)
                if iso_ini:
                    result["fecha_inicio"] = iso_ini
                if iso_fin:
                    result["fecha_terminacion"] = iso_fin

            # Fila INICIO (no "Hora Inicio Almuerzo")
            if label == "inicio" or (label.startswith("inicio") and "almuerzo" not in label):
                for i, dia in enumerate(dias_keys):
                    col = i + 1
                    if col < len(row):
                        result["horario"][dia]["inicio"] = normalize_time(row[col])

            # Fila FIN (no almuerzo)
            if label == "fin" or (label.startswith("fin") and "almuerzo" not in label):
                for i, dia in enumerate(dias_keys):
                    col = i + 1
                    if col < len(row):
                        result["horario"][dia]["fin"] = normalize_time(row[col])

            # TOTAL HORAS SEMANALES suele estar en la columna final de filas de almuerzo
            if "almuerzo" in label or "hora inicio" in label:
                for c in reversed(row):
                    v = clean_text(c)
                    if v.isdigit():
                        result["total_horas_semanales"] = int(v)
                        break

            # Observaciones: SOLO la celda de texto de esa fila (sin horas)
            if label.startswith("observaciones"):
                obs_parts = []
                for c in row[1:]:
                    v = clean_text(c)
                    if v:
                        obs_parts.append(v)
                # Si el label trae texto pegado "Observaciones: ...", no aplica aquí
                result["observaciones"] = clean_text("\n".join(obs_parts))

            # Número total de horas
            if "número total de horas" in label or "numero total de horas" in label:
                for c in reversed(row):
                    v = clean_text(c)
                    if v.isdigit():
                        result["horas_practicas"] = int(v)
                        break

            # Pasantías pagadas
            if "pasant" in label:
                # Estructura: ['Pasantías pagadas', None, 'SI', '', 'NO', 'x', 'VALOR...', '', None]
                cells = [cell_join(c) for c in row]
                si_idx = next((i for i, c in enumerate(cells) if c.upper() == "SI"), -1)
                no_idx = next((i for i, c in enumerate(cells) if c.upper() == "NO"), -1)
                if si_idx >= 0 and si_idx + 1 < len(row) and is_mark(row[si_idx + 1]):
                    result["pasantia_si"] = "X"
                if no_idx >= 0 and no_idx + 1 < len(row) and is_mark(row[no_idx + 1]):
                    result["pasantia_no"] = "X"
                # Valor mensual: celda después de VALOR MENSUAL CANCELADO
                for i, c in enumerate(cells):
                    if "VALOR" in c.upper() and "MENSUAL" in c.upper():
                        if i + 1 < len(row):
                            result["valor_mensual"] = cell_join(row[i + 1])
                        break
                # Fallback: última celda no vacía que no sea SI/NO/x/VALOR
                if not result["valor_mensual"]:
                    for c in reversed(cells):
                        cu = c.upper()
                        if c and cu not in {"SI", "NO", "X"} and "VALOR" not in cu and "PASANT" not in cu:
                            if re.search(r"\d", c):
                                result["valor_mensual"] = c
                                break

            # Principales actividades (fila siguiente a la etiqueta o misma celda)
            if "principales actividades" in label:
                for c in row[1:]:
                    v = clean_text(c)
                    if v:
                        result["principales_actividades"] = v
                        break

        # Fila de texto de actividades a veces viene en la fila siguiente
        if not result["principales_actividades"]:
            for i, row in enumerate(table):
                if not row:
                    continue
                if "principales actividades" in cell_join(row[0]).lower():
                    if i + 1 < len(table) and table[i + 1]:
                        result["principales_actividades"] = clean_text(table[i + 1][0])
                    break

    except Exception:
        pass

    return result


def parse_observaciones_horario_fallback(full_text: str) -> str:
    """
    Fallback textual SOLO si la tabla no trajo observaciones.
    Captura desde 'Observaciones:' hasta 'Número total de horas de prácticas:'.
    Limpia residuos de horas (hh:mm / Inicio / Fin) por si el texto plano derramó.
    """
    try:
        block = slice_between(
            full_text,
            start_patterns=[
                r"Observaciones:\s*",
            ],
            end_patterns=[
                r"N[uú]mero total de horas de pr[aá]cticas\s*:",
                r"Pasant[ií]as pagadas",
                r"6\.\s*SEGUIMIENTO",
            ],
        )
        if not block:
            return ""
        # Si el bloque parece ser solo la etiqueta vacía de otra sección, descartar
        # Eliminar líneas que son claramente filas de horario
        lines = []
        for line in block.splitlines():
            ln = line.strip()
            if not ln:
                continue
            if re.match(r"^(Inicio|Fin|Hora\s+Inicio|Hora\s+Fin|Lunes|Martes)", ln, re.I):
                continue
            if re.fullmatch(r"[\d:\shhmmHHMM\-]+", ln.replace(":", "")):
                continue
            lines.append(ln)
        text = clean_text(" ".join(lines))
        # Quitar secuencias horarias sueltas residuales
        text = re.sub(r"\b\d{1,2}:\d{2}\b", "", text)
        text = re.sub(r"\bhh:mm\b", "", text, flags=re.I)
        text = re.sub(r"\s{2,}", " ", text).strip()
        return text
    except Exception:
        return ""


def parse_habilidades(full_text: str, all_tables: list) -> str:
    """
    BUG 2 — Campo multilínea 'Habilidades, destrezas...'.

    El PDF oficial tiene TYPOS: 'conocimiendos' y 'reallización'.
    Se busca EXACTAMENTE esa cadena (con tolerancia a tildes/encoding)
    y se corta ANTES de la pregunta del tutor EPN.
    """
    try:
        # 1) Preferir celda de tabla (aislada, sin derrames)
        for table in find_tables(all_tables, "HABILIDADES") or all_tables:
            for i, row in enumerate(table or []):
                if not row:
                    continue
                head = cell_join(row[0]).lower()
                if "habilidades" in head and ("conocimiendos" in head or "conocimientos" in head):
                    # Texto en misma celda tras ":"
                    after = ""
                    if ":" in clean_text(row[0]):
                        after = clean_text(row[0].split(":", 1)[1])
                    if after:
                        return after
                    # O en la fila siguiente (estructura típica F_AA_119)
                    if i + 1 < len(table) and table[i + 1]:
                        return clean_text(table[i + 1][0])
                    for c in row[1:]:
                        v = clean_text(c)
                        if v:
                            return v

        # 2) String slicing / Regex DOTALL con typos oficiales
        start_patterns = [
            # Typo oficial exacto (d en conocimiendos + doble l en reallización)
            r"Habilidades,\s*destrezas\s*o\s*conocimiendos\s*adquiridos\s*durante\s*la\s*reallizaci[oó]n\s*de\s*las\s*pr[aá]cticas\s*:",
            # Variante con "conocimientos" corregido
            r"Habilidades,\s*destrezas\s*o\s*conocimientos\s*adquiridos\s*durante\s*la\s*reallizaci[oó]n\s*de\s*las\s*pr[aá]cticas\s*:",
            # Variante con "realización" corregida
            r"Habilidades,\s*destrezas\s*o\s*conocimiendos\s*adquiridos\s*durante\s*la\s*realizaci[oó]n\s*de\s*las\s*pr[aá]cticas\s*:",
            # Fallback amplio
            r"Habilidades,\s*destrezas\s*o\s*conocim\w+\s*adquiridos[^:]*:",
        ]
        end_patterns = [
            r"\¿?\s*El\s+tutor\s+acad[eé]mico\s+de\s+pr[aá]cticas\s+preprofesionales\s+de\s+la\s+EPN\s+realiz[oó]\s+el\s+seguimiento",
            r"Evaluaci[oó]n\s+Cualitativa\s*:",
            r"6\.\s*SEGUIMIENTO",
        ]
        return slice_between(full_text, start_patterns, end_patterns)
    except Exception:
        return ""


def parse_evaluacion_cualitativa(all_tables: list) -> dict[str, str]:
    """
    BUG 3 — Matriz Criterio × (Excelente | Muy Buena | Satisfactoria | Deficiente).

    Usa extract_tables(). Por cada fila de criterio busca en qué columna
    (índices 1..4) hay una 'X' y mapea al grado correspondiente.
    """
    grades = ["excelente", "muy_buena", "satisfactoria", "deficiente"]
    grade_enum = {
        "excelente": "EXCELENTE",
        "muy_buena": "MUY_BUENA",
        "satisfactoria": "SATISFACTORIA",
        "deficiente": "DEFICIENTE",
    }
    # Matching flexible de etiquetas reales del PDF
    criterios = [
        ("asistencia", "asistencia_puntualidad"),
        ("desempe", "desempeno"),          # Desempeño / Desempeño:
        ("motivaci", "motivacion"),        # Motivación / Motivación:
        ("conocimiento", "conocimientos_destrezas"),
    ]

    out: dict[str, str] = {}
    for _, key in criterios:
        out[key] = ""
        for g in grades:
            out[f"{key}_{g}"] = ""

    try:
        tables = find_tables(all_tables, "EXCELENTE", "DEFICIENTE")
        # Preferir la tabla de Fase 5 (tiene "Asistencia"), no la de recomendaciones SI/NO
        target = None
        for t in tables:
            blob = table_blob(t)
            if "ASISTENCIA" in blob and "MOTIVACI" in blob:
                target = t
                break
        if target is None and tables:
            target = tables[0]
        if not target:
            return out

        for row in target[1:]:
            if not row or not row[0]:
                continue
            crit = cell_join(row[0]).lower()
            found_key = None
            for needle, key in criterios:
                if needle in crit:
                    found_key = key
                    break
            if not found_key:
                continue

            marked_grade = ""
            for col_idx, g in enumerate(grades, start=1):
                mark = "X" if (col_idx < len(row) and is_mark(row[col_idx])) else ""
                out[f"{found_key}_{g}"] = mark
                if mark:
                    marked_grade = grade_enum[g]
            out[found_key] = marked_grade
    except Exception:
        pass

    return out


# ─── Otros parsers tabulares (seguros / nulos) ────────────────────────────────


def parse_relacion_institucional(all_tables: list) -> dict[str, str]:
    """Tabla 'RELACIÓN CON' → SI/NO + Código/Título."""
    out = {
        "convenio_si": "", "convenio_no": "",
        "proyecto_investigacion_si": "", "proyecto_investigacion_no": "",
        "proyecto_vinculacion_si": "", "proyecto_vinculacion_no": "",
        "codigo": "", "titulo": "", "tipo": "",
        "asignaturas": "",
    }
    try:
        tables = find_tables(all_tables, "RELACI", "CONVENIO") or find_tables(
            all_tables, "RELACI", "SI", "NO"
        )
        if not tables:
            return out
        table = tables[0]

        def _marks_for(row: list) -> tuple[str, str]:
            # columnas: [label, SI, NO, DETALLE, valor]
            si = "X" if len(row) > 1 and is_mark(row[1]) else ""
            no = "X" if len(row) > 2 and is_mark(row[2]) else ""
            return si, no

        def _detalle_valor(row: list) -> str:
            # valor tras Código/Título
            if len(row) > 4 and clean_text(row[4]):
                return cell_join(row[4])
            if len(row) > 3:
                det = cell_join(row[3])
                # Si la celda es solo "Código"/"Título", no hay valor
                if det.lower() in {"código", "codigo", "título", "titulo"}:
                    return ""
                # "Código: XYZ"
                m = re.search(r"(?:C[oó]digo|T[ií]tulo)\s*:?\s*(.*)$", det, re.I)
                if m:
                    return clean_text(m.group(1))
            return ""

        codigos: list[str] = []
        titulos: list[str] = []
        current = ""

        for row in table:
            if not row:
                continue
            label = cell_join(row[0]).lower()
            detalle_lbl = cell_join(row[3]).lower() if len(row) > 3 else ""

            if "convenio" in label:
                current = "convenio"
                out["convenio_si"], out["convenio_no"] = _marks_for(row)
            elif "investigaci" in label:
                current = "investigacion"
                out["proyecto_investigacion_si"], out["proyecto_investigacion_no"] = _marks_for(row)
            elif "vinculaci" in label:
                current = "vinculacion"
                out["proyecto_vinculacion_si"], out["proyecto_vinculacion_no"] = _marks_for(row)

            val = _detalle_valor(row)
            if "c" in detalle_lbl and "digo" in detalle_lbl.replace("ó", "o"):
                if val:
                    codigos.append(val)
            if "t" in detalle_lbl and "tulo" in detalle_lbl.replace("í", "i"):
                if val:
                    titulos.append(val)

            if "asignaturas" in label:
                continue
            # Fila de texto de asignaturas
            if label and "asignaturas" not in label and "relaci" not in label:
                # fila 8 suele ser el párrafo de asignaturas
                pass

        # Asignaturas: última fila con texto largo sin SI/NO
        for row in table:
            if not row or not row[0]:
                continue
            t = clean_text(row[0])
            if t.lower().startswith("asignaturas"):
                continue
            if len(t) > 40 and "RELACI" not in t.upper():
                # podría ser asignaturas si la fila previa lo indica
                out["asignaturas"] = t

        # Mejor: fila inmediatamente después del header de asignaturas
        for i, row in enumerate(table):
            if row and "asignaturas" in cell_join(row[0]).lower():
                if i + 1 < len(table) and table[i + 1] and table[i + 1][0]:
                    out["asignaturas"] = clean_text(table[i + 1][0])
                break

        out["codigo"] = codigos[0] if codigos else ""
        out["titulo"] = titulos[0] if titulos else ""

        if out["convenio_si"] == "X":
            out["tipo"] = "CONVENIO"
        elif out["proyecto_investigacion_si"] == "X":
            out["tipo"] = "PROYECTO_INVESTIGACION"
        elif out["proyecto_vinculacion_si"] == "X":
            out["tipo"] = "PROYECTO_VINCULACION"
        else:
            out["tipo"] = "NINGUNO"
    except Exception:
        pass
    return out


def parse_seguimiento_tutor(all_tables: list, full_text: str) -> dict[str, str]:
    """SI/NO + Observaciones del seguimiento del tutor EPN (Fase 5)."""
    out = {"si": "", "no": "", "observaciones": ""}
    try:
        tables = find_tables(all_tables, "TUTOR", "SEGUIMIENTO") or find_tables(
            all_tables, "HABILIDADES", "OBSERVACIONES"
        )
        for table in tables:
            blob = table_blob(table)
            if "SEGUIMIENTO" not in blob and "TUTOR ACAD" not in blob:
                continue
            for i, row in enumerate(table):
                if not row:
                    continue
                label = cell_join(row[0]).lower()
                row_cells = [cell_join(c) for c in row]
                # Fila SI x
                if any(c.upper() == "SI" for c in row_cells):
                    for j, c in enumerate(row):
                        if cell_join(c).upper() == "SI" and j + 1 < len(row) and is_mark(row[j + 1]):
                            out["si"] = "X"
                        if cell_join(c).upper() == "NO" and j + 1 < len(row) and is_mark(row[j + 1]):
                            out["no"] = "X"
                if any(c.upper() == "NO" for c in row_cells) and not row[0]:
                    for j, c in enumerate(row):
                        if cell_join(c).upper() == "NO" and j + 1 < len(row) and is_mark(row[j + 1]):
                            out["no"] = "X"
                if label.startswith("observaciones"):
                    parts = [clean_text(c) for c in row[1:] if clean_text(c)]
                    if parts:
                        out["observaciones"] = clean_text(" ".join(parts))
                    elif i + 1 < len(table) and table[i + 1]:
                        # fila vacía siguiente a veces contiene el texto
                        nxt = clean_text(table[i + 1][0])
                        if nxt and not nxt.lower().startswith("evaluaci"):
                            out["observaciones"] = nxt
            break

        # Fallback texto
        if not out["si"] and not out["no"]:
            m = re.search(
                r"tutor acad[eé]mico.*?seguimiento.*?\?:?\s*SI\s*(x?)\s*NO\s*(x?)",
                full_text,
                re.I | re.DOTALL,
            )
            if m:
                out["si"] = "X" if m.group(1).upper() == "X" else ""
                out["no"] = "X" if m.group(2).upper() == "X" else ""
        if not out["observaciones"]:
            # Observaciones del tutor entre la pregunta y Evaluación Cualitativa
            block = slice_between(
                full_text,
                [r"tutor acad[eé]mico.*?seguimiento.*?\?:.*?(?:SI|NO).*?Observaciones:\s*"],
                [r"Evaluaci[oó]n\s+Cualitativa\s*:", r"6\.\s*SEGUIMIENTO"],
            )
            out["observaciones"] = block
    except Exception:
        pass
    return out


def parse_conformidad_y_novedades(all_tables: list, full_text: str) -> dict[str, str]:
    out = {"si": "", "no": "", "observaciones": "", "novedades": ""}
    try:
        tables = find_tables(all_tables, "CONFORMIDAD") or find_tables(
            all_tables, "OBSERVACIONES", "NOVEDADES"
        )
        for table in tables:
            for row in table:
                if not row:
                    continue
                cells = [cell_join(c) for c in row]
                joined = " ".join(cells).upper()
                if "SI" in cells and "NO" in cells:
                    for j, c in enumerate(row):
                        if cell_join(c).upper() == "SI" and j + 1 < len(row) and is_mark(row[j + 1]):
                            out["si"] = "X"
                        if cell_join(c).upper() == "NO" and j + 1 < len(row) and is_mark(row[j + 1]):
                            out["no"] = "X"
                    # Observaciones en la misma fila (última celda)
                    if "OBSERVACIONES" in joined:
                        obs_idx = next((i for i, c in enumerate(cells) if "OBSERVACIONES" in c.upper()), -1)
                        if obs_idx >= 0 and obs_idx + 1 < len(row):
                            out["observaciones"] = cell_join(row[obs_idx + 1])
                if "novedades" in cell_join(row[0]).lower():
                    # texto puede ir en misma fila o estar vacío
                    rest = " ".join(cell_join(c) for c in row[1:] if cell_join(c))
                    label = cell_join(row[0])
                    after = ""
                    if ":" in label:
                        after = clean_text(label.split(":", 1)[1])
                    out["novedades"] = after or rest
            break

        if not out["novedades"]:
            out["novedades"] = slice_between(
                full_text,
                [r"Novedades reportadas[^:]*:"],
                [
                    r"Actividades de seguimiento",
                    r"Evaluaci[oó]n\s+Cualitativa",
                    r"1\.\s*\¿?Recomienda",
                    r"7\.\s*RECOMENDACI",
                ],
            )
        if not out["si"] and not out["no"]:
            m = re.search(
                r"conformidad con el plan.*?\n.*?SI\s*(x?)\s*NO\s*(x?)",
                full_text,
                re.I | re.DOTALL,
            )
            if m:
                out["si"] = "X" if m.group(1).upper() == "X" else ""
                out["no"] = "X" if m.group(2).upper() == "X" else ""
    except Exception:
        pass
    return out


def parse_actividades_seguimiento(all_tables: list) -> list[dict[str, str]]:
    """Tabla Actividad/Fecha/Resultados — filtra filas fantasma vacías."""
    items: list[dict[str, str]] = []
    try:
        tables = find_tables(all_tables, "ACTIVIDAD", "FECHA", "RESULTADOS")
        for table in tables:
            # Evitar tablas de recomendaciones
            if "RECOMIENDA" in table_blob(table):
                continue
            for row in table[1:]:
                if not row:
                    continue
                act = cell_join(row[0]) if len(row) > 0 else ""
                fec = cell_join(row[1]) if len(row) > 1 else ""
                res = cell_join(row[2]) if len(row) > 2 else ""
                # Filtrar header residual / vacíos
                if act.lower() in {"actividad", "actividades"}:
                    continue
                if not (act or fec or res):
                    continue
                # Fila fantasma: solo espacios o placeholders
                if not act and not fec and not res:
                    continue
                items.append({
                    "actividad": act,
                    "fecha": to_iso_date(fec) if fec else "",
                    "resultados_obtenidos": res,
                })
            if items:
                break
    except Exception:
        pass
    return items


def parse_recomendaciones_finales(all_tables: list, full_text: str) -> dict[str, str]:
    out = {
        "recomienda_entidad_si": "", "recomienda_entidad_no": "",
        "aporta_perfil_si": "", "aporta_perfil_no": "",
        "recomienda_aprobacion_si": "", "recomienda_aprobacion_no": "",
        "observaciones_mejora": "",
    }
    try:
        tables = find_tables(all_tables, "RECOMIENDA", "SI", "NO")
        for table in tables:
            for row in table:
                if not row or not row[0]:
                    continue
                label = cell_join(row[0]).lower()
                si = "X" if len(row) > 1 and is_mark(row[1]) else ""
                no = "X" if len(row) > 2 and is_mark(row[2]) else ""
                if "entidad receptora" in label or label.startswith("1."):
                    out["recomienda_entidad_si"], out["recomienda_entidad_no"] = si, no
                elif "perfil de egreso" in label or label.startswith("2."):
                    out["aporta_perfil_si"], out["aporta_perfil_no"] = si, no
                elif "aprobaci" in label or label.startswith("3."):
                    out["recomienda_aprobacion_si"], out["recomienda_aprobacion_no"] = si, no
                if "observaciones" in label and "acciones" in label:
                    # "Observaciones / acciones de mejora: texto..."
                    raw = clean_text(row[0])
                    if ":" in raw:
                        out["observaciones_mejora"] = clean_text(raw.split(":", 1)[1])
            break

        if not out["observaciones_mejora"]:
            out["observaciones_mejora"] = slice_between(
                full_text,
                [r"Observaciones\s*/\s*acciones de mejora\s*:"],
                [r"7\.\s*RECOMENDACI", r"8\.\s*FIRMAS"],
            )
    except Exception:
        pass
    return out


def parse_comision(full_text: str, all_tables: list) -> dict[str, str]:
    """
    Sección 7 — Recomendación de la Comisión.
    Prioriza tablas (SI/NO + celda marca), luego texto entre §7 y §8.
    No inventa X: si el PDF no trae marca en capa de texto, queda vacío.
    """
    out = {"si": "", "no": "", "observaciones": ""}
    try:
        tables = find_tables(all_tables, "COMISI") or find_tables(
            all_tables, "AVALA", "APROBACI"
        )
        for table in tables:
            blob = table_blob(table).upper()
            if "COMISI" not in blob and "AVALA" not in blob:
                continue
            # Evitar tablas de recomendaciones del tutor (sección 6)
            if "PERFIL DE EGRESO" in blob or "ENTIDAD RECEPTORA PARA" in blob:
                continue
            for row in table:
                if not row:
                    continue
                cells = [cell_join(c) for c in row]
                joined = " ".join(cells).upper()
                if "SI" in cells and "NO" in cells:
                    for j, c in enumerate(row):
                        if cell_join(c).upper() == "SI" and j + 1 < len(row) and is_mark(row[j + 1]):
                            out["si"] = "X"
                        if cell_join(c).upper() == "NO" and j + 1 < len(row) and is_mark(row[j + 1]):
                            out["no"] = "X"
                if "OBSERVACIONES" in joined and not out["observaciones"]:
                    obs_idx = next(
                        (i for i, c in enumerate(cells) if "OBSERVACIONES" in c.upper()),
                        -1,
                    )
                    if obs_idx >= 0:
                        after = ""
                        if obs_idx + 1 < len(row):
                            after = cell_join(row[obs_idx + 1])
                        label = cells[obs_idx]
                        if ":" in label:
                            after = after or clean_text(label.split(":", 1)[1])
                        out["observaciones"] = clean_text(after)
            if out["si"] or out["no"] or out["observaciones"]:
                break

        block = slice_between(
            full_text,
            [r"7\.\s*RECOMENDACI[OÓ]N DE LA COMISI"],
            [r"8\.\s*FIRMAS"],
        )
        if not out["si"] and not out["no"]:
            # Preferir el SI/NO más cercano a "avala" / "aprobación" dentro del bloque
            m = re.search(
                r"(?:avala|aprobaci[oó]n)[^\n]{0,120}?\bSI\b\s*(x?)\s*\bNO\b\s*(x?)",
                block,
                re.I | re.DOTALL,
            )
            if not m:
                m = re.search(r"\bSI\b\s*(x?)\s*\bNO\b\s*(x?)", block, re.I)
            if m:
                out["si"] = "X" if m.group(1).upper() == "X" else ""
                out["no"] = "X" if m.group(2).upper() == "X" else ""
        if not out["observaciones"]:
            out["observaciones"] = slice_between(
                block,
                [r"OBSERVACIONES\s*:?\s*"],
                [r"8\.\s*FIRMAS", r"\Z"],
            )
        # Si solo quedó la etiqueta vacía / basura de la pregunta, limpiar
        if out["observaciones"].upper().startswith("LA COMIS"):
            out["observaciones"] = ""
        # Quitar restos "SI NO"
        if re.fullmatch(r"[SINOX\s]*", out["observaciones"], re.I):
            out["observaciones"] = ""
    except Exception:
        pass
    return out


def _clean_fecha_firma(raw: str) -> str:
    """
    Limpia valores de fecha en bloques de firma.
    Evita capturar la línea de firma 'f. _____' cuando la fecha está en blanco
    (el \\s* del regex puede saltar el salto de línea y tragarse esa línea).
    """
    val = clean_text(raw)
    if not val:
        return ""
    low = val.lower()
    if val.startswith("f.") or "_" in val or low.startswith("fecha") or low.startswith("nombre"):
        return ""
    if not re.search(r"\d", val):
        return ""
    return to_iso_date(val)


def parse_firma_block(block: str) -> dict[str, str]:
    """Extrae Nombre, C.I. y Fecha de un bloque de firma. Vacío → ''."""
    out = {"nombre": "", "identificacion": "", "fecha_revision": "",
           "fecha_entrega": "", "fecha_aprobacion": "", "fecha_registro_saew": ""}
    try:
        if not block:
            return out
        # [^\n\r]* sin que \\s* cruce líneas: usar [ \\t]* tras ':'
        m_nom = re.search(r"Nombre\s*:[ \t]*([^\n\r]*)", block, re.I)
        m_ci = re.search(r"C\.?\s*I\.?\s*:[ \t]*([^\n\r]*)", block, re.I)
        m_fr = re.search(r"Fecha de Revisi[oó]n\s*:[ \t]*([^\n\r]*)", block, re.I)
        m_fe = re.search(r"Fecha de Entrega\s*:[ \t]*([^\n\r]*)", block, re.I)
        m_fa = re.search(r"Fecha de Aprobaci[oó]n\s*:[ \t]*([^\n\r]*)", block, re.I)
        m_fs = re.search(r"Fecha de Registro(?:\s+en)?\s+SAEw?\s*:[ \t]*([^\n\r]*)", block, re.I)

        out["nombre"] = clean_text(m_nom.group(1)) if m_nom else ""
        ci_raw = clean_text(m_ci.group(1)) if m_ci else ""
        m_digits = re.search(r"(\d{5,})", ci_raw)
        out["identificacion"] = m_digits.group(1) if m_digits else ""
        out["fecha_revision"] = _clean_fecha_firma(m_fr.group(1)) if m_fr else ""
        out["fecha_entrega"] = _clean_fecha_firma(m_fe.group(1)) if m_fe else ""
        out["fecha_aprobacion"] = _clean_fecha_firma(m_fa.group(1)) if m_fa else ""
        out["fecha_registro_saew"] = _clean_fecha_firma(m_fs.group(1)) if m_fs else ""
    except Exception:
        pass
    return out


def parse_firmas(all_tables: list, full_text: str) -> dict[str, dict[str, str]]:
    """
    4 bloques: Tutor, Entidad, Comisión, Decano.
    Si un bloque está vacío → campos "" (sin mezclar datos).
    """
    empty = parse_firma_block("")
    out = {
        "tutor_academico": dict(empty),
        "entidad_receptora": dict(empty),
        "comision_practicas": dict(empty),
        "decano_director": dict(empty),
    }
    try:
        tables = find_tables(all_tables, "TUTOR ACAD", "ENTIDAD RECEPTORA")
        if tables:
            t = tables[0]
            # 2x2
            if len(t) >= 1 and len(t[0]) >= 2:
                out["tutor_academico"] = parse_firma_block(clean_text(t[0][0]))
                out["entidad_receptora"] = parse_firma_block(clean_text(t[0][1]))
            if len(t) >= 2 and len(t[1]) >= 2:
                out["comision_practicas"] = parse_firma_block(clean_text(t[1][0]))
                out["decano_director"] = parse_firma_block(clean_text(t[1][1]))
            return out

        # Fallback por texto: no cruzar datos entre bloques
        firmas = full_text.split("FIRMAS DE RESPONSABILIDAD")[-1] if "FIRMAS DE RESPONSABILIDAD" in full_text.upper() else ""
        # Heurística pobre: dejar vacío si no hay tabla
        _ = firmas
    except Exception:
        pass
    return out


# ─── Servicio principal ───────────────────────────────────────────────────────


class PdfExtractorService:
    @staticmethod
    def extract_from_bytes(pdf_bytes: bytes) -> dict[str, Any]:
        pdf_hash = hashlib.sha256(pdf_bytes).hexdigest()
        pdf_base64 = base64.b64encode(pdf_bytes).decode("utf-8")

        try:
            with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
                pages_text: list[str] = []
                all_tables: list = []
                for page in pdf.pages:
                    pages_text.append(clean_text(page.extract_text() or ""))
                    try:
                        page_tables = page.extract_tables() or []
                        all_tables.extend(page_tables)
                    except Exception:
                        pass
        except Exception as e:
            raise PdfExtractionError(f"No se pudo leer el archivo PDF: {str(e)}") from e

        full_text = "\n".join(pages_text)

        if "F_AA_119" not in full_text.upper() or (
            "INFORME DE PRÁCTICAS" not in full_text.upper()
            and "INFORME DE PRACTICAS" not in full_text.upper()
        ):
            raise PdfExtractionError(
                "El archivo PDF no corresponde a la plantilla oficial del Formulario F_AA_119 v4."
            )

        extracted_data: dict[str, Any] = {}

        def search_regex(pattern: str, text: str, default: str = "") -> str:
            try:
                m = re.search(pattern, text, re.IGNORECASE | re.MULTILINE)
                if not m:
                    return default
                return clean_text(m.group(1) if m.groups() else m.group(0))
            except Exception:
                return default

        # ─── METADATOS ────────────────────────────────────────────────────────
        try:
            facultad = search_regex(r"FACULTA[DS]? DE (.*)", full_text, "FACULTAD DE INGENIERÍA EN SISTEMAS")
            carrera = search_regex(r"CARRERA:\s*(.*)", full_text, "")
            modalidad = search_regex(r"MODALIDAD:\s*(.*)", full_text, "PRESENCIAL")
            set_by_path(extracted_data, "metadatos_formulario.facultad", facultad)
            set_by_path(extracted_data, "metadatos_formulario.carrera", carrera)
            set_by_path(extracted_data, "metadatos_formulario.modalidad", modalidad)
        except Exception:
            facultad, carrera, modalidad = "", "", ""

        # ─── 1. ENTIDAD RECEPTORA ─────────────────────────────────────────────
        try:
            razon_social = search_regex(r"Raz[oó]n Social:\s*(.*)", full_text)
            ruc = search_regex(r"RUC:\s*(\d+)", full_text)
            direccion = search_regex(r"Direcci[oó]n:\s*(.*)", full_text)
            correo_entidad = search_regex(r"Correo Electr[oó]nico:\s*(\S+@\S+)", full_text)
            ciudad = search_regex(r"Ciudad:\s*(.*?)\s+Tel[eé]fono:", full_text)
            telefono = search_regex(r"Tel[eé]fono:\s*(.*?)(?=\s*Celular:|$)", full_text)
            celular = search_regex(r"Celular:\s*(.*)", full_text)
            tipo_entidad = search_regex(r"Tipo de Entidad Receptora:\s*(.*)", full_text)
            responsable_nombre = search_regex(r"Responsable de la Entidad Receptora:\s*(.*)", full_text)

            set_by_path(extracted_data, "fase_1_registro_estudiante.entidad_receptora.razon_social", razon_social)
            set_by_path(extracted_data, "fase_1_registro_estudiante.entidad_receptora.ruc", ruc)
            set_by_path(extracted_data, "fase_1_registro_estudiante.entidad_receptora.direccion", direccion)
            set_by_path(extracted_data, "fase_1_registro_estudiante.entidad_receptora.correo_electronico", correo_entidad)
            set_by_path(extracted_data, "fase_1_registro_estudiante.entidad_receptora.ciudad", ciudad)
            set_by_path(extracted_data, "fase_1_registro_estudiante.entidad_receptora.telefono", telefono)
            set_by_path(extracted_data, "fase_1_registro_estudiante.entidad_receptora.celular", celular)
            set_by_path(extracted_data, "fase_1_registro_estudiante.entidad_receptora.tipo_entidad", tipo_entidad)
            set_by_path(extracted_data, "fase_1_registro_estudiante.entidad_receptora.responsable_nombre", responsable_nombre)
        except Exception:
            razon_social = ""

        # ─── 2. PRACTICANTE ───────────────────────────────────────────────────
        try:
            nombres_apellidos = search_regex(r"Nombres y Apellidos:\s*(.*)", full_text)
            cedula = search_regex(r"N[uú]mero de Documento de Identificaci[oó]n:\s*(\d+)", full_text)
            if not cedula:
                cedula = search_regex(r"documento de identidad No\.\s*(\d+)", full_text)
            creditos = search_regex(r"Cr[eé]ditos aprobados:\s*(\d+)", full_text)
            set_by_path(extracted_data, "fase_1_registro_estudiante.datos_practicante.nombres_apellidos", nombres_apellidos)
            set_by_path(extracted_data, "fase_1_registro_estudiante.datos_practicante.numero_identificacion", cedula)
            set_by_path(extracted_data, "fase_1_registro_estudiante.datos_practicante.creditos_aprobados", int(creditos) if creditos.isdigit() else creditos)

            partes = nombres_apellidos.split()
            if len(partes) >= 4:
                nombres, apellidos = " ".join(partes[:2]), " ".join(partes[2:])
            elif len(partes) >= 2:
                nombres, apellidos = partes[0], " ".join(partes[1:])
            else:
                nombres, apellidos = nombres_apellidos, ""
        except Exception:
            nombres_apellidos = nombres = apellidos = cedula = carrera = ""

        # ─── 4. INFORMACIÓN PRÁCTICAS + RELACIÓN ──────────────────────────────
        try:
            tipo_practica_raw = search_regex(r"Tipo de Pr[aá]ctica Preprofesional:\s*(.*)", full_text)
            tipo_practica = (
                "SERVICIO COMUNITARIO"
                if "COMUNITARIO" in tipo_practica_raw.upper()
                else "PRACTICAS LABORALES"
            )
            campo_amplio = search_regex(r"Campo Amplio:\s*(.*)", full_text)
            campo_especifico = search_regex(r"Campo Espec[ií]fico:\s*(.*)", full_text)
            tutor_academico = search_regex(r"Tutor Acad[eé]mico de la Pr[aá]ctica \(EPN\):\s*(.*)", full_text)

            rel = parse_relacion_institucional(all_tables)
            asignaturas = rel.get("asignaturas") or search_regex(
                r"Asignaturas de la carrera y tem[aá]ticas de mayor utilidad[^:]*:\n?(.*)",
                full_text,
            )

            set_by_path(extracted_data, "fase_1_registro_estudiante.informacion_practicas.tipo_practica", tipo_practica_raw or tipo_practica)
            set_by_path(extracted_data, "fase_1_registro_estudiante.informacion_practicas.campo_amplio", campo_amplio)
            set_by_path(extracted_data, "fase_1_registro_estudiante.informacion_practicas.campo_especifico", campo_especifico)
            set_by_path(extracted_data, "fase_1_registro_estudiante.informacion_practicas.tutor_academico_epn", tutor_academico)
            set_by_path(extracted_data, "fase_1_registro_estudiante.informacion_practicas.asignaturas_mayor_utilidad", asignaturas)
            set_by_path(extracted_data, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.tipo", rel["tipo"])
            set_by_path(extracted_data, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.codigo", rel["codigo"] or None)
            set_by_path(extracted_data, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.titulo", rel["titulo"] or None)
            set_by_path(extracted_data, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.convenio_si", rel["convenio_si"])
            set_by_path(extracted_data, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.convenio_no", rel["convenio_no"])
            set_by_path(extracted_data, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.proyecto_investigacion_si", rel["proyecto_investigacion_si"])
            set_by_path(extracted_data, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.proyecto_investigacion_no", rel["proyecto_investigacion_no"])
            set_by_path(extracted_data, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.proyecto_vinculacion_si", rel["proyecto_vinculacion_si"])
            set_by_path(extracted_data, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.proyecto_vinculacion_no", rel["proyecto_vinculacion_no"])
        except Exception:
            tipo_practica = ""
            tutor_academico = ""

        # ─── 5. ACTIVIDADES (horario / obs / habilidades / eval) ───────────────
        horas = 0
        try:
            horario_data = parse_horario_semanal(all_tables)

            area_asignada = horario_data["area_asignada"] or search_regex(r"[AÁ]rea asignada:\s*(.*)", full_text)
            fecha_inicio = horario_data["fecha_inicio"]
            fecha_fin = horario_data["fecha_terminacion"]
            if not fecha_inicio or not fecha_fin:
                fb_ini, fb_fin = resolve_iso_date_pair(
                    search_regex(r"Inicio:\s*(\S+)", full_text),
                    search_regex(r"Terminaci[oó]n:\s*(\S+)", full_text),
                )
                fecha_inicio = fecha_inicio or fb_ini
                fecha_fin = fecha_fin or fb_fin

            horas = horario_data["horas_practicas"] or 0
            if not horas:
                horas_raw = search_regex(r"N[uú]mero total de horas de pr[aá]cticas:\s*(\d+)", full_text)
                horas = int(horas_raw) if horas_raw.isdigit() else 0

            # BUG 1: horario desde matriz tabular
            for dia, franja in horario_data["horario"].items():
                set_by_path(
                    extracted_data,
                    f"fase_2_entidad_receptora.actividades_realizadas.horario_semanal.{dia}.0.inicio",
                    franja["inicio"],
                )
                set_by_path(
                    extracted_data,
                    f"fase_2_entidad_receptora.actividades_realizadas.horario_semanal.{dia}.0.fin",
                    franja["fin"],
                )

            total_sem = horario_data["total_horas_semanales"]
            if total_sem is not None:
                set_by_path(extracted_data, "fase_2_entidad_receptora.actividades_realizadas.total_horas_semanales", total_sem)

            # BUG 1: observaciones SOLO desde celda de tabla (sin horas)
            obs_horario = horario_data["observaciones"] or parse_observaciones_horario_fallback(full_text)
            set_by_path(extracted_data, "fase_2_entidad_receptora.actividades_realizadas.observaciones_horario", obs_horario)

            set_by_path(extracted_data, "fase_2_entidad_receptora.actividades_realizadas.area_asignada", area_asignada)
            set_by_path(extracted_data, "fase_2_entidad_receptora.actividades_realizadas.periodo.fecha_inicio", fecha_inicio)
            set_by_path(extracted_data, "fase_2_entidad_receptora.actividades_realizadas.periodo.fecha_terminacion", fecha_fin)
            set_by_path(extracted_data, "fase_2_entidad_receptora.actividades_realizadas.numero_total_horas_practicas", horas)

            principales = horario_data["principales_actividades"] or search_regex(
                r"Principales actividades desarrolladas:\n?(.*)", full_text
            )
            # Si el regex se corta en un renglón, ampliar hasta Habilidades
            if principales and len(principales) < 40:
                principales = slice_between(
                    full_text,
                    [r"Principales actividades desarrolladas\s*:"],
                    [r"Habilidades,\s*destrezas", r"\¿?\s*El tutor acad"],
                ) or principales

            # BUG 2: habilidades con typos oficiales + delimitador del tutor
            habilidades = parse_habilidades(full_text, all_tables)

            set_by_path(
                extracted_data,
                "fase_2_entidad_receptora.actividades_realizadas.descripcion_actividades.principales_desarrolladas",
                principales,
            )
            set_by_path(
                extracted_data,
                "fase_2_entidad_receptora.actividades_realizadas.descripcion_actividades.habilidades_adquiridas",
                habilidades,
            )

            # Pasantía
            set_by_path(extracted_data, "fase_2_entidad_receptora.actividades_realizadas.pasantia_pagada.es_pagada_si", horario_data["pasantia_si"])
            set_by_path(extracted_data, "fase_2_entidad_receptora.actividades_realizadas.pasantia_pagada.es_pagada_no", horario_data["pasantia_no"])
            set_by_path(extracted_data, "fase_2_entidad_receptora.actividades_realizadas.pasantia_pagada.es_pagada", horario_data["pasantia_si"] == "X")
            valor = horario_data["valor_mensual"]
            set_by_path(
                extracted_data,
                "fase_2_entidad_receptora.actividades_realizadas.pasantia_pagada.valor_mensual",
                int(valor) if str(valor).isdigit() else (valor or None),
            )

            # Seguimiento tutor EPN
            seg = parse_seguimiento_tutor(all_tables, full_text)
            set_by_path(extracted_data, "fase_2_entidad_receptora.actividades_realizadas.seguimiento_tutor_epn.realizado_si", seg["si"])
            set_by_path(extracted_data, "fase_2_entidad_receptora.actividades_realizadas.seguimiento_tutor_epn.realizado_no", seg["no"])
            set_by_path(extracted_data, "fase_2_entidad_receptora.actividades_realizadas.seguimiento_tutor_epn.realizado", seg["si"] == "X")
            set_by_path(extracted_data, "fase_2_entidad_receptora.actividades_realizadas.seguimiento_tutor_epn.observaciones", seg["observaciones"] or None)

            # BUG 3: evaluación cualitativa por columnas de tabla
            ev = parse_evaluacion_cualitativa(all_tables)
            for key in ("asistencia_puntualidad", "desempeno", "motivacion", "conocimientos_destrezas"):
                set_by_path(
                    extracted_data,
                    f"fase_2_entidad_receptora.actividades_realizadas.evaluacion_cualitativa.{key}",
                    ev.get(key) or "",
                )
                for g in ("excelente", "muy_buena", "satisfactoria", "deficiente"):
                    set_by_path(
                        extracted_data,
                        f"fase_2_entidad_receptora.actividades_realizadas.evaluacion_cualitativa.{key}_{g}",
                        ev.get(f"{key}_{g}") or "",
                    )
        except Exception:
            pass

        # ─── 6. SEGUIMIENTO TUTOR ─────────────────────────────────────────────
        try:
            conf = parse_conformidad_y_novedades(all_tables, full_text)
            set_by_path(extracted_data, "fase_3_tutor_academico.seguimiento_y_evaluacion.conformidad_plan.conforme_si", conf["si"])
            set_by_path(extracted_data, "fase_3_tutor_academico.seguimiento_y_evaluacion.conformidad_plan.conforme_no", conf["no"])
            set_by_path(extracted_data, "fase_3_tutor_academico.seguimiento_y_evaluacion.conformidad_plan.conforme", conf["si"] == "X")
            set_by_path(extracted_data, "fase_3_tutor_academico.seguimiento_y_evaluacion.conformidad_plan.observaciones", conf["observaciones"] or None)
            set_by_path(extracted_data, "fase_3_tutor_academico.seguimiento_y_evaluacion.novedades_reportadas", conf["novedades"])

            acts = parse_actividades_seguimiento(all_tables)
            for i, item in enumerate(acts):
                set_by_path(extracted_data, f"fase_3_tutor_academico.seguimiento_y_evaluacion.registro_actividades_seguimiento.{i}.actividad", item["actividad"])
                set_by_path(extracted_data, f"fase_3_tutor_academico.seguimiento_y_evaluacion.registro_actividades_seguimiento.{i}.fecha", item["fecha"])
                set_by_path(extracted_data, f"fase_3_tutor_academico.seguimiento_y_evaluacion.registro_actividades_seguimiento.{i}.resultados_obtenidos", item["resultados_obtenidos"])

            rec = parse_recomendaciones_finales(all_tables, full_text)
            set_by_path(extracted_data, "fase_3_tutor_academico.seguimiento_y_evaluacion.recomendaciones_finales.recomienda_entidad_receptora_si", rec["recomienda_entidad_si"])
            set_by_path(extracted_data, "fase_3_tutor_academico.seguimiento_y_evaluacion.recomendaciones_finales.recomienda_entidad_receptora_no", rec["recomienda_entidad_no"])
            set_by_path(extracted_data, "fase_3_tutor_academico.seguimiento_y_evaluacion.recomendaciones_finales.recomienda_entidad_receptora", rec["recomienda_entidad_si"] == "X")
            set_by_path(extracted_data, "fase_3_tutor_academico.seguimiento_y_evaluacion.recomendaciones_finales.aporta_perfil_egreso_si", rec["aporta_perfil_si"])
            set_by_path(extracted_data, "fase_3_tutor_academico.seguimiento_y_evaluacion.recomendaciones_finales.aporta_perfil_egreso_no", rec["aporta_perfil_no"])
            set_by_path(extracted_data, "fase_3_tutor_academico.seguimiento_y_evaluacion.recomendaciones_finales.aporta_perfil_egreso", rec["aporta_perfil_si"] == "X")
            set_by_path(extracted_data, "fase_3_tutor_academico.seguimiento_y_evaluacion.recomendaciones_finales.recomienda_aprobacion_si", rec["recomienda_aprobacion_si"])
            set_by_path(extracted_data, "fase_3_tutor_academico.seguimiento_y_evaluacion.recomendaciones_finales.recomienda_aprobacion_no", rec["recomienda_aprobacion_no"])
            set_by_path(extracted_data, "fase_3_tutor_academico.seguimiento_y_evaluacion.recomendaciones_finales.recomienda_aprobacion", rec["recomienda_aprobacion_si"] == "X")
            set_by_path(extracted_data, "fase_3_tutor_academico.seguimiento_y_evaluacion.recomendaciones_finales.observaciones_acciones_mejora", rec["observaciones_mejora"])
        except Exception:
            pass

        # ─── 7. COMISIÓN ──────────────────────────────────────────────────────
        try:
            com = parse_comision(full_text, all_tables)
            set_by_path(extracted_data, "fase_4_comision_practicas.recomendacion_comision.avala_aprobacion_si", com["si"])
            set_by_path(extracted_data, "fase_4_comision_practicas.recomendacion_comision.avala_aprobacion_no", com["no"])
            set_by_path(extracted_data, "fase_4_comision_practicas.recomendacion_comision.avala_aprobacion", com["si"] == "X")
            set_by_path(extracted_data, "fase_4_comision_practicas.recomendacion_comision.observaciones", com["observaciones"] or None)
        except Exception:
            pass

        # ─── 8. FIRMAS ────────────────────────────────────────────────────────
        try:
            firmas = parse_firmas(all_tables, full_text)
            t = firmas["tutor_academico"]
            e = firmas["entidad_receptora"]
            c = firmas["comision_practicas"]
            d = firmas["decano_director"]

            set_by_path(extracted_data, "trazabilidad_firmas_y_aprobaciones.tutor_academico.nombre", t["nombre"])
            set_by_path(extracted_data, "trazabilidad_firmas_y_aprobaciones.tutor_academico.identificacion", t["identificacion"])
            set_by_path(extracted_data, "trazabilidad_firmas_y_aprobaciones.tutor_academico.fecha_revision", t["fecha_revision"] or None)

            set_by_path(extracted_data, "trazabilidad_firmas_y_aprobaciones.entidad_receptora.nombre", e["nombre"])
            set_by_path(extracted_data, "trazabilidad_firmas_y_aprobaciones.entidad_receptora.identificacion", e["identificacion"])
            set_by_path(extracted_data, "trazabilidad_firmas_y_aprobaciones.entidad_receptora.fecha_revision", e["fecha_revision"] or None)

            set_by_path(extracted_data, "trazabilidad_firmas_y_aprobaciones.comision_practicas.nombre", c["nombre"])
            set_by_path(extracted_data, "trazabilidad_firmas_y_aprobaciones.comision_practicas.identificacion", c["identificacion"])
            set_by_path(extracted_data, "trazabilidad_firmas_y_aprobaciones.comision_practicas.fecha_revision", c["fecha_revision"] or None)
            set_by_path(extracted_data, "trazabilidad_firmas_y_aprobaciones.comision_practicas.fecha_aprobacion", c["fecha_aprobacion"] or None)

            set_by_path(extracted_data, "trazabilidad_firmas_y_aprobaciones.decano_director.nombre", d["nombre"])
            set_by_path(extracted_data, "trazabilidad_firmas_y_aprobaciones.decano_director.identificacion", d["identificacion"])
            set_by_path(extracted_data, "trazabilidad_firmas_y_aprobaciones.decano_director.fecha_entrega", d["fecha_entrega"] or None)
            set_by_path(extracted_data, "trazabilidad_firmas_y_aprobaciones.decano_director.fecha_registro_saew", d["fecha_registro_saew"] or None)
        except Exception:
            pass

        return {
            "datos": extracted_data,
            "datos_estudiante": {
                "nombres": nombres,
                "apellidos": apellidos,
                "cedula": cedula,
                "carrera": carrera,
            },
            "tipo_practica": tipo_practica,
            "horas": horas,
            "empresa": razon_social,
            "tutor_academico_epn": tutor_academico,
            "pdf_hash": pdf_hash,
            "pdf_base64": pdf_base64,
        }
