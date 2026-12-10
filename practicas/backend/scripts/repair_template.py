"""
repair_template.py — Restaura F_AA_119_v4.xlsx eliminando las 3 filas
añadidas por apply_hito1_plantilla.py (Inicio Almuerzo, Fin Almuerzo,
Práctica Remunerada) y salva la plantilla como la versión oficial PDF.

Uso:
    python scripts/repair_template.py [--dry-run]
"""
from __future__ import annotations

import sys
import shutil
from pathlib import Path

try:
    from openpyxl import load_workbook
    from openpyxl.styles import Border, Side, PatternFill, Alignment, Font
    from openpyxl.utils import get_column_letter
except ImportError:
    print("ERROR: instala openpyxl: pip install openpyxl")
    sys.exit(1)

ROOT = Path(__file__).resolve().parents[2]
TEMPLATE = ROOT / "storage" / "templates" / "F_AA_119_v4.xlsx"
BACKUP   = ROOT / "storage" / "templates" / "F_AA_119_v4_CON_ALMUERZO.xlsx"

# Filas que apply_hito1 insertó (en el xlsx modificado)
ROWS_TO_DELETE = [53, 54, 55]   # Inicio Almuerzo, Fin Almuerzo, Práctica Remunerada


def _unmerge_row(ws, row: int) -> None:
    """Desune todas las celdas fusionadas que incluyan esta fila."""
    for rng in list(ws.merged_cells.ranges):
        if rng.min_row <= row <= rng.max_row:
            try:
                ws.unmerge_cells(str(rng))
            except Exception:
                pass


def delete_rows_safe(ws, rows: list[int]) -> None:
    """Elimina filas de mayor a menor índice (para que los índices no se desfasen)."""
    for row in sorted(rows, reverse=True):
        _unmerge_row(ws, row)
        ws.delete_rows(row)
    print(f"  Eliminadas filas: {sorted(rows)}")


def verify_result(ws) -> None:
    print("\nVerificación filas 50–60 tras limpieza:")
    for row in ws.iter_rows(min_row=50, max_row=60):
        vals = [(c.coordinate, c.value) for c in row if c.value is not None]
        if vals:
            print(" ", vals)


def main(dry_run: bool = False) -> None:
    if not TEMPLATE.exists():
        print(f"ERROR: plantilla no encontrada: {TEMPLATE}")
        sys.exit(1)

    # Backup (si aún no existe)
    if not BACKUP.exists():
        shutil.copy2(TEMPLATE, BACKUP)
        print(f"Backup creado: {BACKUP}")
    else:
        print(f"Backup ya existe: {BACKUP}")

    wb = load_workbook(TEMPLATE)
    ws = wb["FORMULARIO"] if "FORMULARIO" in wb.sheetnames else wb.active
    if ws is None:
        print("ERROR: no se encontró hoja FORMULARIO.")
        sys.exit(1)

    # Confirmar que son las filas correctas antes de borrar
    labels_found = {}
    for row in ROWS_TO_DELETE:
        a_val = ws.cell(row=row, column=1).value
        labels_found[row] = a_val
        print(f"  Fila {row}: A={a_val!r}")

    almuerzo_labels = {"inicio almuerzo", "fin almuerzo", "práctica remunerada",
                       "practica remunerada", "inicio almuerzo", "fin almuerzo"}
    confirmed = all(
        str(v or "").lower().strip().split(":")[0] in almuerzo_labels or
        "almuerzo" in str(v or "").lower() or
        "remunerada" in str(v or "").lower()
        for v in labels_found.values() if v
    )

    if not confirmed:
        print("\nADVERTENCIA: No todas las filas son las esperadas de Hito1.")
        print("Contenido encontrado:", labels_found)
        if "--force" not in sys.argv:
            print("Usa --force para continuar de todas formas.")
            sys.exit(1)

    if dry_run:
        print("\n[DRY-RUN] No se guardará ningún cambio.")
        return

    delete_rows_safe(ws, ROWS_TO_DELETE)
    verify_result(ws)

    wb.save(TEMPLATE)
    print(f"\nPlantilla oficial restaurada: {TEMPLATE}")
    print("El backup con las filas de almuerzo sigue en:", BACKUP)


if __name__ == "__main__":
    dry = "--dry-run" in sys.argv
    main(dry_run=dry)
