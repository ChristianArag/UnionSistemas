"""
normalize_carreras.py - Normaliza los nombres de carrera en toda la BD

Mapea todos los valores de carrera antiguos/inconsistentes a los 4
nombres oficiales del plan RRA20 de la EPN FIIS:

  (RRA20) Ciencia de Datos e Inteligencia Artificial
  (RRA20) Computacion
  (RRA20) Software
  (RRA20) Electricidad

Actualiza:
  - Tabla Usuario.Carrera
  - JSON en Formulario.Datos (campo metadatos_formulario.carrera)
  - JSON en Formulario.DatosEstudiante (campo carrera)

Uso:
  python backend/scripts/normalize_carreras.py
"""

import json
import re
import sqlite3
from pathlib import Path

# backend/scripts/normalize_carreras.py -> raiz del monorepo
REPO_ROOT = Path(__file__).resolve().parents[2]
DB_PATH = REPO_ROOT / "storage" / "database" / "epn_informes.db"

# Mapa de normalizacion: (patron UPPERCASE) -> carrera oficial
# El patron se evalua en orden; se usa el primero que coincida.
CARRERA_MAP = [
    # Software (debe ir primero — SISTEM puede solapar con COMPUTACION en algunos nombres)
    (r"SISTEM|SOFTWARE|INFORM[AÁ]T", "(RRA20) Software"),

    # Computacion
    (r"COMPUTA", "(RRA20) Computacion"),

    # Electricidad
    (r"ELECTR[OÓ]N|ELECTR[IÍ]C|ELECTRICIDAD|ELECTRO", "(RRA20) Electricidad"),

    # Ciencia de Datos / IA (patron mas especifico, al final)
    (r"CIENCIA.*DATO|INTELIGENCIA.*ARTIF|DATA.*SCIEN|CDYA", "(RRA20) Ciencia de Datos e Inteligencia Artificial"),
]

# Valores que ya estan correctos (no tocar)
ALREADY_NORMALIZED = {
    "(RRA20) Ciencia de Datos e Inteligencia Artificial",
    "(RRA20) Computacion",
    "(RRA20) Software",
    "(RRA20) Electricidad",
}


def normalize(carrera_raw: str) -> str:
    """Devuelve la carrera normalizada o la original si no hay match."""
    if not carrera_raw:
        return carrera_raw
    if carrera_raw in ALREADY_NORMALIZED:
        return carrera_raw
    upper = carrera_raw.upper()
    for pattern, official in CARRERA_MAP:
        if re.search(pattern, upper):
            return official
    return carrera_raw  # Sin cambio si no hubo match


def normalize_json_field(json_text: str, field: str) -> tuple[str, bool]:
    """
    Modifica un campo dentro de un JSON serializado como texto.
    Devuelve (nuevo_json, fue_modificado).
    """
    if not json_text:
        return json_text, False
    try:
        data = json.loads(json_text)
    except (json.JSONDecodeError, ValueError):
        return json_text, False

    # Buscar el campo en paths posibles
    changed = False

    # metadatos_formulario.carrera
    meta = data.get("metadatos_formulario") or {}
    if isinstance(meta, dict) and field in meta:
        nuevo = normalize(str(meta[field] or ""))
        if nuevo != meta[field]:
            data["metadatos_formulario"][field] = nuevo
            changed = True

    # carrera directa en raiz (DatosEstudiante)
    if field in data:
        nuevo = normalize(str(data[field] or ""))
        if nuevo != data[field]:
            data[field] = nuevo
            changed = True

    # fase_1 datos_practicante.carrera (algunos formularios lo tienen aqui)
    try:
        prac = data["fase_1_registro_estudiante"]["datos_practicante"]
        if isinstance(prac, dict) and field in prac:
            nuevo = normalize(str(prac[field] or ""))
            if nuevo != prac[field]:
                data["fase_1_registro_estudiante"]["datos_practicante"][field] = nuevo
                changed = True
    except (KeyError, TypeError):
        pass

    if changed:
        return json.dumps(data, ensure_ascii=False), True
    return json_text, False


def main():
    print()
    print("=" * 60)
    print("  NORMALIZACION DE CARRERAS - EPN Informes")
    print("=" * 60)
    print(f"  BD: {DB_PATH}")
    print()

    if not DB_PATH.exists():
        print("  ERROR: No se encontro la base de datos.")
        return

    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    # 1. Tabla Usuario
    print("[1/3] Normalizando Usuario.Carrera ...")
    cur.execute("SELECT idUsuario, Carrera FROM Usuario WHERE Carrera IS NOT NULL")
    usuarios = cur.fetchall()
    u_updated = 0
    for row in usuarios:
        nuevo = normalize(row["Carrera"])
        if nuevo != row["Carrera"]:
            cur.execute("UPDATE Usuario SET Carrera = ? WHERE idUsuario = ?",
                        (nuevo, row["idUsuario"]))
            print(f"    {row['Carrera']!r:45s} -> {nuevo!r}")
            u_updated += 1
    print(f"    Actualizados: {u_updated} de {len(usuarios)} usuarios")

    # 2. JSON Formulario.Datos
    print()
    print("[2/3] Normalizando Formulario.Datos (metadatos_formulario.carrera) ...")
    cur.execute("SELECT idFormulario, Datos FROM Formulario WHERE Datos IS NOT NULL")
    formularios = cur.fetchall()
    f_updated = 0
    for row in formularios:
        nuevo_json, changed = normalize_json_field(row["Datos"], "carrera")
        if changed:
            cur.execute("UPDATE Formulario SET Datos = ? WHERE idFormulario = ?",
                        (nuevo_json, row["idFormulario"]))
            f_updated += 1
    print(f"    Actualizados: {f_updated} de {len(formularios)} formularios")

    # 3. JSON Formulario.DatosEstudiante
    print()
    print("[3/3] Normalizando Formulario.DatosEstudiante (carrera) ...")
    cur.execute("SELECT idFormulario, DatosEstudiante FROM Formulario WHERE DatosEstudiante IS NOT NULL")
    formularios_de = cur.fetchall()
    de_updated = 0
    for row in formularios_de:
        nuevo_json, changed = normalize_json_field(row["DatosEstudiante"], "carrera")
        if changed:
            cur.execute("UPDATE Formulario SET DatosEstudiante = ? WHERE idFormulario = ?",
                        (nuevo_json, row["idFormulario"]))
            de_updated += 1
    print(f"    Actualizados: {de_updated} de {len(formularios_de)} snapshots")

    conn.commit()
    conn.close()

    print()
    print("=" * 60)
    print("  [OK] Normalizacion completada.")
    print(f"       Usuarios actualizados   : {u_updated}")
    print(f"       Formularios (Datos)     : {f_updated}")
    print(f"       Formularios (DatosEst.) : {de_updated}")
    print("=" * 60)
    print()


if __name__ == "__main__":
    main()
