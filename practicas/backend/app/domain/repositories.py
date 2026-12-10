"""Repository interfaces (ports) — no infrastructure details."""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any

from app.domain.models import ConfigPlantilla, FormularioHistorico, Usuario


class PlantillaRepository(ABC):
    @abstractmethod
    async def get_by_version(self, version: str) -> ConfigPlantilla | None:
        ...

    @abstractmethod
    async def get_activa(self) -> ConfigPlantilla | None:
        ...

    @abstractmethod
    async def list_all(self) -> list[ConfigPlantilla]:
        ...

    @abstractmethod
    async def upsert(self, config: ConfigPlantilla) -> ConfigPlantilla:
        ...

    @abstractmethod
    async def delete(self, version: str) -> bool:
        ...


class FormularioRepository(ABC):
    @abstractmethod
    async def create(self, formulario: FormularioHistorico) -> FormularioHistorico:
        ...

    @abstractmethod
    async def get_by_id(self, formulario_id: str) -> FormularioHistorico | None:
        ...

    @abstractmethod
    async def update(
        self, formulario_id: str, patch: dict[str, Any]
    ) -> FormularioHistorico | None:
        ...

    @abstractmethod
    async def list_by_estudiante(
        self, estudiante_identificacion: str
    ) -> list[FormularioHistorico]:
        ...

    @abstractmethod
    async def list_by_estudiante_id(
        self, estudiante_id: str
    ) -> list[FormularioHistorico]:
        ...

    @abstractmethod
    async def list_all(self) -> list[FormularioHistorico]:
        ...

    @abstractmethod
    async def list_by_tutor_email(
        self, tutor_email: str
    ) -> list[FormularioHistorico]:
        ...

    @abstractmethod
    async def delete(self, formulario_id: str) -> bool:
        ...


class UsuarioRepository(ABC):
    @abstractmethod
    async def get_by_email(self, email: str) -> Usuario | None:
        ...

    @abstractmethod
    async def get_by_uid(self, uid: str) -> Usuario | None:
        ...

    @abstractmethod
    async def verify_credentials(self, email: str, password: str) -> Usuario | None:
        ...

    @abstractmethod
    async def list_all(self) -> list[Usuario]:
        ...


class FileStorageRepository(ABC):
    """Puerto para persistir registros de archivos generados (PDF, XLSX, histórico)."""

    @abstractmethod
    async def save(
        self,
        formulario_id: str,
        cod_estudiante: str,
        tipo: str,
        nombre: str,
        path: str,
        creado_por: str | None = None,
    ) -> "FileStorage":
        ...

    @abstractmethod
    async def list_by_formulario(self, formulario_id: str) -> "list[FileStorage]":
        ...

    @abstractmethod
    async def get_latest(self, formulario_id: str, tipo: str) -> "FileStorage | None":
        ...

