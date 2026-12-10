"""
Restaura plantilla 1:1 desde snapshot limpio (pre-desfase) y añade
controles de almuerzo/remuneración como ui_only EMBEBIDOS en B53
(sin filas extra ni desplazamiento de coordenadas).
"""
from __future__ import annotations

import json
from pathlib import Path

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[2]
JSON_PATH = ROOT / "shared" / "config" / "plantilla_F_AA_119_v4.json"
XLSX = ROOT / "storage" / "templates" / "F_AA_119_v4.xlsx"
CLEAN = ROOT / "backend" / "scripts" / "_plantilla_9aac3cb.json"

EMBED_FIELDS = [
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
        "ui_embed": "observaciones_panel",
    },
    {
        "path": "fase_2_entidad_receptora.actividades_realizadas.horas_almuerzo",
        "celda": "B53",
        "label": "Duración Almuerzo (horas)",
        "tipo": "number",
        "fase": "fase_2_entidad_receptora",
        "requerido": False,
        "columna_ui": "B",
        "fila_ui": 53,
        "ui_only": True,
        "ui_embed": "observaciones_panel",
    },
    {
        "path": "fase_2_entidad_receptora.actividades_realizadas.practica_remunerada",
        "celda": "B53",
        "label": "Pasantía Remunerada / Pagada (Sí / No)",
        "tipo": "enum",
        "fase": "fase_2_entidad_receptora",
        "requerido": True,
        "opciones": ["Sí", "No"],
        "columna_ui": "B",
        "fila_ui": 53,
        "ui_only": True,
        "ui_embed": "observaciones_panel",
    },
    {
        "path": "fase_2_entidad_receptora.actividades_realizadas.valor_mensual_cancelado",
        "celda": "B53",
        "label": "Valor Mensual Cancelado ($)",
        "tipo": "number",
        "fase": "fase_2_entidad_receptora",
        "requerido": False,
        "columna_ui": "B",
        "fila_ui": 53,
        "ui_only": True,
        "ui_embed": "observaciones_panel",
    },
]


