"""
DGIPService — consultas a SQL Server (vistas vw* RediseñoBD).

Vistas:
  vwAlumno, vwTutor, vwCarrera, vwAsignatura, vwCarreraAsignatura,
  vwConvenio, vwProyectoInvestigacion, vwProyectoVinculacion

Retorna dicts normalizados al contrato API (snake_case) para no romper endpoints.

IMPORTANTE: las llamadas pymssql son síncronas. Usar `ping()` / métodos desde
`asyncio.to_thread` en rutas async para no congelar el event loop de uvicorn.
"""

from __future__ import annotations

import logging
import re
import socket
import sqlite3
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)


def _translate_sql_for_sqlite(sql: str) -> str:
    """Convierte sintaxis T-SQL básica (dbo., TOP N, %s) al dialecto SQLite."""
    cleaned = re.sub(r"\bdbo\.", "", sql, flags=re.IGNORECASE)
    cleaned = cleaned.replace("%s", "?")
    cleaned = re.sub(
        r"^\s*SELECT\s+TOP\s+(\d+)\s+(.*)$",
        r"SELECT \2 LIMIT \1",
        cleaned,
        flags=re.IGNORECASE | re.DOTALL,
    )
    return cleaned


class DGIPService:
    def __init__(
        self,
        host: str = "localhost",
        port: int = 1433,
        database: str = "DGIP",
        user: str = "SA",
        password: str = "",
        *,
        backend: str = "sqlite",
        sqlite_path: str | Path | None = None,
    ) -> None:
        self._host = host
        self._port = port
        self._database = database
        self._user = user
        self._password = password
        self._backend = (backend or "sqlite").strip().lower()
        self._sqlite_path = Path(sqlite_path) if sqlite_path else None
        self._reachable: bool | None = None

    def ping(self, timeout_s: float = 2.0) -> bool:
        """TCP rápido + intento de login (o verificación SQLite). No usar en event loop sin to_thread."""
        if self._backend == "sqlite":
            if self._sqlite_path is None or not self._sqlite_path.exists():
                self._reachable = False
                return False
            try:
                conn = sqlite3.connect(str(self._sqlite_path), timeout=timeout_s)
                try:
                    row = conn.execute(
                        "SELECT 1 FROM sqlite_master WHERE name='vwAlumno' AND type IN ('view','table')"
                    ).fetchone()
                    ok = row is not None
                    self._reachable = ok
                    return ok
                finally:
                    conn.close()
            except Exception as exc:  # noqa: BLE001
                logger.warning("[DGIP] SQLite no alcanzable (%s): %s", self._sqlite_path, exc)
                self._reachable = False
                return False

        try:
            with socket.create_connection((self._host, int(self._port)), timeout=timeout_s):
                pass
        except OSError as exc:
            logger.warning(
                "[DGIP] SQL Server no alcanzable (%s:%s): %s",
                self._host,
                self._port,
                exc,
            )
            self._reachable = False
            return False
        conn = self._get_connection()
        if conn is None:
            self._reachable = False
            return False
        try:
            conn.close()
        except Exception:
            pass
        self._reachable = True
        return True

    def _get_connection(self):  # type: ignore[return]
        try:
            import pymssql  # type: ignore[import-untyped]

            return pymssql.connect(
                server=self._host,
                port=str(self._port),
                database=self._database,
                user=self._user,
                password=self._password,
                timeout=3,
                login_timeout=3,
                charset="UTF-8",
            )
        except Exception as exc:
            logger.warning(
                "[DGIP] No se pudo conectar a SQL Server (%s:%s/%s): %s",
                self._host,
                self._port,
                self._database,
                exc,
            )
            self._reachable = False
            return None

    def _execute(self, sql: str, params: tuple = ()) -> list[dict[str, Any]]:
        if self._backend == "sqlite":
            if self._sqlite_path is None or not self._sqlite_path.exists():
                self._reachable = False
                return []
            translated = _translate_sql_for_sqlite(sql)
            try:
                conn = sqlite3.connect(str(self._sqlite_path), timeout=5.0)
                conn.row_factory = sqlite3.Row
                try:
                    conn.execute("PRAGMA busy_timeout = 5000;")
                    rows = conn.execute(translated, params).fetchall()
                    self._reachable = True
                    return [dict(r) for r in rows]
                finally:
                    conn.close()
            except Exception as exc:  # noqa: BLE001
                logger.warning("[DGIP SQLite] Error SQL: %s — %s", translated[:120], exc)
                return []

        conn = self._get_connection()
        if conn is None:
            return []
        try:
            cursor = conn.cursor(as_dict=True)
            cursor.execute(sql, params)
            rows = list(cursor.fetchall() or [])
            self._reachable = True
            return rows
        except Exception as exc:
            logger.warning("[DGIP] Error SQL: %s — %s", sql[:100], exc)
            return []
        finally:
            try:
                conn.close()
            except Exception:
                pass

    @staticmethod
    def _row_get(row: dict[str, Any], *keys: str, default: Any = None) -> Any:
        """Lee clave PascalCase o variantes de casing de pymssql."""
        lower_map = {str(k).lower(): v for k, v in row.items()}
        for key in keys:
            if key in row and row[key] is not None:
                return row[key]
            if key.lower() in lower_map and lower_map[key.lower()] is not None:
                return lower_map[key.lower()]
        return default

    def get_alumno_by_cedula(self, cedula: str) -> dict[str, Any] | None:
        rows = self._execute(
            "SELECT TOP 1 * FROM dbo.vwAlumno WHERE Cedula = %s AND Estado = %s",
            (cedula, "Activo"),
        )
        if not rows:
            logger.info("[DGIP] Alumno no encontrado: %s", cedula)
            return None
        row = rows[0]
        return {
            "cedula": str(self._row_get(row, "Cedula", default=cedula)).strip(),
            "nombres": str(self._row_get(row, "Nombres", default="")).strip(),
            "apellidos": str(self._row_get(row, "Apellidos", default="")).strip(),
            "carrera": str(self._row_get(row, "Carrera", default="")).strip(),
            "creditos_aprobados": int(
                self._row_get(row, "CreditosAprobados", default=0) or 0
            ),
            "tutor_academico": str(
                self._row_get(row, "TutorEmail", default="")
            )
            .strip()
            .upper(),
            "estado": str(self._row_get(row, "Estado", default="Activo")),
            "observacion": str(self._row_get(row, "Observacion", default="") or ""),
        }

    def get_tutor_by_email(self, email: str) -> dict[str, Any] | None:
        rows = self._execute(
            "SELECT TOP 1 * FROM dbo.vwTutor WHERE Email = %s AND Estado = %s",
            (email, "Activo"),
        )
        if not rows:
            return None
        row = rows[0]
        return {
            "email": str(self._row_get(row, "Email", default=email)).strip(),
            "nombres": str(self._row_get(row, "Nombres", default="")).strip(),
            "apellidos": str(self._row_get(row, "Apellidos", default="")).strip(),
            "cedula": str(self._row_get(row, "Cedula", default="") or "").strip(),
            "estado": str(self._row_get(row, "Estado", default="Activo")),
            "observacion": str(self._row_get(row, "Observacion", default="") or ""),
        }

    def get_carreras(self) -> list[dict[str, Any]]:
        rows = self._execute(
            "SELECT * FROM dbo.vwCarrera WHERE Estado = %s", ("Activo",)
        )
        return [
            {
                "id_carrera": self._row_get(r, "idCarrera"),
                "nombre_carrera": self._row_get(r, "NombreCarrera"),
                "facultad": self._row_get(r, "Facultad"),
                "estado": self._row_get(r, "Estado"),
                "observacion": self._row_get(r, "Observacion", default="") or "",
            }
            for r in rows
        ]

    def get_convenios(self) -> list[dict[str, Any]]:
        rows = self._execute(
            "SELECT * FROM dbo.vwConvenio WHERE Estado = %s", ("Activo",)
        )
        return [
            {
                # Contrato API legacy
                "numero_convenio": self._row_get(r, "NumeroConvenio"),
                "empresa": self._row_get(r, "Empresa"),
                "fecha_inicio": self._row_get(r, "FechaInicio"),
                "fecha_fin": self._row_get(r, "FechaFin"),
                "estado": self._row_get(r, "Estado"),
                "observacion": self._row_get(r, "Observacion", default="") or "",
            }
            for r in rows
        ]

    def get_proyectos_investigacion(self) -> list[dict[str, Any]]:
        rows = self._execute(
            "SELECT * FROM dbo.vwProyectoInvestigacion WHERE Estado = %s",
            ("Activo",),
        )
        return [
            {
                "codigo_proyecto": self._row_get(r, "CodigoProyecto"),
                "titulo_proyecto": self._row_get(r, "NombreProyecto"),
                "fecha_inicio": self._row_get(r, "FechaInicio"),
                "fecha_fin": self._row_get(r, "FechaFin"),
                "estado": self._row_get(r, "Estado"),
                "observacion": self._row_get(r, "Observacion", default="") or "",
            }
            for r in rows
        ]

    def get_proyectos_vinculacion(self) -> list[dict[str, Any]]:
        rows = self._execute(
            "SELECT * FROM dbo.vwProyectoVinculacion WHERE Estado = %s",
            ("Activo",),
        )
        return [
            {
                "codigo_proyecto": self._row_get(r, "CodigoProyecto"),
                "titulo_proyecto": self._row_get(r, "NombreProyecto"),
                "fecha_inicio": self._row_get(r, "FechaInicio"),
                "fecha_fin": self._row_get(r, "FechaFin"),
                "estado": self._row_get(r, "Estado"),
                "observacion": self._row_get(r, "Observacion", default="") or "",
            }
            for r in rows
        ]

    def get_asignaturas(self, carrera: str = "") -> list[dict[str, Any]]:
        """
        Asignaturas vía vwCarreraAsignatura + vwAsignatura (+ filtro por nombre carrera).
        """
        if carrera:
            rows = self._execute(
                """
                SELECT a.NombreAsignatura AS NombreAsignatura,
                       a.CodigoAsignatura AS CodigoAsignatura,
                       c.NombreCarrera AS NombreCarrera
                FROM dbo.vwCarreraAsignatura ca
                INNER JOIN dbo.vwAsignatura a ON a.idAsignatura = ca.idAsignatura
                INNER JOIN dbo.vwCarrera c ON c.idCarrera = ca.idCarrera
                WHERE ca.Estado = %s AND a.Estado = %s
                  AND (c.NombreCarrera LIKE %s)
                """,
                ("Activo", "Activo", f"%{carrera}%"),
            )
        else:
            rows = self._execute(
                """
                SELECT a.NombreAsignatura AS NombreAsignatura,
                       a.CodigoAsignatura AS CodigoAsignatura
                FROM dbo.vwAsignatura a
                WHERE a.Estado = %s
                """,
                ("Activo",),
            )
        return [
            {
                "asignatura": str(
                    self._row_get(r, "NombreAsignatura", default="")
                ).strip(),
                "codigo_asignatura": self._row_get(r, "CodigoAsignatura"),
            }
            for r in rows
            if self._row_get(r, "NombreAsignatura")
        ]


_dgip_service: DGIPService | None = None


def get_dgip_service() -> DGIPService | None:
    global _dgip_service
    from app.core.config import get_settings

    settings = get_settings()
    if not settings.dgip_enabled:
        return None
    if _dgip_service is None:
        _dgip_service = DGIPService(
            host=settings.sqlserver_host,
            port=settings.sqlserver_port,
            database=settings.sqlserver_db,
            user=settings.sqlserver_user,
            password=settings.sqlserver_password,
            backend=settings.dgip_backend,
            sqlite_path=settings.sqlite_file_path,
        )
        if settings.dgip_backend.strip().lower() == "sqlite":
            logger.info(
                "[DGIP] Servicio SQLite compartido → %s (vistas vw*)",
                settings.sqlite_file_path,
            )
        else:
            logger.info(
                "[DGIP] Servicio → %s:%s/%s (vistas vw*)",
                settings.sqlserver_host,
                settings.sqlserver_port,
                settings.sqlserver_db,
            )
    return _dgip_service
