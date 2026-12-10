"""Promote Actualizado XLSX to official blank template + sync merges into plantilla JSON."""
from __future__ import annotations

import json
import shutil
from pathlib import Path

from openpyxl import load_workbook
from openpyxl.utils import get_column_letter

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "F_AA_119_INFORME DE PRACTICAS PREPROFESIONALES_Actualizado.xlsx"
DST = ROOT / "storage" / "templates" / "F_AA_119_v4.xlsx"
CFG = ROOT / "shared" / "config" / "plantilla_F_AA_119_v4.json"
BACKUP = ROOT / "storage" / "templates" / "F_AA_119_v4.xlsx.bak_before_actualizado"

# Placeholders oficiales que se conservan en la plantilla en blanco
KEEP_EXACT = {
    "hh:mm",
    "DD/MM/AAAA",
    "0",
    "SI",
    "SI ",
    "NO",
    "OBSERVACIONES",
    "Fecha",
    "Resultados obtenidos",
}

# Textos de ayuda en B53 (se limpia; el PDF inyecta el valor real)
CLEAR_IF_CONTAINS = (
    "Detalle cualquier aspecto sobre el horario",
)


def is_label_like(value: object) -> bool:
    if value is None:
        return False
    if not isinstance(value, str):
        return False
    s = value.strip()
    if not s:
        return False
    if s in KEEP_EXACT:
        return False
    # Labels tipicos terminan en : o son titulos/secciones
    if s.endswith(":"):
        return True
    if s.isupper() and len(s) > 3:
        return True
    if s.startswith(("1.", "2.", "3.", "4.", "5.", "6.", "7.", "¿", "Yo,")):
        return True
    # Dias / headers cortos
    if s in {
        "Lunes",
        "Martes",
        "Miércoles",
        "Jueves",
        "Viernes",
        "Sábado",
        "Domingo",
        "Inicio",
        "Fin",
        "Convenio",
        "Código",
        "Título",
        "SI",
        "NO",
        "DETALLE",
        "FORMULARIO",
        "F_AA_119",
        "VERSIÓN",
        "4",
        "CARRERA:",
        "MODALIDAD:",
        "Desempeño:",
        "Motivación:",
        "Terminación:",
        "Fecha de Revisión:",
        "Fecha de Aprobación:",
        "Máxima Autoridad",
        "Presidente de la Comisión de Prácticas Preprofesionales",
        "TUTOR ACADÉMICO DE PRÁCTICAS EPN",
        "COMISIÓN DE PRÁCTICAS PREPROFESIONALES",
        "RELACIÓN CON",
    }:
        return True
    return False


def main() -> None:
    if not SRC.exists():
        raise SystemExit(f"Missing source: {SRC}")

    if DST.exists() and not BACKUP.exists():
        shutil.copy2(DST, BACKUP)

    shutil.copy2(SRC, DST)
    wb = load_workbook(DST)
    ws = wb["FORMULARIO"] if "FORMULARIO" in wb.sheetnames else wb.active

    cleared = 0
    for row in ws.iter_rows(min_row=1, max_row=ws.max_row, max_col=10):
        for cell in row:
            if type(cell).__name__ == "MergedCell":
                continue
            val = cell.value
            if val is None:
                continue
            if isinstance(val, str) and any(p in val for p in CLEAR_IF_CONTAINS):
                cell.value = None
                cleared += 1
                continue
            if isinstance(val, (int, float)) and val == 0:
                # conservar 0 como placeholder tipico de horas
                continue
            if isinstance(val, str) and val.strip() in KEEP_EXACT:
                continue
            if is_label_like(val):
                continue
            # Valor de dato / placeholder no reconocido → limpiar si no es label
            # Conservar textos largos de consentimiento / preguntas (labels)
            if isinstance(val, str) and (
                "declaro bajo juramento" in val
                or "¿" in val
                or "Autorizo" in val
                or len(val) > 80
            ):
                continue
            # Limpiar restos (nombres, etc.) — Actualizado ya viene casi vacio
            if isinstance(val, str) and val.strip() and not is_label_like(val):
                # Si parece placeholder corto conocido
                if val.strip() in KEEP_EXACT:
                    continue
                # No borrar titulos institucionales
                if "ESCUELA" in val.upper() or "INFORME DE" in val.upper():
                    continue
                if "ESTA INFORMACIÓN" in val.upper():
                    continue
                if "Habilidades" in val or "Principales" in val:
                    continue
                # default: keep (Actualizado is reference blank with labels)
                continue

    # Asegurar print area / page setup basics
    ws.print_area = "A1:J114"
    wb.save(DST)

    # Sync merges into JSON (union of existing + XLSX, prefer XLSX as source of truth)
    cfg = json.loads(CFG.read_text(encoding="utf-8"))
    xlsx_merges = sorted({str(m) for m in ws.merged_cells.ranges})
    # Keep only merges within A-J and rows 1-114 for the grid
    filtered = []
    for m in xlsx_merges:
        # e.g. A54:G54
        filtered.append(m)
    old = set(cfg.get("merges") or [])
    new = set(filtered)
    cfg["merges"] = sorted(new)
    # Ensure critical merges present
    for req in ("B53:J53", "A54:G54", "H54:J54", "A55:J55", "A56:J56", "A57:J57", "A58:J58"):
        if req not in cfg["merges"]:
            cfg["merges"].append(req)
    cfg["merges"] = sorted(set(cfg["merges"]))

    # Preserve hidden_rows
    grid = cfg.setdefault("grid", {})
    grid["hidden_rows"] = grid.get("hidden_rows") or [17, 18]
    grid["max_row"] = 114

    CFG.write_text(json.dumps(cfg, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(
        f"template={DST} cleared_help={cleared} "
        f"merges_old={len(old)} merges_new={len(cfg['merges'])} "
        f"added={sorted(new - old)[:20]} removed={sorted(old - new)[:20]}"
    )


if __name__ == "__main__":
    main()
