"""Authentication endpoints — incluye enriquecimiento DGIP y SSO entre sistemas."""

from __future__ import annotations

import asyncio
import logging
import secrets
from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import text

from app.api.deps import get_auth_service
from app.core.config import get_settings
from app.domain.models import LoginRequest, LoginResponse, Usuario
from app.infrastructure.database import get_session_factory
from app.services.auth_service import AuthService
from app.services.dgip_service import get_dgip_service

router = APIRouter(prefix="/auth", tags=["auth"])

logger = logging.getLogger(__name__)

class SsoIssueRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=200)
    uid: str = Field(..., min_length=1, max_length=100)
    target: Literal["poliempleo", "practicas"] = "poliempleo"


class SsoExchangeRequest(BaseModel):
    token: str = Field(..., min_length=16, max_length=256)


class SsoTokenResponse(BaseModel):
    token: str
    email: str
    target: str


async def _enrich_user_with_dgip(user: Usuario) -> Usuario:
    """Enriquece el perfil de un estudiante con las vistas DGIP si están activas."""
    dgip = get_dgip_service()
    if dgip is None or user.rol.value != "estudiante" or not user.cedula:
        return user
    try:
        alumno = await asyncio.wait_for(
            asyncio.to_thread(dgip.get_alumno_by_cedula, user.cedula),
            timeout=4.0,
        )
        if alumno:
            logger.info(
                "[DGIP] Enriqueciendo perfil del estudiante uid=%s cedula=%s",
                user.uid,
                user.cedula,
            )
            return user.model_copy(
                update={
                    "Nombres": alumno.get("nombres") or user.Nombres,
                    "Apellidos": alumno.get("apellidos") or user.Apellidos,
                    "Carrera": alumno.get("carrera") or user.Carrera,
                    "CreditosAprobados": alumno.get("creditos_aprobados")
                    or user.CreditosAprobados,
                    "TutorAcademico": alumno.get("tutor_academico")
                    or user.TutorAcademico,
                }
            )
    except TimeoutError:
        logger.warning("[DGIP] Timeout enriqueciendo perfil uid=%s", user.uid)
    except Exception as exc:
        logger.warning("[DGIP] Error al enriquecer perfil uid=%s: %s", user.uid, exc)
    return user


async def _has_table(session, table_name: str) -> bool:
    row = (
        await session.execute(
            text("SELECT 1 FROM sqlite_master WHERE type='table' AND name=:name"),
            {"name": table_name},
        )
    ).first()
    return row is not None


async def _ensure_sso_table(session) -> None:
    await session.execute(
        text(
            """
            CREATE TABLE IF NOT EXISTS sso_tokens (
                token TEXT PRIMARY KEY,
                email TEXT NOT NULL,
                target TEXT NOT NULL DEFAULT 'any',
                expires_at TEXT NOT NULL,
                used INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            )
            """
        )
    )


async def _user_active_in_poliempleo(session, email: str) -> bool:
    if not await _has_table(session, "users"):
        return False
    row = (
        await session.execute(
            text("SELECT 1 FROM users WHERE lower(email) = lower(:email) AND active = 1"),
            {"email": email},
        )
    ).first()
    return row is not None


async def _create_sso_token(email: str, target: str, ttl_seconds: int = 60) -> str:
    settings = get_settings()
    if not settings.use_sqlite:
        raise HTTPException(
            status_code=501,
            detail="SSO requiere base de datos SQLite compartida activa.",
        )

    factory = get_session_factory(settings.sqlite_url_resolved)
    token = secrets.token_hex(32)
    expires_at = (
        datetime.now(timezone.utc) + timedelta(seconds=ttl_seconds)
    ).strftime("%Y-%m-%d %H:%M:%S")

    async with factory() as session:
        await _ensure_sso_table(session)
        await session.execute(
            text("DELETE FROM sso_tokens WHERE used = 1 OR expires_at < datetime('now')")
        )
        await session.execute(
            text(
                "INSERT INTO sso_tokens (token, email, target, expires_at, used) "
                "VALUES (:token, :email, :target, :expires_at, 0)"
            ),
            {
                "token": token,
                "email": email.strip().lower(),
                "target": target,
                "expires_at": expires_at,
            },
        )
        await session.commit()
    return token


