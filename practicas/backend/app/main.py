"""FastAPI application entrypoint for EPN practices preprofessional."""

from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import auth, catalogos, formularios, plantillas, reportes, acta, kpis
from app.core.config import get_settings

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)

logger = logging.getLogger(__name__)
settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """
    Lifespan context manager de FastAPI.
    - Al arrancar: inicializa SQLite (crea tablas + siembra usuarios).
    - Al cerrar: cierra el engine de manera limpia.
    """
    if settings.use_sqlite:
        from app.infrastructure.database import init_db
        from app.infrastructure.sqlite_repositories import SQLiteUsuarioRepository

        logger.info("Inicializando base de datos SQLite...")
        await init_db(settings.sqlite_url_resolved)

        # Sembrar usuarios por defecto si la tabla está vacía
        user_repo = SQLiteUsuarioRepository(settings.sqlite_url_resolved)
        await user_repo.seed_default_users()

        # Sembrar formularios F_AA_119_v4 de demostración al inicializar (idempotente)
        if settings.seed_demo:
            from scripts.seed_formularios import seed_formularios

            seed_res = await asyncio.to_thread(seed_formularios, settings.sqlite_file_path)
            if seed_res["inserted"] > 0:
                logger.info(
                    "Seed automático de formularios F_AA_119_v4 completado: %d insertados (total=%d).",
                    seed_res["inserted"],
                    seed_res["total_existing"],
                )

    yield

    # Teardown — cerrar engine si existe
    if settings.use_sqlite:
        from app.infrastructure.database import _engine
        if _engine is not None:
            await _engine.dispose()
            logger.info("SQLite engine cerrado correctamente.")


app = FastAPI(
    title="EPN Informes de Prácticas API",
    description=(
        "API data-driven para formularios institucionales de prácticas "
        "preprofesionales. La UI y la generación Excel se derivan de "
        "config_plantillas — sin coordenadas hardcodeadas en el código."
    ),
    version="0.2.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    # Permite orígenes de red local/institucional (localhost, 10.x, 172.16-31.x, 192.168.x)
    # sin depender de recompilar SERVER_IP cuando se accede por IP del servidor.
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|192\.168\.\d+\.\d+)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix=settings.api_prefix)
app.include_router(plantillas.router, prefix=settings.api_prefix)
app.include_router(formularios.router, prefix=settings.api_prefix)
app.include_router(catalogos.router, prefix=settings.api_prefix)
app.include_router(acta.router, prefix=settings.api_prefix)
app.include_router(reportes.router, prefix=settings.api_prefix)
app.include_router(kpis.router, prefix=settings.api_prefix)


@app.get("/health")
async def health() -> dict[str, str]:
    return {
        "status": "ok",
        "env": settings.app_env,
        "db": "sqlite" if settings.use_sqlite else "firestore",
    }
