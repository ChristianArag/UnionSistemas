"""Application services orchestrating plantillas and formularios."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from app.core.config import Settings
from app.core.exceptions import (
    FormularioEnRevisionError,
    FormularioNotFoundError,
    PlantillaNotFoundError,
)
from app.domain.models import (
    ConfigPlantilla,
    EstadoFormulario,
    ExcelGenerateRequest,
    FormularioCreateRequest,
    FormularioHistorico,
    FormularioRevisionRequest,
    FormularioUpdateRequest,
)
from app.domain.repositories import FormularioRepository, PlantillaRepository
from app.services.excel_generator import ExcelGeneratorService


class PlantillaService:
    def __init__(self, repo: PlantillaRepository) -> None:
        self._repo = repo

    async def get_activa(self) -> ConfigPlantilla:
        config = await self._repo.get_activa()
        if config is None:
            raise PlantillaNotFoundError("activa")
        return config

    async def get_by_version(self, version: str) -> ConfigPlantilla:
        config = await self._repo.get_by_version(version)
        if config is None:
            raise PlantillaNotFoundError(version)
        return config

    async def list_all(self) -> list[ConfigPlantilla]:
        return await self._repo.list_all()

    async def delete(self, version: str) -> bool:
        return await self._repo.delete(version)


class FormularioService:
    def __init__(
        self,
        formulario_repo: FormularioRepository,
        plantilla_repo: PlantillaRepository,
        excel_service: ExcelGeneratorService,
        settings: Settings,
    ) -> None:
        self._formularios = formulario_repo
        self._plantillas = plantilla_repo
        self._excel = excel_service
        self._settings = settings

    @property
    def formulario_repo(self) -> FormularioRepository:
        """Expone el repositorio para consultas directas desde los routers."""
        return self._formularios

    async def create(self, payload: FormularioCreateRequest) -> FormularioHistorico:
        version = payload.version_plantilla or self._settings.default_plantilla_version
        plantilla = await self._plantillas.get_by_version(version)
        if plantilla is None:
            raise PlantillaNotFoundError(version)

        now = datetime.now(timezone.utc)
        doc = FormularioHistorico(
            version_plantilla=version,
            estado=payload.estado,
            estudiante_id=payload.estudiante_id,
            estudiante_identificacion=payload.estudiante_identificacion,
            tutor_academico_epn=payload.tutor_academico_epn,
            empresa=payload.empresa,
            horas=payload.horas,
            datos_estudiante=payload.datos_estudiante,
            datos=payload.datos,
            creado_en=now,
            actualizado_en=now,
            creado_por=payload.creado_por,
            migrado=payload.migrado,
            migrado_detalle=payload.migrado_detalle,
        )
        return await self._formularios.create(doc)

    async def create_custom_id(self, form_id: str, payload: FormularioCreateRequest) -> FormularioHistorico:
        version = payload.version_plantilla or self._settings.default_plantilla_version
        plantilla = await self._plantillas.get_by_version(version)
        if plantilla is None:
            raise PlantillaNotFoundError(version)

        now = datetime.now(timezone.utc)
        doc = FormularioHistorico(
            id=form_id,
            version_plantilla=version,
            estado=payload.estado,
            estudiante_id=payload.estudiante_id,
            estudiante_identificacion=payload.estudiante_identificacion,
            tutor_academico_epn=payload.tutor_academico_epn,
            empresa=payload.empresa,
            horas=payload.horas,
            datos_estudiante=payload.datos_estudiante,
            datos=payload.datos,
            creado_en=now,
            actualizado_en=now,
            creado_por=payload.creado_por,
            migrado=payload.migrado,
            migrado_detalle=payload.migrado_detalle,
        )
        return await self._formularios.create(doc)

    async def get(self, formulario_id: str) -> FormularioHistorico:
        doc = await self._formularios.get_by_id(formulario_id)
        if doc is None:
            raise FormularioNotFoundError(formulario_id)
        return doc

    async def update(
        self, formulario_id: str, payload: FormularioUpdateRequest
    ) -> FormularioHistorico:
        patch: dict[str, Any] = {"actualizado_en": datetime.now(timezone.utc)}
        if payload.datos is not None:
            patch["datos"] = payload.datos
        if payload.estado is not None:
            patch["estado"] = payload.estado.value
        if payload.empresa is not None:
            patch["empresa"] = payload.empresa
        if payload.horas is not None:
            patch["horas"] = payload.horas
        if payload.comentarios_encargado is not None:
            patch["comentarios_encargado"] = payload.comentarios_encargado
        # Nuevos campos (Hito 3)
        if payload.tutor_academico_epn is not None:
            patch["tutor_academico_epn"] = payload.tutor_academico_epn.upper().strip()
        if payload.historial_comentarios is not None:
            patch["historial_comentarios"] = payload.historial_comentarios
        if payload.datos_estudiante is not None:
            patch["datos_estudiante"] = payload.datos_estudiante
        updated = await self._formularios.update(formulario_id, patch)
        if updated is None:
            raise FormularioNotFoundError(formulario_id)
        return updated

    async def list_by_tutor_email(
        self, tutor_email: str
    ) -> list[FormularioHistorico]:
        return await self._formularios.list_by_tutor_email(tutor_email)


    async def list_by_estudiante(
        self, identificacion: str
    ) -> list[FormularioHistorico]:
        return await self._formularios.list_by_estudiante(identificacion)

    async def list_by_estudiante_id(self, estudiante_id: str) -> list[FormularioHistorico]:
        return await self._formularios.list_by_estudiante_id(estudiante_id)

    async def list_all(self) -> list[FormularioHistorico]:
        return await self._formularios.list_all()

    async def delete(self, formulario_id: str) -> None:
        doc = await self.get(formulario_id)
        if doc.estado in (EstadoFormulario.EN_REVISION, EstadoFormulario.EN_REVISION_SECRETARIA):
            raise FormularioEnRevisionError(formulario_id)
        deleted = await self._formularios.delete(formulario_id)
        if not deleted:
            raise FormularioNotFoundError(formulario_id)

    async def revisar(
        self, formulario_id: str, payload: FormularioRevisionRequest
    ) -> FormularioHistorico:
        estado = (
            EstadoFormulario.APROBADO
            if payload.estado == "aprobado"
            else EstadoFormulario.RECHAZADO
        )
        return await self.update(
            formulario_id,
            FormularioUpdateRequest(
                estado=estado,
                comentarios_encargado=payload.comentarios_encargado,
            ),
        )

    async def upsert_plantilla(self, config: ConfigPlantilla) -> ConfigPlantilla:
        return await self._plantillas.upsert(config)

    async def generate_excel(self, request: ExcelGenerateRequest) -> Path:
        version = request.version_plantilla or self._settings.default_plantilla_version
        config = await self._plantillas.get_by_version(version)
        if config is None:
            raise PlantillaNotFoundError(version)
        return self._excel.generate(config, request.datos)

    async def generate_excel_from_formulario(self, formulario_id: str) -> Path:
        form = await self.get(formulario_id)
        config = await self._plantillas.get_by_version(form.version_plantilla)
        if config is None:
            raise PlantillaNotFoundError(form.version_plantilla)
        return self._excel.generate(config, form.datos)
