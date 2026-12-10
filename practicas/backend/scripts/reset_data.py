"""
reset_data.py - Script de reinicio del sistema EPN Informes

Limpia todos los datos transaccionales del sistema (formularios, archivos,
actas, matrices) manteniendo intactos los usuarios seed.

Tablas afectadas:
  - Formulario         - Todos los informes F_AA_119
  - FormularioDetalle  - Resumenes ejecutivos
  - FileStorage        - Registros de archivos PDF/XLSX
  - ActaDocumento      - Historial de actas .docx generadas
  - MatrizFila         - Filas importadas de la matriz Excel (si existe)

Tablas PRESERVADAS:
  - Usuario            - Los usuarios seed (estudiante, tutor, secretaria)

Uso (desde cualquier directorio):
  python backend/scripts/reset_data.py            # Modo interactivo (pide confirmacion)
  python backend/scripts/reset_data.py --force    # Sin confirmacion
  python backend/scripts/reset_data.py --keep-files  # Solo limpia BD, no archivos
"""

import argparse
import sqlite3
import sys
from pathlib import Path

# backend/scripts/reset_data.py -> raiz del monorepo
REPO_ROOT = Path(__file__).resolve().parents[2]
DB_PATH = REPO_ROOT / "storage" / "database" / "epn_informes.db"

# Tablas a vaciar en orden para respetar FK (hijos primero)
TABLES_TO_CLEAR = [
    "ActaDocumento",
    "FileStorage",
    "FormularioDetalle",
    "Formulario",
]

# Tablas opcionales que pueden no existir en todas las versiones
OPTIONAL_TABLES = [
    "MatrizFila",
    "MatrizImportacion",
]

# Directorios de archivos fisicos a limpiar (todo bajo storage/)
UPLOAD_DIRS = [
    REPO_ROOT / "storage" / "datafile",
    REPO_ROOT / "storage" / "generated",
]

# Colores ANSI
RESET  = "\033[0m"
RED    = "\033[91m"
GREEN  = "\033[92m"
YELLOW = "\033[93m"
CYAN   = "\033[96m"
BOLD   = "\033[1m"


def c(color, text):
    return f"{color}{text}{RESET}"


def confirm(message):
    resp = input(f"{message} [s/N]: ").strip().lower()
    return resp in ("s", "si", "y", "yes")


def reset_database(conn):
    """Borra los datos de todas las tablas objetivo."""
    cursor = conn.cursor()
    deleted = {}

    cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
    existing = {row[0] for row in cursor.fetchall()}

    cursor.execute("PRAGMA foreign_keys = OFF")

    for table in TABLES_TO_CLEAR + OPTIONAL_TABLES:
        if table not in existing:
            print(f"        {c(YELLOW, '[!]')} Tabla '{table}' no existe - omitida")
            continue
        cursor.execute(f"SELECT COUNT(*) FROM \"{table}\"")
        count_before = cursor.fetchone()[0]
        cursor.execute(f"DELETE FROM \"{table}\"")
        deleted[table] = count_before

    # Reiniciar secuencias AUTOINCREMENT
    tables_in_db = [t for t in TABLES_TO_CLEAR + OPTIONAL_TABLES if t in existing]
    if tables_in_db:
        placeholders = ", ".join(f"'{t}'" for t in tables_in_db)
        try:
            cursor.execute(f"DELETE FROM sqlite_sequence WHERE name IN ({placeholders})")
        except sqlite3.OperationalError:
            pass  # sqlite_sequence no existe si no hay AUTOINCREMENT aun

    cursor.execute("PRAGMA foreign_keys = ON")
    conn.commit()
    return deleted


def clean_upload_dirs():
    """Elimina archivos fisicos en los directorios de uploads."""
    removed = []
    for directory in UPLOAD_DIRS:
        if not directory.exists():
            continue
        for f in directory.rglob("*"):
            if f.is_file():
                try:
                    f.unlink()
                    removed.append(str(f.relative_to(directory.parent)))
                except OSError as e:
                    print(f"        {c(RED, '[ERR]')} eliminando {f}: {e}")
    return removed


