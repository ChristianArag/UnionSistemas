"""SQLAlchemy async engine + ORM PascalCase (RediseñoBD.md)."""

from __future__ import annotations

import logging
from pathlib import Path

from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    event,
    func,
)
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, create_async_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

logger = logging.getLogger(__name__)


class Base(DeclarativeBase):
    pass


class UsuarioORM(Base):
    """Tabla `Usuario` — credenciales y roles locales."""

    __tablename__ = "Usuario"

    idUsuario = Column(String(50), primary_key=True)
    Email = Column(String(100), nullable=False, unique=True, index=True)
    PasswordHash = Column(String(255), nullable=False)
    Nombres = Column(String(100), nullable=False)
    Apellidos = Column(String(100), nullable=False)
    Rol = Column(String(20), nullable=False, default="estudiante")
    Cedula = Column(String(15), nullable=True)
    Carrera = Column(String(100), nullable=True)
    CreditosAprobados = Column(Integer, nullable=True)
    TutorAcademico = Column(String(100), nullable=True)
    Facultad = Column(String(100), nullable=True)
    Estado = Column(String(20), nullable=False, default="Activo")  # Activo|Inactivo

    FechaCreacion = Column(DateTime(timezone=True), server_default=func.now())
    FechaModificacion = Column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    idUsuarioCrea = Column(String(50), nullable=True)
    idUsuarioModifica = Column(String(50), nullable=True)
    EsEliminado = Column(Integer, nullable=False, default=0)
    IpModificacion = Column(String(45), nullable=True)


class FormularioORM(Base):
    """Tabla `Formulario` — flujo y payload JSON del F_AA_119."""

    __tablename__ = "Formulario"

    idFormulario = Column(String(50), primary_key=True, index=True)
    VersionPlantilla = Column(String(20), nullable=False)
    # Flujo operativo (borrador, enviado_tutor, …) — distinto de Estado Activo/Inactivo
    Estado = Column(String(50), nullable=False, default="borrador", index=True)
    idEstudiante = Column(
        String(50), ForeignKey("Usuario.idUsuario"), nullable=False, index=True
    )
    TutorAcademicoEpn = Column(String(100), nullable=True, index=True)
    Datos = Column(Text, nullable=True)
    HistorialComentarios = Column(Text, nullable=True)
    DatosEstudiante = Column(Text, nullable=True)
    ComentariosEncargado = Column(Text, nullable=True)

    FechaCreacion = Column(DateTime(timezone=True), server_default=func.now())
    FechaModificacion = Column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    idUsuarioCrea = Column(String(50), nullable=True)
    idUsuarioModifica = Column(String(50), nullable=True)
    EsEliminado = Column(Integer, nullable=False, default=0)
    IpModificacion = Column(String(45), nullable=True)

    Migrado = Column(Integer, nullable=False, default=0)
    MigradoDetalle = Column(String(100), nullable=False, default="")


class FormularioDetalleORM(Base):
    """Tabla `FormularioDetalle` — resumen ejecutivo / horas."""

    __tablename__ = "FormularioDetalle"

    idFormularioDetalle = Column(Integer, primary_key=True, autoincrement=True)
    idFormulario = Column(
        String(50), ForeignKey("Formulario.idFormulario"), nullable=False, index=True
    )
    idUsuario = Column(String(50), ForeignKey("Usuario.idUsuario"), nullable=False)
    Tipo = Column(String(50), nullable=False)
    PalabrasClaves = Column(Text, nullable=True)
    Empresa = Column(String(150), nullable=True)
    TotalHoras = Column(Integer, nullable=False, default=0)
    Estado = Column(String(20), nullable=False, default="Activo")

    FechaCreacion = Column(DateTime(timezone=True), server_default=func.now())
    FechaModificacion = Column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    idUsuarioCrea = Column(String(50), nullable=True)
    idUsuarioModifica = Column(String(50), nullable=True)
    EsEliminado = Column(Integer, nullable=False, default=0)
    IpModificacion = Column(String(45), nullable=True)

    Migrado = Column(Integer, nullable=False, default=0)
    MigradoDetalle = Column(String(100), nullable=False, default="")


