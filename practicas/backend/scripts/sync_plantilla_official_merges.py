"""
Sincroniza merges desde el XLSX oficial (114 filas) y fija el bloque
Observaciones UI (53-55) + separador 56 + fila 91, sin desplazar 57-114.
"""
from __future__ import annotations

import json
from pathlib import Path

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[2]
XLSX = ROOT / "storage" / "templates" / "F_AA_119_v4.xlsx"
JSON_PATH = ROOT / "shared" / "config" / "plantilla_F_AA_119_v4.json"

# Merges solo-UI para el bloque Observaciones (no existen en el XLSX oficial)
UI_OBS_MERGES = [
    "B53:C53",
    "E53:F53",
    "B54:C54",
    "E54:F54",
    "H54:J54",
    "B55:J55",
]

OBS_FIELDS = [
    {
        "path": "fase_2_entidad_receptora.actividades_realizadas.considera_hora_almuerzo",
        "celda": "B53",
        "label": "Considera Hora de Almuerzo (Sí / No)",
        "tipo": "enum",
        "fase": "fase_2_entidad_receptora",
        "requerido": True,
        "opciones": ["Sí", "No"],
        "columna_ui": "B",
        "fila_ui": 53,
        "ui_only": True,
    },
    {
        "path": "fase_2_entidad_receptora.actividades_realizadas.horas_almuerzo",
        "celda": "E53",
        "label": "Duración Almuerzo (horas)",
        "tipo": "number",
        "fase": "fase_2_entidad_receptora",
        "requerido": False,
        "columna_ui": "E",
        "fila_ui": 53,
        "ui_only": True,
    },
    {
        "path": "fase_2_entidad_receptora.actividades_realizadas.practica_remunerada",
        "celda": "B54",
        "label": "Pasantía Remunerada / Pagada (Sí / No)",
        "tipo": "enum",
        "fase": "fase_2_entidad_receptora",
        "requerido": True,
        "opciones": ["Sí", "No"],
        "columna_ui": "B",
        "fila_ui": 54,
        "ui_only": True,
    },
    {
        "path": "fase_2_entidad_receptora.actividades_realizadas.valor_mensual_cancelado",
        "celda": "E54",
        "label": "Valor Mensual Cancelado ($)",
        "tipo": "number",
        "fase": "fase_2_entidad_receptora",
        "requerido": False,
        "columna_ui": "E",
        "fila_ui": 54,
        "ui_only": True,
    },
    {
        "path": "fase_2_entidad_receptora.actividades_realizadas.observaciones_horario",
        "celda": "B55",
        "label": "Observaciones Generales",
        "tipo": "textarea",
        "fase": "fase_2_entidad_receptora",
        "requerido": False,
        "columna_ui": "B",
        "fila_ui": 55,
        "pdf_celda": "B53",
    },
]

OBS_LABELS = [
    {"celda": "A53", "texto": "Hora de Almuerzo:", "estilo": "label"},
    {"celda": "D53", "texto": "Duración (h):", "estilo": "label"},
    {"celda": "A54", "texto": "Pasantía / Remunerada:", "estilo": "label"},
    {"celda": "D54", "texto": "Valor ($):", "estilo": "label"},
    {"celda": "G54", "texto": "Total horas:", "estilo": "label"},
    {"celda": "A55", "texto": "Observaciones:", "estilo": "label"},
]


def _row(addr: str) -> int:
    return int("".join(ch for ch in addr if ch.isdigit()) or 0)


