"""Application settings loaded from environment variables."""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# backend/app/core/config.py -> raíz del monorepo
REPO_ROOT = Path(__file__).resolve().parents[3]

_SQLITE_PREFIX = "sqlite+aiosqlite:///"


def _anchor(raw: str) -> Path:
    """Ancla una ruta de configuración a la raíz del monorepo si es relativa.

    Se ancla a la raíz del repo y no al directorio de trabajo para que el
    backend, los scripts de mantenimiento y los tests (que corren desde
    `testing/backend/`) resuelvan siempre el mismo `storage/`.
    """
    path = Path(raw).expanduser()
    return path if path.is_absolute() else (REPO_ROOT / path).resolve()


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "epn-informes-practicas"
    app_env: str = "development"
    debug: bool = True
    api_prefix: str = "/api/v1"
    cors_origins: str = "http://localhost:3002,http://localhost:3001,http://localhost:3000"

    # ── Firebase (legacy — opcional si use_sqlite=True) ─────────
    firebase_credentials_path: str = ""
    firestore_project_id: str = ""

    # ── Almacenamiento (todo centralizado bajo storage/) ─────────
    # Rutas relativas => se resuelven desde la raíz del monorepo.
    templates_dir: str = "storage/templates"
    generated_dir: str = "storage/generated"
    uploads_dir: str = "storage/datafile"
    default_plantilla_version: str = "F_AA_119_v4"

    # ── Plantilla local (JSON) ───────────────────────────────────
    use_local_config: bool = True
    local_config_path: str = "shared/config/plantilla_F_AA_119_v4.json"

    # ── SQLite (base compartida UnionSistemas) ───────────────────
    use_sqlite: bool = True
    sqlite_url: str = "sqlite+aiosqlite:///../database/data/union_sistemas.db"
    seed_demo: bool = True

    # ── DGIP (vistas maestras vw*: 'sqlite' compartido o 'sqlserver') ──
    dgip_enabled: bool = True
    dgip_backend: str = "sqlite"
    sqlserver_host: str = "localhost"
    sqlserver_port: int = 1433
    sqlserver_db: str = "DGIP"
    sqlserver_user: str = "SA"
    sqlserver_password: str = "Epn2026Strong!"

    # ── IA Externa — DeepSeek ────────────────────────────────────────────────
    deepseek_api_key: str = ""


    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def templates_path(self) -> Path:
        return _anchor(self.templates_dir)

    @property
    def generated_path(self) -> Path:
        return _anchor(self.generated_dir)

    @property
    def actas_path(self) -> Path:
        return self.generated_path / "actas"

    @property
    def uploads_path(self) -> Path:
        return _anchor(self.uploads_dir)

    @property
    def pdf_firmados_path(self) -> Path:
        return self.uploads_path / "pdf_firmados"

    @property
    def local_config_resolved(self) -> Path:
        return _anchor(self.local_config_path)

    @property
    def sqlite_url_resolved(self) -> str:
        """`sqlite_url` con la ruta del fichero anclada a la raíz del monorepo."""
        if not self.sqlite_url.startswith(_SQLITE_PREFIX):
            return self.sqlite_url
        raw = self.sqlite_url[len(_SQLITE_PREFIX) :]
        if not raw or raw == ":memory:":
            return self.sqlite_url
        return f"{_SQLITE_PREFIX}{_anchor(raw).as_posix()}"

    @property
    def sqlite_file_path(self) -> Path:
        """Ruta de archivo SQLite resuelta para consultas directas (p. ej. vistas DGIP)."""
        resolved = self.sqlite_url_resolved
        if resolved.startswith(_SQLITE_PREFIX):
            raw = resolved[len(_SQLITE_PREFIX) :]
            if raw and raw != ":memory:":
                return Path(raw)
        return _anchor("../database/data/union_sistemas.db")


@lru_cache
def get_settings() -> Settings:
    return Settings()
