# -*- coding: utf-8 -*-
"""Siembra los usuarios iniciales de prueba en la tabla `Usuario` de SQLite (RediseñoBD).

Usuarios creados:
  - 1 Tutor académico
  - 1 Secretaría
  - 4 Estudiantes

Contraseña por defecto: epn2026
"""

from __future__ import annotations

import sqlite3
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

BACKEND_ROOT = Path(__file__).resolve().parents[1]
DB_PATH = BACKEND_ROOT.parent / "storage" / "database" / "epn_informes.db"

USUARIOS = [
    (
        "tut-001",
        "carlos.andrade@epn.edu.ec",
        "epn2026",
        "Carlos Eduardo",
        "Andrade Morales",
        "tutor",
        "1712345678",
        None,
        None,
        None,
        "Facultad de Ingenieria de Sistemas",
        "Activo",
        0,
    ),
    (
        "sec-001",
        "secretaria@epn.edu.ec",
        "epn2026",
        "Maria Elena",
        "Salazar Ortiz",
        "secretaria",
        "1709876543",
        None,
        None,
        None,
        "Facultad de Ingenieria de Sistemas",
        "Activo",
        0,
    ),
    (
        "est-001",
        "genesis.vasconez@epn.edu.ec",
        "epn2026",
        "Genesis Daena",
        "Vasconez Rios",
        "estudiante",
        "1723456789",
        "Ingenieria en Sistemas",
        180,
        "carlos.andrade@epn.edu.ec",
        "Facultad de Ingenieria de Sistemas",
        "Activo",
        0,
    ),
    (
        "est-002",
        "miguel.torres@epn.edu.ec",
        "epn2026",
        "Miguel Angel",
        "Torres Salazar",
        "estudiante",
        "1734567890",
        "Ingenieria en Sistemas",
        165,
        "carlos.andrade@epn.edu.ec",
        "Facultad de Ingenieria de Sistemas",
        "Activo",
        0,
    ),
    (
        "est-003",
        "valeria.mora@epn.edu.ec",
        "epn2026",
        "Valeria Alejandra",
        "Mora Cifuentes",
        "estudiante",
        "1745678901",
        "Ingenieria en Computacion",
        172,
        "carlos.andrade@epn.edu.ec",
        "Facultad de Ingenieria de Sistemas",
        "Activo",
        0,
    ),
    (
        "est-004",
        "diana.mora@epn.edu.ec",
        "epn2026",
        "Diana Estefanía",
        "Mora Cifuentes",
        "estudiante",
        "1799999999",
        "Ingeniería Electrónica",
        105,
        "carlos.andrade@epn.edu.ec",
        "Facultad de Ingeniería Eléctrica",
        "Activo",
        0,
    ),
]

SQL_INSERT = """
INSERT OR IGNORE INTO Usuario (
    idUsuario, Email, PasswordHash, Nombres, Apellidos, Rol,
    Cedula, Carrera, CreditosAprobados, TutorAcademico, Facultad,
    Estado, EsEliminado
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
"""


def main() -> int:
    if not DB_PATH.exists():
        print(f"ERROR: No existe el archivo de base de datos {DB_PATH}.")
        print("Ejecuta primero el script backend/scripts/setup_sqlite_schema.sql.")
        return 1

    print(f"Sembrando {len(USUARIOS)} usuarios en SQLite ({DB_PATH.name})...\n")

    conn = sqlite3.connect(str(DB_PATH))
    try:
        cursor = conn.cursor()
        cursor.executemany(SQL_INSERT, USUARIOS)
        conn.commit()

        print(f"  {'ROL':<12} | {'UID':<10} | EMAIL")
        print(f"  {'-'*12}-+-{'-'*10}-+-{'-'*35}")
        for u in USUARIOS:
            print(f"  [OK] {u[5]:<12} | {u[0]:<10} | {u[1]}")

        print(f"\n[OK] {len(USUARIOS)} usuarios creados/actualizados en SQLite.")
        print("Contraseña por defecto: epn2026")
        return 0
    finally:
        conn.close()


if __name__ == "__main__":
    raise SystemExit(main())
