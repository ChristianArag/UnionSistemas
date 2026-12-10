"""Authentication endpoints — incluye enriquecimiento con datos DGIP."""

from __future__ import annotations

import asyncio
import logging
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import get_auth_service
from app.domain.models import LoginRequest, LoginResponse, Usuario
from app.services.auth_service import AuthService
from app.services.dgip_service import get_dgip_service

router = APIRouter(prefix="/auth", tags=["auth"])

logger = logging.getLogger(__name__)


@router.post("/login", response_model=LoginResponse)
async def login(
    payload: LoginRequest,
    service: Annotated[AuthService, Depends(get_auth_service)],
) -> LoginResponse:
    result = await service.login(payload)
    if not result.success:
        raise HTTPException(status_code=401, detail=result.message)
    return result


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
    Obtiene el perfil del usuario por UID.

    Si el usuario es un ESTUDIANTE y DGIP está habilitado, enriquece
    automáticamente los campos:
      - cedula / nombres / apellidos (desde vista vwAlumno)
      - carrera
      - creditos_aprobados
      - tutor_academico (email del tutor EPN asignado)

    Estos campos llegan al frontend y son inyectados por `mergeProfileIntoInforme`
    en los campos readonly del formulario (nombres_apellidos, numero_identificacion, etc.)
    """
    user = await service.get_profile(uid)
    if user is None:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    # ── Enriquecimiento DGIP (solo para estudiantes con cédula conocida) ────
    # pymssql es sync: siempre en hilo para no colgar login/UI.
    dgip = get_dgip_service()
    if dgip is not None and user.rol.value == "estudiante" and user.cedula:
        try:
            alumno = await asyncio.wait_for(
                asyncio.to_thread(dgip.get_alumno_by_cedula, user.cedula),
                timeout=4.0,
            )
            if alumno:
                logger.info(
                    "[DGIP] Enriqueciendo perfil del estudiante uid=%s cedula=%s",
                    uid,
                    user.cedula,
                )
                user = user.model_copy(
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
            logger.warning("[DGIP] Timeout enriqueciendo perfil uid=%s", uid)
        except Exception as exc:
            logger.warning("[DGIP] Error al enriquecer perfil uid=%s: %s", uid, exc)

    return user
