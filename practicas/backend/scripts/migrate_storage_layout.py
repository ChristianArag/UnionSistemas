"""
migrate_storage_layout.py - Centraliza el almacenamiento local bajo storage/

Mueve los datos que historicamente vivian dispersos dentro de backend/ al
directorio storage/ de la raiz del monorepo, y reescribe las rutas absolutas
que quedaron guardadas en la base de datos.

Movimientos:
  backend/data/epn_informes.db        -> storage/database/epn_informes.db
  backend/uploads/pdf_firmados/*      -> storage/datafile/pdf_firmados/*
  backend/generated/*                 -> storage/generated/*        (incl. actas/)

Reescrituras en la BD:
  FileStorage.Path
  ActaDocumento.PathArchivo
  Formulario.Datos -> documento_firmado.ruta_archivo (JSON)

El script es idempotente: si ya se ejecuto, no vuelve a mover nada y solo
reporta el estado. Los ficheros nunca se sobreescriben ni se borran.

Uso (desde cualquier directorio):
  python backend/scripts/migrate_storage_layout.py --dry-run   # solo reporta
  python backend/scripts/migrate_storage_layout.py             # aplica
"""

import argparse
import json
import shutil
import sqlite3
from pathlib import Path

# backend/scripts/migrate_storage_layout.py -> raiz del monorepo
REPO_ROOT = Path(__file__).resolve().parents[2]

OLD_DB = REPO_ROOT / "backend" / "data" / "epn_informes.db"
NEW_DB = REPO_ROOT / "storage" / "database" / "epn_informes.db"

# (origen, destino) para los directorios de artefactos
DIR_MOVES = [
    (REPO_ROOT / "backend" / "uploads" / "pdf_firmados",
     REPO_ROOT / "storage" / "datafile" / "pdf_firmados"),
    (REPO_ROOT / "backend" / "generated",
     REPO_ROOT / "storage" / "generated"),
]

# Prefijos de ruta a reescribir en la BD (se aplican sobre str(Path) absoluto)
PATH_REWRITES = [
    (str(REPO_ROOT / "backend" / "uploads" / "pdf_firmados"),
     str(REPO_ROOT / "storage" / "datafile" / "pdf_firmados")),
    (str(REPO_ROOT / "backend" / "generated"),
     str(REPO_ROOT / "storage" / "generated")),
    (str(REPO_ROOT / "backend" / "data"),
     str(REPO_ROOT / "storage" / "database")),
]

RESET = "\033[0m"
RED = "\033[91m"
GREEN = "\033[92m"
YELLOW = "\033[93m"
CYAN = "\033[96m"
BOLD = "\033[1m"


def c(color: str, text: str) -> str:
    return f"{color}{text}{RESET}"


def move_tree(src: Path, dst: Path, dry_run: bool) -> tuple[int, int]:
    """Mueve el contenido de `src` dentro de `dst`. Devuelve (movidos, omitidos)."""
    if not src.exists():
        rel = src.relative_to(REPO_ROOT)
        print(f"        {c(YELLOW, '[--]')} {rel} no existe - nada que mover")
        return (0, 0)

    moved = skipped = 0
    for item in sorted(src.rglob("*")):
        if not item.is_file():
            continue
        target = dst / item.relative_to(src)
        if target.exists():
            print(f"        {c(YELLOW, '[=]')} ya existe, se omite: {target.name}")
            skipped += 1
            continue
        if not dry_run:
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.move(str(item), str(target))
        moved += 1
    print(
        f"        {c(GREEN, '[OK]')} {src.relative_to(REPO_ROOT)} -> "
        f"{dst.relative_to(REPO_ROOT)}: {moved} movido(s), {skipped} omitido(s)"
    )
    return (moved, skipped)


def move_db(dry_run: bool) -> Path:
    """Mueve la BD a storage/database. Devuelve la ruta que se debe usar."""
    if NEW_DB.exists():
        if OLD_DB.exists():
            print(c(RED, "        [!] Existen DOS bases de datos:"))
            print(c(RED, f"            {OLD_DB}"))
            print(c(RED, f"            {NEW_DB}"))
            print(c(RED, "            Se usara la de storage/. Revisa y borra la otra a mano."))
        else:
            print(f"        {c(GREEN, '[OK]')} BD ya esta en storage/database")
        return NEW_DB

    if not OLD_DB.exists():
        print(c(YELLOW, "        [--] No se encontro ninguna base de datos"))
        return NEW_DB

    origen = OLD_DB.relative_to(REPO_ROOT)
    destino = NEW_DB.relative_to(REPO_ROOT)
    print(f"        {c(GREEN, '[OK]')} {origen} -> {destino}")
    if not dry_run:
        NEW_DB.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(OLD_DB), str(NEW_DB))
    return NEW_DB


