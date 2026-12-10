from __future__ import annotations

from typing import Any
import pytest

from app.core.config import Settings
from app.core.exceptions import FormularioEnRevisionError, FormularioNotFoundError
from app.domain.models import EstadoFormulario, FormularioHistorico
from app.domain.repositories import FormularioRepository
from app.services.formulario_service import FormularioService


class FakeFormularioRepository(FormularioRepository):
    def __init__(self) -> None:
        self.forms: dict[str, FormularioHistorico] = {}

    async def create(self, formulario: FormularioHistorico) -> FormularioHistorico:
        formulario.id = f"form-{len(self.forms) + 1}"
        self.forms[formulario.id] = formulario
        return formulario

    async def get_by_id(self, formulario_id: str) -> FormularioHistorico | None:
        return self.forms.get(formulario_id)

    async def update(
        self, formulario_id: str, patch: dict[str, Any]
    ) -> FormularioHistorico | None:
        if formulario_id not in self.forms:
            return None
        form = self.forms[formulario_id]
        if "estado" in patch:
            form.estado = EstadoFormulario(patch["estado"])
        return form

    async def list_by_estudiante(
        self, estudiante_identificacion: str
    ) -> list[FormularioHistorico]:
        return []

    async def list_by_estudiante_id(
        self, estudiante_id: str
    ) -> list[FormularioHistorico]:
        return []

    async def list_all(self) -> list[FormularioHistorico]:
        return list(self.forms.values())

    async def list_by_tutor_email(self, tutor_email: str) -> list[FormularioHistorico]:
        return []

    async def delete(self, formulario_id: str) -> bool:
        if formulario_id not in self.forms:
            return False
        del self.forms[formulario_id]
        return True


@pytest.mark.asyncio
async def test_delete_formulario_borrador_succeeds() -> None:
    repo = FakeFormularioRepository()
    settings = Settings()
    service = FormularioService(
        formulario_repo=repo,
        plantilla_repo=None,  # type: ignore
        excel_service=None,  # type: ignore
        settings=settings,
    )

    form = FormularioHistorico(
        version_plantilla="v4",
        estado=EstadoFormulario.BORRADOR,
        datos={},
    )
    saved = await repo.create(form)
    assert saved.id is not None

    await service.delete(saved.id)
    assert len(repo.forms) == 0


@pytest.mark.asyncio
async def test_delete_formulario_en_revision_fails() -> None:
    repo = FakeFormularioRepository()
    settings = Settings()
    service = FormularioService(
        formulario_repo=repo,
        plantilla_repo=None,  # type: ignore
        excel_service=None,  # type: ignore
        settings=settings,
    )

    form = FormularioHistorico(
        version_plantilla="v4",
        estado=EstadoFormulario.EN_REVISION,
        datos={},
    )
    saved = await repo.create(form)
    assert saved.id is not None

    with pytest.raises(FormularioEnRevisionError):
        await service.delete(saved.id)

    assert len(repo.forms) == 1