async def _consume_sso_token(token: str, expected_target: str) -> str | None:
    settings = get_settings()
    if not settings.use_sqlite:
        return None

    factory = get_session_factory(settings.sqlite_url_resolved)
    async with factory() as session:
        await _ensure_sso_table(session)
        row = (
            await session.execute(
                text(
                    "SELECT email FROM sso_tokens "
                    "WHERE token = :token AND used = 0 "
                    "AND expires_at > datetime('now') "
                    "AND target IN (:target, 'any')"
                ),
                {"token": token, "target": expected_target},
            )
        ).first()
        if row is None:
            return None

        upd = await session.execute(
            text(
                "UPDATE sso_tokens SET used = 1 "
                "WHERE token = :token AND used = 0 "
                "AND expires_at > datetime('now') "
                "AND target IN (:target, 'any')"
            ),
            {"token": token, "target": expected_target},
        )
        await session.commit()
        if upd.rowcount != 1:
            return None
        return str(row[0]).strip().lower()


@router.post("/login", response_model=LoginResponse)
async def login(
    payload: LoginRequest,
    service: Annotated[AuthService, Depends(get_auth_service)],
) -> LoginResponse:
    result = await service.login(payload)
    if not result.success:
        raise HTTPException(status_code=401, detail=result.message)
    return result


@router.post("/sso-issue", response_model=SsoTokenResponse)
async def emitir_token_sso(
    payload: SsoIssueRequest,
    service: Annotated[AuthService, Depends(get_auth_service)],
) -> SsoTokenResponse:
    """Emite un token SSO efímero para que un usuario autenticado de Prácticas cruce a PoliEmpleo."""
    user = await service.get_profile(payload.uid)
    email = payload.email.strip().lower()
    if user is None or user.email.strip().lower() != email:
        raise HTTPException(status_code=401, detail="Sesión de usuario no válida.")

    settings = get_settings()
    if payload.target == "poliempleo" and settings.use_sqlite:
        factory = get_session_factory(settings.sqlite_url_resolved)
        async with factory() as session:
            if not await _user_active_in_poliempleo(session, email):
                raise HTTPException(
                    status_code=403,
                    detail="Tu rol no cuenta con acceso activo en PoliEmpleo.",
                )

    token = await _create_sso_token(email=email, target=payload.target, ttl_seconds=60)
    return SsoTokenResponse(token=token, email=email, target=payload.target)


@router.post("/sso-exchange", response_model=LoginResponse)
async def intercambiar_token_sso(
    payload: SsoExchangeRequest,
    service: Annotated[AuthService, Depends(get_auth_service)],
) -> LoginResponse:
    """Valida y consume un token SSO efímero y devuelve el perfil autenticado en Prácticas."""
    email = await _consume_sso_token(payload.token.strip(), expected_target="practicas")
    if not email:
        raise HTTPException(
            status_code=401,
            detail="El enlace de acceso rápido ha expirado o ya fue utilizado.",
        )

    user = await service.get_profile_by_email(email)
    if user is None:
        raise HTTPException(
            status_code=404,
            detail="Usuario no encontrado en el sistema de Prácticas.",
        )

    user = await _enrich_user_with_dgip(user)
    return LoginResponse(success=True, user=user)


@router.get("/usuarios", response_model=list[Usuario])
async def listar_usuarios(
    service: Annotated[AuthService, Depends(get_auth_service)],
) -> list[Usuario]:
    """Lista todos los usuarios registrados."""
    return await service.list_all()


@router.get("/perfil/{uid}", response_model=Usuario)
async def obtener_perfil(
    uid: str,
    service: Annotated[AuthService, Depends(get_auth_service)],
) -> Usuario:
    """
    Obtiene el perfil del usuario por UID y enriquece estudiantes con vistas DGIP.
    """
    user = await service.get_profile(uid)
    if user is None:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    return await _enrich_user_with_dgip(user)
