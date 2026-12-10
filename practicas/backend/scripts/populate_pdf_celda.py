"""
populate_pdf_celda.py — Añade el campo `pdf_celda` explícito a cada campo
del JSON de config cuya celda UI está desplazada respecto a la plantilla
PDF oficial limpia.

Regla: campos con fila UI >= 56 mapean a fila_pdf = fila_ui - 3
(porque la plantilla PDF no tiene las 3 filas UI-only: 53, 54, 55).

Campos con fila < 56 ya son idénticos entre UI y PDF → pdf_celda = None (omitir).
Campos ui_only → pdf_celda = None (no van al PDF).

Uso:
    python scripts/populate_pdf_celda.py
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
JSON_PATH = ROOT / "shared" / "config" / "plantilla_F_AA_119_v4.json"

# Exactamente las mismas constantes que el pdf_generator usaba antes
UI_OFFSET_FROM_ROW = 56  # Filas UI >= 56 tienen offset de 3 respecto al PDF
PDF_DELTA = 3            # Restar 3 para obtener coord PDF limpia


def ui_to_pdf_coord(celda: str) -> str | None:
    """Calcula la coordenada PDF. Devuelve None si es igual a celda."""
    m = re.fullmatch(r"([A-Z]+)(\d+)", celda.upper())
    if not m:
        return None
    col, row = m.group(1), int(m.group(2))
    if row >= UI_OFFSET_FROM_ROW:
        return f"{col}{row - PDF_DELTA}"
    return None  # Sin cambio


def main() -> None:
    data = json.loads(JSON_PATH.read_text(encoding="utf-8"))

    updated = 0
    skipped_ui_only = 0
    no_change = 0

    for campo in data["campos"]:
        if campo.get("ui_only"):
            # Los campos UI-only nunca van al PDF; limpiar pdf_celda si hubiera
            campo.pop("pdf_celda", None)
            skipped_ui_only += 1
            continue

        pdf_coord = ui_to_pdf_coord(campo["celda"])
        if pdf_coord is not None:
            campo["pdf_celda"] = pdf_coord
            updated += 1
        else:
            # Mismo coord en UI y PDF → eliminar pdf_celda si estuviera
            campo.pop("pdf_celda", None)
            no_change += 1

    JSON_PATH.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")

    print("pdf_celda poblado exitosamente:")
    print(f"  Campos actualizados con pdf_celda: {updated}")
    print(f"  Campos sin cambio (pdf_celda=None): {no_change}")
    print(f"  Campos ui_only (excluidos del PDF): {skipped_ui_only}")
    print(f"  Total campos: {len(data['campos'])}")

    # Verificación spot-check
    print("\nVerificación spot-check:")
    spot = {
        "fase_2_entidad_receptora.actividades_realizadas.observaciones_horario": "B53",
        "fase_2_entidad_receptora.actividades_realizadas.descripcion_actividades.principales_desarrolladas": "A56",
        "fase_3_tutor_academico.seguimiento_y_evaluacion.novedades_reportadas": "A76",
        "fase_4_comision_practicas.recomendacion_comision.observaciones": "G94",
    }
    for path, expected_pdf in spot.items():
        campo = next((c for c in data["campos"] if c["path"] == path), None)
        if campo:
            actual = campo.get("pdf_celda", campo["celda"])
            status = "OK" if actual == expected_pdf else "FAIL"
            print(f"  [{status}] {path.split('.')[-1]}: celda={campo['celda']} → pdf_celda={actual} (esperado={expected_pdf})")
        else:
            print(f"  [MISSING] {path}")


if __name__ == "__main__":
    main()