class FileStorageORM(Base):
    """Tabla `FileStorage` — rutas de archivos en repositorio/disco."""

    __tablename__ = "FileStorage"

    idFileStorage = Column(Integer, primary_key=True, autoincrement=True)
    idFormulario = Column(
        String(50), ForeignKey("Formulario.idFormulario"), nullable=False, index=True
    )
    CodEstudiante = Column(String(15), nullable=False)
    Tipo = Column(String(20), nullable=False)  # PDF, XLSX, HISTORICO_PDF
    NombreFormulario = Column(String(255), nullable=False)
    Path = Column(String(500), nullable=False)
    Estado = Column(String(20), nullable=False, default="Activo")

    FechaCreacion = Column(DateTime(timezone=True), server_default=func.now())
    FechaModificacion = Column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    idUsuarioCrea = Column(String(50), nullable=True)
    idUsuarioModifica = Column(String(50), nullable=True)
    EsEliminado = Column(Integer, nullable=False, default=0)
    IpModificacion = Column(String(45), nullable=True)


class ActaDocumentoORM(Base):
    """Tabla `ActaDocumento` — historial de informes/actas en .docx generados."""

    __tablename__ = "ActaDocumento"

    idActa = Column(String(50), primary_key=True, index=True)
    Periodo = Column(String(20), nullable=False, index=True)
    NombreArchivo = Column(String(255), nullable=False)
    PathArchivo = Column(String(500), nullable=False)
    Coordinadora = Column(String(100), nullable=True)
    Secretaria = Column(String(100), nullable=True)
    GraficasSeleccionadas = Column(Text, nullable=True)
    TotalGraficas = Column(Integer, nullable=False, default=0)
    CreadoPor = Column(String(100), nullable=True)

    FechaCreacion = Column(DateTime(timezone=True), server_default=func.now())
    FechaModificacion = Column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    EsEliminado = Column(Integer, nullable=False, default=0)


class SsoTokenORM(Base):
    """Tabla compartida `sso_tokens` — tokens efímeros de un solo uso entre sistemas."""

    __tablename__ = "sso_tokens"

    token = Column(String(128), primary_key=True)
    email = Column(String(200), nullable=False)
    target = Column(String(32), nullable=False, default="any")
    expires_at = Column(String(32), nullable=False, index=True)
    used = Column(Integer, nullable=False, default=0)
    created_at = Column(String(32), nullable=False, server_default=func.current_timestamp())


# ── Engine singleton ──────────────────────────────────────────────────────────

_engine: AsyncEngine | None = None
_session_factory: sessionmaker | None = None  # type: ignore[type-arg]


def get_engine(sqlite_url: str) -> AsyncEngine:
    global _engine
    if _engine is None:
        if sqlite_url.startswith("sqlite"):
            db_path_str = sqlite_url.replace("sqlite+aiosqlite:///", "")
            if db_path_str and ":memory:" not in db_path_str:
                Path(db_path_str).parent.mkdir(parents=True, exist_ok=True)

        _engine = create_async_engine(
            sqlite_url,
            echo=False,
            connect_args={"check_same_thread": False, "timeout": 10},
        )

        @event.listens_for(_engine.sync_engine, "connect")
        def _set_sqlite_pragmas(dbapi_connection, _connection_record) -> None:
            cursor = dbapi_connection.cursor()
            try:
                cursor.execute("PRAGMA busy_timeout = 5000;")
                cursor.execute("PRAGMA journal_mode = WAL;")
                cursor.execute("PRAGMA foreign_keys = ON;")
            finally:
                cursor.close()

        logger.info("SQLite engine creado: %s", sqlite_url)
    return _engine


def get_session_factory(sqlite_url: str) -> sessionmaker:  # type: ignore[type-arg]
    global _session_factory
    if _session_factory is None:
        engine = get_engine(sqlite_url)
        _session_factory = sessionmaker(
            bind=engine,
            class_=AsyncSession,
            expire_on_commit=False,
        )
    return _session_factory


async def init_db(sqlite_url: str) -> None:
    """
    Crea tablas PascalCase del RediseñoBD.
    Si existe el esquema legacy (usuarios/formularios), lo migra una vez.
    """
    engine = get_engine(sqlite_url)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.run_sync(_migrate_legacy_schema_if_needed)
        await conn.run_sync(_add_migration_columns_if_needed)
    logger.info("Base de datos SQLite inicializada (esquema RediseñoBD).")


