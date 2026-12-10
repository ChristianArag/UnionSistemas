"""Inicializador y monitor HTTP de la base de datos SQLite compartida (UnionSistemas)."""

from __future__ import annotations

import argparse
import hashlib
import html
import json
import os
import secrets
import shutil
import sqlite3
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

os.umask(0)

BASE_DIR = Path(__file__).resolve().parent
SCHEMA_FILE = BASE_DIR / "schema_unificado.sql"
SEED_BASE_DB = BASE_DIR / "seed" / "poliempleo_base.db"

DEFAULT_DB_FILE = os.environ.get("DB_FILE", "/database/union_sistemas.db")
DEFAULT_PORT = int(os.environ.get("PORT", "8080"))


def scrypt_hash(password: str) -> str:
    """Genera hash scrypt$<salt>$<hash> 100% compatible con Node.js crypto.scryptSync."""
    salt = secrets.token_hex(16)
    dk = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt.encode("utf-8"),
        n=16384,
        r=8,
        p=1,
        dklen=64,
    ).hex()
    return f"scrypt${salt}${dk}"


def _open_conn(db_path: Path) -> sqlite3.Connection:
    conn = sqlite3.connect(str(db_path), timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout = 5000;")
    conn.execute("PRAGMA journal_mode = WAL;")
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def _seed_dgip(conn: sqlite3.Connection) -> None:
    """Siembra catálogos y datos maestros DGIP de forma idempotente."""
    conn.execute(
        """
        INSERT OR IGNORE INTO TBL_TUTORES
            (Cedula, CorreoInstitucional, NombresTutor, ApellidosTutor, Departamento, Activo, Observacion)
        VALUES
            ('1712345678', 'carlos.andrade@epn.edu.ec', 'Carlos Eduardo', 'Andrade Morales',
             'Informática y Ciencias de la Computación', 1, '')
        """
    )

    alumnos = [
        ("1723456789", "Genesis Daena", "Vasconez Rios", "Ingeniería en Sistemas", 180.0, "carlos.andrade@epn.edu.ec", 1, ""),
        ("1734567890", "Miguel Angel", "Torres Salazar", "Ingeniería en Sistemas", 165.0, "carlos.andrade@epn.edu.ec", 1, ""),
        ("1745678901", "Valeria Alejandra", "Mora Cifuentes", "Ingeniería en Computación", 172.0, "carlos.andrade@epn.edu.ec", 1, ""),
        ("1799999999", "Diana Estefanía", "Mora Cifuentes", "Ingeniería Electrónica", 105.0, "carlos.andrade@epn.edu.ec", 1, ""),
        ("1750020345", "Camila", "Andrade Rivas", "Ingeniería en Sistemas", 180.0, "carlos.andrade@epn.edu.ec", 1, "Estudiante demo PoliEmpleo"),
    ]
    conn.executemany(
        """
        INSERT OR IGNORE INTO TBL_ALUMNOS
            (Identificacion, NombresAlumno, ApellidosAlumno, ProgramaEstudio,
             TotalCreditosAprobados, CorreoTutorAsignado, Activo, Observacion)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        alumnos,
    )

    carreras = [
        ("ISIS", "Ingeniería en Sistemas", "Facultad de Ingeniería de Sistemas", 1, ""),
        ("ICOM", "Ingeniería en Computación", "Facultad de Ingeniería de Sistemas", 1, ""),
        ("TSDW", "Tecnología Superior en Desarrollo de Software", "ESFOT", 1, ""),
    ]
    conn.executemany(
        """
        INSERT OR IGNORE INTO TBL_CATALOGO_CARRERAS
            (CodigoCarrera, NombreCarrera, Facultad, Activo, Observacion)
        VALUES (?, ?, ?, ?, ?)
        """,
        carreras,
    )

    asignaturas = [
        ("ISIS-001", "Álgebra Lineal", 1, ""),
        ("ISIS-002", "Cálculo en una Variable", 1, ""),
        ("ISIS-003", "Programación I", 1, ""),
        ("ISIS-004", "Programación II", 1, ""),
        ("ISIS-005", "Estructura de Datos y Algoritmos I", 1, ""),
        ("ISIS-006", "Fundamentos de Bases de Datos", 1, ""),
        ("ISIS-007", "Ingeniería de Software y Requerimientos", 1, ""),
        ("ISIS-008", "Aplicaciones Web", 1, ""),
        ("ISIS-009", "Prácticas de Servicio Comunitario", 1, ""),
        ("ISIS-010", "Prácticas Laborales", 1, ""),
    ]
    conn.executemany(
        """
        INSERT OR IGNORE INTO TBL_ASIGNATURAS
            (CodigoAsignatura, NombreAsignatura, Activo, Observacion)
        VALUES (?, ?, ?, ?)
        """,
        asignaturas,
    )

    conn.execute(
        """
        INSERT OR IGNORE INTO TBL_CARRERA_ASIGNATURA (IdCarrera, IdAsignatura, Activo, Observacion)
        SELECT c.Id, a.Id, 1, ''
        FROM TBL_CATALOGO_CARRERAS c
        CROSS JOIN TBL_ASIGNATURAS a
        WHERE c.CodigoCarrera = 'ISIS'
        """
    )

    convenios = [
        ("CONV-2026-001", "Tech Solutions S.A. - Convenio Marco de Cooperación", "2025-01-01", "2030-12-31", 1, ""),
        ("CONV-2026-002", "Banco Pichincha C.A. - Convenio de Prácticas Preprofesionales", "2024-06-01", "2029-06-01", 1, ""),
        ("CONV-2026-003", "Corporación Favorita C.A. - Convenio Interinstitucional", "2025-03-01", "2030-03-01", 1, ""),
        ("CONV-2026-004", "EPMAPS - Empresa Pública Metropolitana de Agua Potable", "2024-01-15", "2029-01-15", 1, ""),
        ("CONV-2026-005", "Kruger Corp - Convenio de Innovación y Desarrollo Tecnológico", "2025-02-01", "2030-02-01", 1, ""),
    ]
    conn.executemany(
        """
        INSERT OR IGNORE INTO TBL_CONVENIOS_ACTIVOS
            (NumeroConvenio, EntidadReceptora, FechaInicio, FechaFin, Activo, Observacion)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        convenios,
    )

    proyectos_inv = [
        ("PI-2025-001", "Investigación en Inteligencia Artificial y Machine Learning Aplicado a la Salud", "Dra. Myriam Peñafiel", "2025-01-01", "2026-12-31", 1, ""),
        ("PI-2025-002", "Modelos de Ciberseguridad y Criptografía para Infraestructuras Críticas", "Dr. Marco Santórum", "2025-03-01", "2027-02-28", 1, ""),
        ("PI-2025-003", "Optimización Energética mediante Internet de las Cosas (IoT)", "Ing. Carlos Andrade", "2024-09-01", "2026-08-31", 1, ""),
    ]
    conn.executemany(
        """
        INSERT OR IGNORE INTO TBL_PROYECTOS_INVESTIGACION_ACTIVOS
            (CodigoProyecto, TituloProyecto, Director, FechaInicio, FechaFin, Activo, Observacion)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        proyectos_inv,
    )

    proyectos_vinc = [
        ("PV-2025-001", "Transformación Digital y Alfabetización Tecnológica para Comunidades Rurales", "Dra. Rosa Navarrete", "2025-01-15", "2026-12-15", 1, ""),
        ("PV-2025-002", "Desarrollo de Sistemas Web para PyMEs de la Provincia de Pichincha", "Ing. Gabriel Baquero", "2025-02-01", "2026-11-30", 1, ""),
        ("PV-2025-003", "Plataforma de Gestión de Riesgos Ambientales en Sectores Vulnerables", "Dra. Myriam Peñafiel", "2024-10-01", "2026-09-30", 1, ""),
    ]
    conn.executemany(
        """
        INSERT OR IGNORE INTO TBL_PROYECTOS_VINCULACION_ACTIVOS
            (CodigoProyecto, TituloProyecto, Coordinador, FechaInicio, FechaFin, Activo, Observacion)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        proyectos_vinc,
    )


def _seed_practicas_users(conn: sqlite3.Connection) -> None:
    """Siembra usuarios base de Prácticas (y los triggers los sincronizan a PoliEmpleo)."""
    seeds = [
        ("tut-001", "carlos.andrade@epn.edu.ec", "epn2026", "Carlos Eduardo", "Andrade Morales", "tutor", "1712345678", None, None, None, "Facultad de Ingeniería de Sistemas"),
        ("sec-001", "secretaria@epn.edu.ec", "epn2026", "Maria Elena", "Salazar Ortiz", "secretaria", "1709876543", None, None, None, "Facultad de Ingeniería de Sistemas"),
        ("est-001", "genesis.vasconez@epn.edu.ec", "epn2026", "Genesis Daena", "Vasconez Rios", "estudiante", "1723456789", "(RRA20) Software", 180, "carlos.andrade@epn.edu.ec", "Facultad de Ingeniería de Sistemas"),
        ("est-002", "miguel.torres@epn.edu.ec", "epn2026", "Miguel Angel", "Torres Salazar", "estudiante", "1734567890", "(RRA20) Software", 165, "carlos.andrade@epn.edu.ec", "Facultad de Ingeniería de Sistemas"),
        ("est-003", "valeria.mora@epn.edu.ec", "epn2026", "Valeria Alejandra", "Mora Cifuentes", "estudiante", "1745678901", "(RRA20) Computacion", 172, "carlos.andrade@epn.edu.ec", "Facultad de Ingeniería de Sistemas"),
        ("est-004", "diana.mora@epn.edu.ec", "epn2026", "Diana Estefania", "Mora Cifuentes", "estudiante", "1799999999", "(RRA20) Electricidad", 105, "carlos.andrade@epn.edu.ec", "Facultad de Ingeniería de Sistemas"),
    ]
    for uid, email, pw, nom, ape, rol, ced, car, cred, tut, fac in seeds:
        exists = conn.execute(
            "SELECT 1 FROM Usuario WHERE lower(Email) = lower(?)",
            (email,),
        ).fetchone()
        if exists:
            continue
        conn.execute(
            """
            INSERT INTO Usuario (
                idUsuario, Email, PasswordHash, Nombres, Apellidos, Rol,
                Cedula, Carrera, CreditosAprobados, TutorAcademico, Facultad,
                Estado, idUsuarioCrea, EsEliminado
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Activo', 'system-init', 0)
            """,
            (uid, email.lower(), scrypt_hash(pw), nom, ape, rol, ced, car, cred, tut, fac),
        )


def _backfill_poliempleo_users_to_usuario(conn: sqlite3.Connection) -> None:
    """Sincroniza usuarios preexistentes de poliempleo_base.db hacia la tabla Usuario."""
    # Corregir duplicado cosmético en el nombre del demo si viene de backup/poliEmpleo.db
    conn.execute(
        "UPDATE users SET name = 'Camila Andrade Rivas' WHERE lower(email) = 'estudiante@demo.com' AND name = 'Camila Andrade Rivas Rivas'"
    )

    rows = conn.execute(
        """
        SELECT u.id, u.email, u.password_hash, u.role, u.name, u.active,
               sp.career, sp.student_code
        FROM users u
        LEFT JOIN student_profiles sp ON sp.user_id = u.id
        WHERE u.role IN ('student', 'admin')
        """
    ).fetchall()

    for r in rows:
        email = str(r["email"]).strip().lower()
        exists = conn.execute(
            "SELECT 1 FROM Usuario WHERE lower(Email) = ?",
            (email,),
        ).fetchone()
        if exists:
            continue

        full_name = str(r["name"] or "").strip()
        parts = full_name.split(None, 1)
        nombres = parts[0] if parts else email.split("@")[0]
        apellidos = parts[1] if len(parts) > 1 else ""
        rol = "secretaria" if r["role"] == "admin" else "estudiante"
        estado = "Activo" if int(r["active"]) == 1 else "Inactivo"

        cedula = (r["student_code"] or "").strip() or None
        carrera = (r["career"] or "").strip() or None
        creditos = None
        tutor = "carlos.andrade@epn.edu.ec" if rol == "estudiante" else None

        if email == "estudiante@demo.com":
            cedula = "1750020345"
            carrera = "Ingeniería en Sistemas"
            creditos = 180
            conn.execute(
                "UPDATE student_profiles SET student_code = ? WHERE user_id = ? AND (student_code IS NULL OR trim(student_code) = '')",
                (cedula, r["id"]),
            )

        conn.execute(
            """
            INSERT INTO Usuario (
                idUsuario, Email, PasswordHash, Nombres, Apellidos, Rol,
                Cedula, Carrera, CreditosAprobados, TutorAcademico, Facultad,
                Estado, idUsuarioCrea, EsEliminado
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'backfill-init', ?)
            """,
            (
                f"pe-{r['id']}",
                email,
                r["password_hash"],
                nombres,
                apellidos,
                rol,
                cedula,
                carrera,
                creditos,
                tutor,
                "Facultad de Ingeniería de Sistemas",
                estado,
                0 if estado == "Activo" else 1,
            ),
        )


def _relax_permissions(db_path: Path) -> None:
    try:
        os.chmod(db_path.parent, 0o777)
    except OSError:
        pass
    for suffix in ("", "-wal", "-shm", "-journal"):
        p = Path(f"{db_path}{suffix}")
        if p.exists():
            try:
                os.chmod(p, 0o666)
            except OSError:
                pass


def init_database(db_path: Path) -> dict[str, object]:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    seed_demo = os.environ.get("SEED_DEMO", "true").strip().lower() != "false"

    if (not db_path.exists() or db_path.stat().st_size == 0) and seed_demo and SEED_BASE_DB.exists():
        shutil.copy2(SEED_BASE_DB, db_path)

    schema_sql = SCHEMA_FILE.read_text(encoding="utf-8")
    conn = _open_conn(db_path)
    try:
        conn.executescript(schema_sql)
        conn.execute("PRAGMA foreign_keys = ON;")
        if seed_demo:
            _seed_dgip(conn)
            _seed_practicas_users(conn)
            _backfill_poliempleo_users_to_usuario(conn)
        conn.commit()

        journal = conn.execute("PRAGMA journal_mode;").fetchone()[0]
        tables = conn.execute(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
        ).fetchone()[0]
        views = conn.execute(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='view'"
        ).fetchone()[0]
    finally:
        conn.close()

    _relax_permissions(db_path)
    return {
        "db_file": str(db_path),
        "journal_mode": str(journal),
        "tables": int(tables),
        "views": int(views),
    }


def collect_stats(db_path: Path) -> dict[str, object]:
    conn = _open_conn(db_path)
    try:
        def cnt(table_or_view: str) -> int:
            return int(conn.execute(f'SELECT COUNT(*) FROM "{table_or_view}"').fetchone()[0])

        journal = str(conn.execute("PRAGMA journal_mode;").fetchone()[0])
        tables = int(
            conn.execute(
                "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
            ).fetchone()[0]
        )
        views = int(conn.execute("SELECT COUNT(*) FROM sqlite_master WHERE type='view'").fetchone()[0])

        return {
            "status": "ok",
            "db_file": str(db_path),
            "journal_mode": journal,
            "tables": tables,
            "views": views,
            "poliempleo": {
                "users": cnt("users"),
                "student_profiles": cnt("student_profiles"),
                "company_profiles": cnt("company_profiles"),
                "jobs": cnt("jobs"),
                "applications": cnt("applications"),
                "retos": cnt("retos"),
                "senales": cnt("senales"),
            },
            "practicas": {
                "Usuario": cnt("Usuario"),
                "Formulario": cnt("Formulario"),
                "FormularioDetalle": cnt("FormularioDetalle"),
                "FileStorage": cnt("FileStorage"),
                "ActaDocumento": cnt("ActaDocumento"),
            },
            "dgip": {
                "vwAlumno": cnt("vwAlumno"),
                "vwTutor": cnt("vwTutor"),
                "vwConvenio": cnt("vwConvenio"),
                "vwProyectoInvestigacion": cnt("vwProyectoInvestigacion"),
                "vwProyectoVinculacion": cnt("vwProyectoVinculacion"),
            },
        }
    finally:
        conn.close()


def render_html(stats: dict[str, object]) -> str:
    pe = stats["poliempleo"]
    pr = stats["practicas"]
    dg = stats["dgip"]
    rows_html = ""
    for group, mapping in (("PoliEmpleo", pe), ("Prácticas F_AA_119", pr), ("DGIP (Vistas vw*)", dg)):
        assert isinstance(mapping, dict)
        for name, val in mapping.items():
            rows_html += (
                f"<tr><td>{html.escape(group)}</td>"
                f"<td><code>{html.escape(name)}</code></td>"
                f"<td><strong>{val}</strong></td></tr>"
            )
    return f"""<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>UnionSistemas · Base de Datos Compartida</title>
  <style>
    body {{ font-family: system-ui, -apple-system, sans-serif; margin: 2rem auto; max-width: 820px; padding: 0 1rem; color: #0f172a; background: #f8fafc; }}
    .card {{ background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 1.5rem; box-shadow: 0 1px 3px rgba(0,0,0,.05); margin-bottom: 1.25rem; }}
    h1 {{ margin: 0 0 .25rem; font-size: 1.4rem; }}
    .meta {{ color: #475569; font-size: .9rem; margin-bottom: 1rem; }}
    .links {{ display: flex; gap: .75rem; flex-wrap: wrap; }}
    a.btn {{ display: inline-block; padding: .5rem .9rem; border-radius: 8px; background: #145962; color: #fff; text-decoration: none; font-weight: 600; font-size: .9rem; }}
    a.btn.sec {{ background: #1e3a8a; }}
    table {{ width: 100%; border-collapse: collapse; font-size: .92rem; }}
    th, td {{ text-align: left; padding: .5rem .6rem; border-bottom: 1px solid #e2e8f0; }}
    th {{ background: #f1f5f9; }}
    code {{ background: #f1f5f9; padding: .1rem .35rem; border-radius: 4px; }}
  </style>
</head>
<body>
  <div class="card">
    <h1>UnionSistemas · SQLite Compartida ({html.escape(str(stats['journal_mode']).upper())})</h1>
    <div class="meta">Archivo: <code>{html.escape(str(stats['db_file']))}</code> · Tablas: <strong>{stats['tables']}</strong> · Vistas: <strong>{stats['views']}</strong></div>
    <div class="links">
      <a class="btn" href="http://localhost:3001" target="_blank" rel="noopener">Abrir PoliEmpleo (:3001)</a>
      <a class="btn sec" href="http://localhost:3002" target="_blank" rel="noopener">Abrir Prácticas F_AA_119 (:3002)</a>
      <a class="btn" style="background:#334155" href="/api/stats">JSON /api/stats</a>
      <a class="btn" style="background:#0f766e" href="/health">JSON /health</a>
    </div>
  </div>
  <div class="card">
    <table>
      <thead><tr><th>Subsistema</th><th>Tabla / Vista</th><th>Registros</th></tr></thead>
      <tbody>{rows_html}</tbody>
    </table>
  </div>
</body>
</html>"""


def make_handler(db_path: Path):
    class Handler(BaseHTTPRequestHandler):
        def _send(self, code: int, body: bytes, content_type: str) -> None:
            self.send_response(code)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self) -> None:  # noqa: N802
            route = self.path.split("?", 1)[0]
            try:
                if route == "/health":
                    conn = _open_conn(db_path)
                    try:
                        conn.execute("SELECT 1").fetchone()
                        journal = conn.execute("PRAGMA journal_mode;").fetchone()[0]
                        tables = conn.execute(
                            "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
                        ).fetchone()[0]
                        views = conn.execute(
                            "SELECT COUNT(*) FROM sqlite_master WHERE type='view'"
                        ).fetchone()[0]
                    finally:
                        conn.close()
                    payload = {
                        "status": "ok",
                        "db_file": str(db_path),
                        "journal_mode": str(journal),
                        "tables": int(tables),
                        "views": int(views),
                    }
                    self._send(200, json.dumps(payload).encode("utf-8"), "application/json; charset=utf-8")
                    return

                if route == "/api/stats":
                    stats = collect_stats(db_path)
                    self._send(200, json.dumps(stats, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8")
                    return

                if route == "/":
                    stats = collect_stats(db_path)
                    self._send(200, render_html(stats).encode("utf-8"), "text/html; charset=utf-8")
                    return

                self._send(404, b'{"error":"not found"}', "application/json; charset=utf-8")
            except Exception as exc:  # noqa: BLE001
                err = json.dumps({"status": "error", "detail": str(exc)}).encode("utf-8")
                self._send(500, err, "application/json; charset=utf-8")

        def log_message(self, format: str, *args: object) -> None:
            return

    return Handler


def main() -> None:
    parser = argparse.ArgumentParser(description="Inicializa y sirve la BD SQLite compartida de UnionSistemas.")
    parser.add_argument("--db-file", default=DEFAULT_DB_FILE)
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    parser.add_argument("--init-only", action="store_true")
    args = parser.parse_args()

    db_path = Path(args.db_file).resolve()
    summary = init_database(db_path)
    print(json.dumps({"event": "db_initialized", **summary}, ensure_ascii=False), flush=True)

    if args.init_only:
        return

    server = ThreadingHTTPServer(("0.0.0.0", args.port), make_handler(db_path))
    print(f"union-db escuchando en http://0.0.0.0:{args.port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