def main() -> None:
    wb = load_workbook(XLSX)
    ws = wb["FORMULARIO"] if "FORMULARIO" in wb.sheetnames else wb.active
    official_merges = [str(m) for m in ws.merged_cells.ranges]

    data = json.loads(JSON_PATH.read_text(encoding="utf-8"))
    data["grid"]["max_row"] = 114

    # Base = merges oficiales; añadir UI obs; quitar A87:J87 si quedó
    merges: list[str] = []
    seen: set[str] = set()
    for m in official_merges + UI_OBS_MERGES:
        if m in {"A87:J87"}:  # preferir oficial A87:J88
            continue
        if m not in seen:
            seen.add(m)
            merges.append(m)
    # Garantizar críticos
    for m in ("A56:J56", "A91:J91", "A92:J93", "A87:J88", *UI_OBS_MERGES):
        if m not in seen:
            merges.append(m)
            seen.add(m)
    data["merges"] = merges

    # Campos: reemplazar bloque obs + fijar oficiales post-55
    drop = {c["path"] for c in OBS_FIELDS}
    kept = [c for c in data["campos"] if c.get("path") not in drop]

    for c in kept:
        p = c.get("path", "")
        if p.endswith("numero_total_horas_practicas"):
            c.update({"celda": "H54", "columna_ui": "H", "fila_ui": 54, "pdf_celda": "H54"})
        elif p.endswith("principales_desarrolladas"):
            # Fila 56 = separador vacío; contenido UI en 57, PDF en A56 oficial
            c.update({"celda": "A57", "columna_ui": "A", "fila_ui": 57, "pdf_celda": "A56"})
        elif p.endswith("habilidades_adquiridas"):
            c.update({"celda": "A58", "columna_ui": "A", "fila_ui": 58, "pdf_celda": "A58"})
        elif p.endswith("observaciones_acciones_mejora"):
            c.update({"celda": "A87", "columna_ui": "A", "fila_ui": 87, "pdf_celda": "A87"})

    idx = next(
        (i for i, c in enumerate(kept) if c["path"].endswith("numero_total_horas_practicas")),
        len(kept),
    )
    for j, campo in enumerate(OBS_FIELDS):
        kept.insert(idx + j, campo)
    data["campos"] = kept

    # Etiquetas: limpiar 53-55 viejas + fantasmas >114; fijar obs + comisión 91/92
    et: list[dict] = []
    for e in data.get("etiquetas_estaticas", []):
        celda = str(e.get("celda", "")).upper()
        row = _row(celda)
        texto = str(e.get("texto", "")).lower()
        if row > 114:
            continue
        if celda in {x["celda"] for x in OBS_LABELS}:
            continue
        if row in {53, 54, 55} and any(
            x in texto
            for x in ("almuerzo", "duraci", "pasant", "remuner", "valor", "observacion", "total horas")
        ):
            continue
        # Comisión: quitar avisos mal ubicados (93-95) que rompen 91/92
        if celda in {"A93", "A94", "A95"} and any(
            x in texto for x in ("esta información", "comisión de prácticas", "avala la aprobación")
        ):
            continue
        if celda == "A90" and "observaciones / acciones" in texto:
            # La etiqueta oficial vive junto al campo A87
            continue
        if celda == "A57" and "principales" in texto:
            continue
        et.append(e)

    et.extend(OBS_LABELS)
    # Separador 56: sin etiqueta (merge vacío)
    # Principales label en 57 (junto al textarea)
    if not any(str(e.get("celda", "")).upper() == "A57" for e in et):
        et.append(
            {
                "celda": "A57",
                "texto": "Principales actividades desarrolladas:",
                "estilo": "label",
            }
        )
    # Comisión oficial
    def upsert_label(celda: str, texto: str, estilo: str) -> None:
        for e in et:
            if str(e.get("celda", "")).upper() == celda:
                e["texto"] = texto
                e["estilo"] = estilo
                return
        et.append({"celda": celda, "texto": texto, "estilo": estilo})

    upsert_label(
        "A91",
        "ESTA INFORMACIÓN DEBE SER LLENADA POR LA COMISIÓN DE PRÁCTICAS PREPROFESIONALES",
        "aviso",
    )
    upsert_label(
        "A92",
        "La Comisión de Prácticas Preprofesionales, una vez revisada, analizada y validada "
        "la información reportada por el estudiante, ¿avala la aprobación de las horas de "
        "prácticas preprofesionales?",
        "label",
    )
    upsert_label("A94", "SI", "subtitulo")
    upsert_label("C94", "NO", "subtitulo")
    upsert_label("E94", "OBSERVACIONES", "subtitulo")

    data["etiquetas_estaticas"] = et

    for f in data.get("fases", []):
        if f.get("id") == "trazabilidad_firmas_y_aprobaciones":
            f["rango_filas"] = [96, 114]
        if f.get("id") == "fase_4_comision_practicas":
            f["rango_filas"] = [91, 95]
        if f.get("id") == "fase_2_entidad_receptora":
            f["rango_filas"] = [45, 73]

    JSON_PATH.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    assert data["grid"]["max_row"] == 114
    assert "A56:J56" in data["merges"]
    assert "A91:J91" in data["merges"]
    assert "A92:J93" in data["merges"]
    ui = sum(1 for c in data["campos"] if c.get("ui_only"))
    print(f"[OK] max_row=114 merges={len(data['merges'])} campos={len(data['campos'])} ui_only={ui}")
    print("criticos", [m for m in data["merges"] if m in {
        "A56:J56", "A91:J91", "A92:J93", "B53:C53", "B55:J55", "A87:J88"
    }])


if __name__ == "__main__":
    main()