def _add_migration_columns_if_needed(sync_conn) -> None:
    """Agrega columnas nuevas a BDs existentes sin romper los datos previos."""
    from sqlalchemy import inspect, text

    insp = inspect(sync_conn)
    for table in ("Formulario", "FormularioDetalle"):
        if insp.has_table(table):
            existing_cols = {c["name"] for c in insp.get_columns(table)}
            if "Migrado" not in existing_cols:
                sync_conn.execute(
                    text(f'ALTER TABLE "{table}" ADD COLUMN "Migrado" INTEGER NOT NULL DEFAULT 0')
                )
            if "MigradoDetalle" not in existing_cols:
                sync_conn.execute(
                    text(f'ALTER TABLE "{table}" ADD COLUMN "MigradoDetalle" TEXT NOT NULL DEFAULT ""')
                )
    if insp.has_table("Formulario"):
        existing_cols = {c["name"] for c in insp.get_columns("Formulario")}
        if "ComentariosEncargado" not in existing_cols:
            sync_conn.execute(
                text('ALTER TABLE "Formulario" ADD COLUMN "ComentariosEncargado" TEXT')
            )


def _migrate_legacy_schema_if_needed(sync_conn) -> None:
    """Copia datos de tablas snake_case antiguas si aún existen."""
    from sqlalchemy import inspect, text

    insp = inspect(sync_conn)
    tables = set(insp.get_table_names())

    if "usuarios" in tables and "Usuario" in tables:
        count_new = sync_conn.execute(text('SELECT COUNT(*) FROM "Usuario"')).scalar() or 0
        if count_new == 0:
            rows = sync_conn.execute(text("SELECT * FROM usuarios")).mappings().all()
            for r in rows:
                sync_conn.execute(
                    text(
                        """
                        INSERT OR IGNORE INTO "Usuario" (
                            idUsuario, Email, PasswordHash, Nombres, Apellidos, Rol,
                            Cedula, Carrera, CreditosAprobados, TutorAcademico, Facultad,
                            Estado, EsEliminado
                        ) VALUES (
                            :uid, :email, :password, :nombres, :apellidos, :rol,
                            :cedula, :carrera, :creditos, :tutor, :facultad,
                            'Activo', 0
                        )
                        """
                    ),
                    {
                        "uid": r["uid"],
                        "email": r["email"],
                        "password": r["password"],
                        "nombres": r["nombres"],
                        "apellidos": r["apellidos"],
                        "rol": r["rol"],
                        "cedula": r.get("cedula"),
                        "carrera": r.get("carrera"),
                        "creditos": int(r["creditos_aprobados"])
                        if r.get("creditos_aprobados") is not None
                        else None,
                        "tutor": r.get("tutor_academico"),
                        "facultad": r.get("facultad"),
                    },
                )
            logger.info("Migración legacy → Usuario: %d filas", len(rows))

    if "formularios" in tables and "Formulario" in tables:
        count_new = sync_conn.execute(text('SELECT COUNT(*) FROM "Formulario"')).scalar() or 0
        if count_new == 0:
            rows = sync_conn.execute(text("SELECT * FROM formularios")).mappings().all()
            for r in rows:
                est_id = r.get("estudiante_id") or r.get("creado_por") or "unknown"
                sync_conn.execute(
                    text(
                        """
                        INSERT OR IGNORE INTO "Formulario" (
                            idFormulario, VersionPlantilla, Estado, idEstudiante,
                            TutorAcademicoEpn, Datos, HistorialComentarios, DatosEstudiante,
                            FechaCreacion, FechaModificacion, idUsuarioCrea, EsEliminado
                        ) VALUES (
                            :id, :ver, :estado, :est,
                            :tutor, :datos, :hist, :datos_est,
                            :creado, :act, :crea, 0
                        )
                        """
                    ),
                    {
                        "id": r["id"],
                        "ver": r["version_plantilla"],
                        "estado": r["estado"],
                        "est": est_id,
                        "tutor": r.get("tutor_academico_epn"),
                        "datos": r.get("datos") or "{}",
                        "hist": r.get("historial_comentarios"),
                        "datos_est": r.get("datos_estudiante"),
                        "creado": r.get("creado_en"),
                        "act": r.get("actualizado_en"),
                        "crea": r.get("creado_por"),
                    },
                )
            logger.info("Migración legacy → Formulario: %d filas", len(rows))
