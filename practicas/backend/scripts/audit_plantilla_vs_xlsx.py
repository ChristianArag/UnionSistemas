"""Compara merges y filas clave: XLSX oficial vs plantilla JSON."""
from __future__ import annotations

import json
from pathlib import Path

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[2]
XLSX = ROOT / "storage" / "templates" / "F_AA_119_v4.xlsx"
JSON = ROOT / "shared" / "config" / "plantilla_F_AA_119_v4.json"


def main() -> None:
    wb = load_workbook(XLSX)
    ws = wb["FORMULARIO"] if "FORMULARIO" in wb.sheetnames else wb.active
    xlsx_merges = sorted(str(m) for m in ws.merged_cells.ranges)
    data = json.loads(JSON.read_text(encoding="utf-8"))
    json_merges = sorted(data.get("merges", []))

    print("XLSX max_row", ws.max_row, "JSON max_row", data["grid"]["max_row"])
    print("xlsx merges", len(xlsx_merges), "json merges", len(json_merges))

    only_xlsx = set(xlsx_merges) - set(json_merges)
    only_json = set(json_merges) - set(xlsx_merges)
    print("\nONLY XLSX (missing in JSON):", len(only_xlsx))
    for m in sorted(only_xlsx):
        print(" ", m)
    print("\nONLY JSON (extra vs XLSX):", len(only_json))
    for m in sorted(only_json):
        print(" ", m)

    print("\n--- Labels A50-60 / A88-96 ---")
    for r in list(range(50, 61)) + list(range(88, 97)):
        vals = [(c, ws.cell(r, c).value) for c in range(1, 11) if ws.cell(r, c).value]
        print(r, vals)

    print("\n--- JSON campos fila 53-58 ---")
    for c in data["campos"]:
        r = c.get("fila_ui")
        if r is None:
            r = int("".join(ch for ch in c["celda"] if ch.isdigit()) or 0)
        if 53 <= r <= 58 or c.get("ui_only"):
            print(
                f"  {c['celda']:4} f{r} {c['path'].split('.')[-1]:30} "
                f"pdf={c.get('pdf_celda')} ui_only={c.get('ui_only')}"
            )

    print("\n--- JSON etiquetas 53-58 / 90-94 ---")
    for e in data["etiquetas_estaticas"]:
        r = int("".join(ch for ch in e["celda"] if ch.isdigit()) or 0)
        if 53 <= r <= 58 or 90 <= r <= 96:
            print(f"  {e['celda']} {e['texto'][:60]}")


if __name__ == "__main__":
    main()
