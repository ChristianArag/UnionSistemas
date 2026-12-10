"""Dependency injection wiring — soporta SQLite (nuevo) y Firestore (legacy)."""

from __future__ import annotations

import logging
from functools import lru_cache
from typing import Annotated, Any

from fastapi import Depends

from app.core.config import Settings, get_settings
from app.domain.repositories import FormularioRepository, PlantillaRepository
from app.infrastructure.repositories import (
    FirestoreFormularioRepository,
    FirestorePlantillaRepository,
    FirestoreUsuarioRepository,
    InMemoryFormularioRepository,
    LocalPlantillaRepository,
    LocalUsuarioRepository,
)
from app.infrastructure.sqlite_repositories import (
    SQLiteFileStorageRepository,
    SQLiteFormularioRepository,
    SQLiteUsuarioRepository,
)
from app.services.auth_service import AuthService
from app.services.excel_generator import ExcelGeneratorService
from app.services.formulario_service import FormularioService, PlantillaService
from app.services.excel_matrix_service import ExcelMatrixService
from app.services.pdf_generator import PdfGeneratorService
from app.domain.models import FileStorage
from app.domain.repositories import FileStorageRepository


logger = logging.getLogger(__name__)


class _NullFileStorageRepository(FileStorageRepository):
    """No-op fallback: usado cuando SQLite no está habilitado."""

    async def save(self, formulario_id, cod_estudiante, tipo, nombre, path, creado_por=None):  # type: ignore[override]
        logger.warning("_NullFileStorageRepository.save — FileStorage no configurado")
        return FileStorage(IdFormulario=formulario_id, CodEstudiante=cod_estudiante, Tipo=tipo, NombreFormulario=nombre, Path=path)

    async def list_by_formulario(self, formulario_id):  # type: ignore[override]
        return []

    async def get_latest(self, formulario_id, tipo):  # type: ignore[override]
        return None


def get_excel_matrix_service(
    settings: Annotated[Settings, Depends(get_settings)],
) -> ExcelMatrixService:
    return ExcelMatrixService(settings)




@lru_cache
def _get_firestore_db() -> Any | None:
    settings = get_settings()
    try:
        import firebase_admin
        from firebase_admin import credentials, firestore

        if not firebase_admin._apps:
            cred = credentials.Certificate(settings.firebase_credentials_path)
            firebase_admin.initialize_app(cred)
        return firestore.client()
    except Exception:  # noqa: BLE001
        logger.exception("No se pudo inicializar Firestore")
        return None


# ─────────────────────────────────────────────────────────────────────────────
#  Plantilla Repository: siempre usa JSON local (no cambia con SQLite)
# ─────────────────────────────────────────────────────────────────────────────

@lru_cache
def _build_plantilla_repo() -> PlantillaRepository:
    settings = get_settings()
    if settings.use_local_config:
        return LocalPlantillaRepository(settings.local_config_resolved)

    db = _get_firestore_db()
    if db is None:
        logger.warning("Firestore no disponible — usando plantilla local")
        return LocalPlantillaRepository(settings.local_config_resolved)
    return FirestorePlantillaRepository(db)


# ─────────────────────────────────────────────────────────────────────────────
#  Formulario Repository: SQLite (si use_sqlite=True) o Firestore/InMemory
# ─────────────────────────────────────────────────────────────────────────────

@lru_cache
def _build_formulario_repo() -> FormularioRepository:
    settings = get_settings()

    # ── NUEVO: SQLite ──────────────────────────────────────────────────────
    if settings.use_sqlite:
        logger.info("Usando SQLiteFormularioRepository (url=%s)", settings.sqlite_url_resolved)
        return SQLiteFormularioRepository(settings.sqlite_url_resolved)

    # ── Legacy: Firestore / InMemory ───────────────────────────────────────
    if settings.use_local_config:
        return InMemoryFormularioRepository()

    db = _get_firestore_db()
    if db is None:
        logger.warning("Firestore no disponible — usando formularios en memoria")
        return InMemoryFormularioRepository()
    return FirestoreFormularioRepository(db)


# ─────────────────────────────────────────────────────────────────────────────
#  Usuario Repository: SQLite (si use_sqlite=True) o Firestore/Local
# ─────────────────────────────────────────────────────────────────────────────

@lru_cache
def _build_usuario_repo() -> LocalUsuarioRepository | FirestoreUsuarioRepository | SQLiteUsuarioRepository:
    settings = get_settings()

    # ── NUEVO: SQLite ──────────────────────────────────────────────────────
    if settings.use_sqlite:
        logger.info("Usando SQLiteUsuarioRepository")
        return SQLiteUsuarioRepository(settings.sqlite_url_resolved)

    # ── Legacy: Firestore / Local ──────────────────────────────────────────
    if settings.use_local_config:
        return LocalUsuarioRepository()

    db = _get_firestore_db()
    if db is None:
        logger.warning("Firestore no disponible — usando usuarios locales")
        return LocalUsuarioRepository()
    return FirestoreUsuarioRepository(db)


# ─────────────────────────────────────────────────────────────────────────────
#  Service factories (FastAPI Depends)
# ─────────────────────────────────────────────────────────────────────────────

def get_auth_service() -> AuthService:
    return AuthService(_build_usuario_repo())


def get_plantilla_service() -> PlantillaService:
    return PlantillaService(_build_plantilla_repo())


def get_excel_service(
    settings: Annotated[Settings, Depends(get_settings)],
) -> ExcelGeneratorService:
    return ExcelGeneratorService(settings)


def get_formulario_service(
    settings: Annotated[Settings, Depends(get_settings)],
    excel: Annotated[ExcelGeneratorService, Depends(get_excel_service)],
) -> FormularioService:
    return FormularioService(
        formulario_repo=_build_formulario_repo(),
        plantilla_repo=_build_plantilla_repo(),
        excel_service=excel,
        settings=settings,
    )


def get_pdf_service(
    settings: Annotated[Settings, Depends(get_settings)],
) -> PdfGeneratorService:
    return PdfGeneratorService(settings)


@lru_cache
def _build_file_storage_repo() -> FileStorageRepository:
    """FileStorage: siempre SQLite (la tabla FileStorage solo existe en SQLite)."""
    settings = get_settings()
    if settings.use_sqlite:
        return SQLiteFileStorageRepository(settings.sqlite_url_resolved)
    # Fallback no-op para entornos sin SQLite (no debería ocurrir)
    logger.warning("use_sqlite=False — FileStorage no persistirá en ningún lado.")
    return _NullFileStorageRepository()


def get_file_storage_service() -> FileStorageRepository:
    return _build_file_storage_repo()


async def get_db():
    """Generador de sesiones asíncronas de SQLite para FastAPI."""
    from app.infrastructure.database import get_session_factory
    settings = get_settings()
    factory = get_session_factory(settings.sqlite_url_resolved)
    async with factory() as session:
        yield session