def verify_users(conn):
    """Cuenta los usuarios que permanecen intactos."""
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT COUNT(*) FROM Usuario")
        return cursor.fetchone()[0]
    except sqlite3.OperationalError:
        cursor.execute("SELECT COUNT(*) FROM usuarios")
        return cursor.fetchone()[0]


def main():
    parser = argparse.ArgumentParser(
        description="Reinicia los datos transaccionales del sistema EPN Informes."
    )
    parser.add_argument("--force", "-f", action="store_true",
                        help="Ejecutar sin pedir confirmacion.")
    parser.add_argument("--keep-files", action="store_true",
                        help="No eliminar archivos fisicos de uploads.")
    args = parser.parse_args()

    print()
    print(c(BOLD, "=" * 60))
    print(c(BOLD, "  RESET DEL SISTEMA - EPN Informes de Practicas"))
    print(c(BOLD, "=" * 60))
    print()
    print(f"  Base de datos : {c(CYAN, str(DB_PATH))}")
    print()

    if not DB_PATH.exists():
        print(c(RED, "  ERROR: No se encontro la base de datos en:"))
        print(c(RED, f"         {DB_PATH}"))
        sys.exit(1)

    print(c(YELLOW, "  [!] Se borraran TODOS los formularios, archivos y actas."))
    print(c(GREEN,  "  [OK] Los usuarios seed permaneceran intactos."))
    print()

    if not args.force:
        if not confirm(c(RED, "  Confirma el reinicio completo del sistema?")):
            print(c(YELLOW, "\n  Operacion cancelada. No se modifico nada.\n"))
            sys.exit(0)

    print()

    user_count = 0
    with sqlite3.connect(DB_PATH) as conn:
        print(c(CYAN, "  [1/3] Limpiando base de datos..."))
        deleted = reset_database(conn)
        for table, count in deleted.items():
            print(f"        {c(GREEN, '[OK]')} {table:<25} {c(YELLOW, str(count))} fila(s) eliminadas")

        print()
        print(c(CYAN, "  [2/3] Verificando usuarios seed..."))
        user_count = verify_users(conn)
        print(f"        {c(GREEN, '[OK]')} {user_count} usuario(s) preservados intactos")

    removed_files = []
    if not args.keep_files:
        print()
        print(c(CYAN, "  [3/3] Eliminando archivos fisicos de uploads..."))
        removed_files = clean_upload_dirs()
        if removed_files:
            for filepath in removed_files[:10]:
                print(f"        {c(RED, '[DEL]')} {filepath}")
            if len(removed_files) > 10:
                print(f"        ... y {len(removed_files) - 10} archivo(s) mas")
        else:
            print(f"        {c(YELLOW, '[!]')} No se encontraron archivos que eliminar")
    else:
        print()
        print(c(YELLOW, "  [3/3] Archivos fisicos preservados (--keep-files activo)"))

    # Resumen final
    print()
    print(c(BOLD, "=" * 60))
    total_rows = sum(deleted.values())
    print(c(GREEN, "  [OK] Sistema reiniciado correctamente."))
    print(f"       Registros eliminados : {c(YELLOW, str(total_rows))}")
    print(f"       Archivos eliminados  : {c(YELLOW, str(len(removed_files)) if not args.keep_files else 'N/A (preservados)')}")
    print(f"       Usuarios intactos    : {c(GREEN, str(user_count))}")
    print(c(BOLD, "=" * 60))
    print()
    print(c(CYAN, "  Reinicia el servidor para aplicar los cambios:"))
    print("  uvicorn app.main:app --reload --host 0.0.0.0 --port 8000")
    print()


if __name__ == "__main__":
    main()