def main() -> None:
    if CLEAN.exists():
        data = json.loads(CLEAN.read_text(encoding="utf-8-sig"))
    else:
        import subprocess
        try:
            raw = subprocess.check_output(
                ["git", "show", "9aac3cb:shared/config/plantilla_F_AA_119_v4.json"],
                cwd=str(ROOT),
            )
            data = json.loads(raw.decode("utf-8"))
        except Exception:
            data = json.loads(JSON_PATH.read_text(encoding="utf-8"))

    # Merges oficiales del XLSX actual + B53:J53 para el recuadro Observaciones UI
    wb = load_workbook(XLSX)
    ws = wb["FORMULARIO"] if "FORMULARIO" in wb.sheetnames else wb.active
    merges: list[str] = []
    seen_m: set[str] = set()
    for m in [str(x) for x in ws.merged_cells.ranges] + ["B53:J53"]:
        if m not in seen_m:
            seen_m.add(m)
            merges.append(m)
    data["merges"] = merges

    data["grid"]["max_row"] = 114

    # Quitar cualquier ui_only/embed previo y observaciones duplicada
    drop_suffixes = (
        "considera_hora_almuerzo",
        "horas_almuerzo",
        "practica_remunerada",
        "valor_mensual_cancelado",
        "almuerzo_considera",
        "almuerzo_horas",
    )
    kept = []
    for c in data["campos"]:
        p = c.get("path", "")
        if c.get("ui_only") or c.get("ui_embed"):
            continue
        if any(p.endswith(s) for s in drop_suffixes):
            continue
        # Normalizar campos clave 1:1 oficiales
        if p.endswith("observaciones_horario"):
            c.update(
                {
                    "celda": "B53",
                    "columna_ui": "B",
                    "fila_ui": 53,
                    "pdf_celda": "B53",
                    "ui_embed": "observaciones_panel",
                    "label": "Observaciones",
                    "tipo": "textarea",
                }
            )
        elif p.endswith("numero_total_horas_practicas"):
            c.update({"celda": "H54", "columna_ui": "H", "fila_ui": 54, "pdf_celda": "H54"})
        elif p.endswith("principales_desarrolladas"):
            c.update({"celda": "A56", "columna_ui": "A", "fila_ui": 56, "pdf_celda": "A56"})
        elif p.endswith("habilidades_adquiridas"):
            c.update({"celda": "A58", "columna_ui": "A", "fila_ui": 58, "pdf_celda": "A58"})
        elif p.endswith("observaciones_acciones_mejora"):
            c.update({"celda": "A87", "columna_ui": "A", "fila_ui": 87, "pdf_celda": "A87"})
        kept.append(c)

    # Insertar embed fields antes de observaciones_horario
    obs_idx = next(
        i for i, c in enumerate(kept) if c["path"].endswith("observaciones_horario")
    )
    for j, campo in enumerate(EMBED_FIELDS):
        kept.insert(obs_idx + j, campo)
    data["campos"] = kept

    # Etiquetas: garantizar oficiales en 53-55 / 91
    def upsert(celda: str, texto: str, estilo: str = "label") -> None:
        for e in data["etiquetas_estaticas"]:
            if str(e.get("celda", "")).upper() == celda:
                e["texto"] = texto
                e["estilo"] = estilo
                return
        data["etiquetas_estaticas"].append(
            {"celda": celda, "texto": texto, "estilo": estilo}
        )

    # Eliminar etiquetas UI erróneas de almuerzo/pasantía en 53-55
    data["etiquetas_estaticas"] = [
        e
        for e in data["etiquetas_estaticas"]
        if not (
            str(e.get("celda", "")).upper()
            in {"A53", "D53", "A54", "D54", "G54", "A55", "E55"}
            and any(
                x in str(e.get("texto", "")).lower()
                for x in (
                    "almuerzo",
                    "duraci",
                    "pasant",
                    "remuner",
                    "valor ($)",
                    "valor mensual",
                    "total horas",
                    "observaciones generales",
                )
            )
        )
    ]

    upsert("A53", "Observaciones:", "label")
    upsert("A54", "Número total de horas de prácticas:", "label")
    upsert("A55", "Principales actividades desarrolladas:", "label")
    upsert(
        "A91",
        "ESTA INFORMACIÓN DEBE SER LLENADA POR LA COMISIÓN DE PRÁCTICAS PREPROFESIONALES",
        "aviso",
    )

    # Quitar fantasmas >114
    data["etiquetas_estaticas"] = [
        e
        for e in data["etiquetas_estaticas"]
        if int("".join(ch for ch in str(e.get("celda", "")) if ch.isdigit()) or 0) <= 114
    ]

    for f in data.get("fases", []):
        if f.get("id") == "fase_2_entidad_receptora":
            f["rango_filas"] = [45, 70]
        if f.get("id") == "fase_4_comision_practicas":
            f["rango_filas"] = [91, 95]
        if f.get("id") == "trazabilidad_firmas_y_aprobaciones":
            f["rango_filas"] = [96, 114]

    # Fix merges list properly
    merges2: list[str] = []
    seen2: set[str] = set()
    for m in data["merges"]:
        if m not in seen2:
            seen2.add(m)
            merges2.append(m)
    data["merges"] = merges2

    JSON_PATH.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    assert data["grid"]["max_row"] == 114
    assert any(c["path"].endswith("observaciones_horario") and c["celda"] == "B53" for c in data["campos"])
    assert any(c["path"].endswith("principales_desarrolladas") and c["celda"] == "A56" for c in data["campos"])
    ui = [c for c in data["campos"] if c.get("ui_only")]
    print(f"[OK] restored 1:1 max_row=114 campos={len(data['campos'])} ui_embed={len(ui)}")
    print("obs B53, numero H54, principales A56, acciones A87")
    print("critical merges", {m: m in data["merges"] for m in ("A56:J56", "A91:J91", "B53:J53", "A87:J88")})


if __name__ == "__main__":
    main()