def rewrite_db_paths(db_path: Path, dry_run: bool) -> None:
    """Reescribe las rutas absolutas guardadas en la BD."""
    if not db_path.exists():
        print(c(YELLOW, "        [--] Sin BD: no hay rutas que reescribir"))
        return

    conn = sqlite3.connect(db_path)
    cur = conn.cursor()
    cur.execute("SELECT name FROM sqlite_master WHERE type='table'")
    tables = {row[0] for row in cur.fetchall()}

    targets = [
        ("FileStorage", "Path"),
        ("ActaDocumento", "PathArchivo"),
    ]

    total = 0
    for table, column in targets:
        if table not in tables:
            print(f"        {c(YELLOW, '[!]')} Tabla '{table}' no existe - omitida")
            continue
        for old, new in PATH_REWRITES:
            # Se comparan tal cual y tambien con barras invertidas escapadas (JSON)
            variants = [(old, new)]
            if "\\" in old:
                variants.append((old.replace("\\", "\\\\"), new.replace("\\", "\\\\")))
            for old_v, new_v in variants:
                cur.execute(
                    f'SELECT COUNT(*) FROM "{table}" WHERE "{column}" LIKE ?',
                    (f"%{old_v}%",),
                )
                hits = cur.fetchone()[0]
                if not hits:
                    continue
                total += hits
                print(f"        {c(CYAN, '[~]')} {table}.{column}: {hits} fila(s)")
                if not dry_run:
                    cur.execute(
                        f'UPDATE "{table}" SET "{column}" = REPLACE("{column}", ?, ?) '
                        f'WHERE "{column}" LIKE ?',
                        (old_v, new_v, f"%{old_v}%"),
                    )

    if not dry_run:
        conn.commit()
    conn.close()
    if total == 0:
        print(f"        {c(GREEN, '[OK]')} Ninguna ruta antigua encontrada (ya migrado)")


def rewrite_documento_firmado(db_path: Path, dry_run: bool) -> None:
    """Reapunta `documento_firmado.ruta_archivo` en el JSON de cada formulario.

    Este campo guardaba una ruta relativa (`uploads\\pdf_firmados\\...`), asi que
    se reescribe parseando el JSON en vez de sustituyendo texto: un REPLACE por
    subcadena tambien afectaria a las rutas absolutas que la contienen.
    """
    if not db_path.exists():
        return

    destino = REPO_ROOT / "storage" / "datafile" / "pdf_firmados"
    conn = sqlite3.connect(db_path)
    cur = conn.cursor()
    cur.execute("SELECT idFormulario, Datos FROM Formulario WHERE Datos LIKE '%ruta_archivo%'")
    filas = cur.fetchall()

    cambiadas = 0
    for fid, datos_raw in filas:
        try:
            datos = json.loads(datos_raw)
        except (TypeError, ValueError):
            print(f"        {c(RED, '[ERR]')} {fid}: Datos no es JSON valido - omitido")
            continue

        doc = datos.get("documento_firmado")
        if not isinstance(doc, dict):
            continue
        actual = doc.get("ruta_archivo")
        if not actual:
            continue

        nombre = Path(str(actual).replace("\\", "/")).name
        nueva = str(destino / nombre)
        if actual == nueva:
            continue

        print(f"        {c(CYAN, '[~]')} {fid}: {actual} -> {nueva}")
        cambiadas += 1
        if not dry_run:
            doc["ruta_archivo"] = nueva
            cur.execute(
                "UPDATE Formulario SET Datos = ? WHERE idFormulario = ?",
                (json.dumps(datos, ensure_ascii=False), fid),
            )

    if not dry_run:
        conn.commit()
    conn.close()
    if cambiadas == 0:
        print(f"        {c(GREEN, '[OK]')} documento_firmado ya apunta a storage/ (o no aplica)")


def prune_empty_dirs(dry_run: bool) -> None:
    """Elimina los directorios vacios que quedan dentro de backend/."""
    candidates = [
        REPO_ROOT / "backend" / "uploads" / "pdf_firmados",
        REPO_ROOT / "backend" / "uploads",
        REPO_ROOT / "backend" / "generated" / "actas",
        REPO_ROOT / "backend" / "generated",
        REPO_ROOT / "backend" / "data",
    ]
    for d in candidates:
        if not d.is_dir():
            continue
        rel = d.relative_to(REPO_ROOT)
        if any(d.iterdir()):
            print(f"        {c(YELLOW, '[!]')} {rel} no esta vacio - se conserva")
            continue
        print(f"        {c(GREEN, '[OK]')} eliminando directorio vacio {rel}")
        if not dry_run:
            d.rmdir()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dry-run", action="store_true",
                        help="Muestra lo que haria sin modificar nada.")
    args = parser.parse_args()

    print()
    print(c(BOLD, "=" * 64))
    print(c(BOLD, "  MIGRACION DE ALMACENAMIENTO -> storage/"))
    print(c(BOLD, "=" * 64))
    print(f"  Raiz del monorepo : {c(CYAN, str(REPO_ROOT))}")
    if args.dry_run:
        print(f"  Modo              : {c(YELLOW, 'DRY-RUN (no se modifica nada)')}")
    print()

    print(c(CYAN, "  [1/4] Moviendo base de datos..."))
    db_path = move_db(args.dry_run)

    print()
    print(c(CYAN, "  [2/4] Moviendo artefactos..."))
    for src, dst in DIR_MOVES:
        move_tree(src, dst, args.dry_run)

    print()
    print(c(CYAN, "  [3/4] Reescribiendo rutas en la base de datos..."))
    # En dry-run la BD puede no estar aun en su destino: se lee donde exista.
    read_db = db_path if db_path.exists() else OLD_DB
    rewrite_db_paths(read_db, args.dry_run)
    rewrite_documento_firmado(read_db, args.dry_run)

    print()
    print(c(CYAN, "  [4/4] Limpiando directorios vacios en backend/..."))
    prune_empty_dirs(args.dry_run)

    print()
    print(c(BOLD, "=" * 64))
    if args.dry_run:
        print(c(YELLOW, "  DRY-RUN completado. Vuelve a ejecutar sin --dry-run para aplicar."))
    else:
        print(c(GREEN, "  Migracion completada."))
        print(f"  BD activa: {c(CYAN, str(NEW_DB))}")
    print(c(BOLD, "=" * 64))
    print()


if __name__ == "__main__":
    main()
