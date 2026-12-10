from __future__ import annotations

import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy import select

from app.domain.models import EstadoFormulario, FormularioHistorico
from app.infrastructure.database import Base, FormularioORM, FormularioDetalleORM, UsuarioORM, get_session_factory
from app.infrastructure.sqlite_repositories import SQLiteFormularioRepository, SQLiteUsuarioRepository


@pytest.mark.asyncio
async def test_sqlite_list_by_tutor_email_flexibility(tmp_path) -> None:
    db_file = tmp_path / "test_epn.db"
    sqlite_url = f"sqlite+aiosqlite:///{db_file}"

    # Setup schema
    engine = create_async_engine(sqlite_url, echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    await engine.dispose()

    session_factory = get_session_factory(sqlite_url)

    # Seed tutor and student users
    async with session_factory() as session:
        async with session.begin():
            tutor = UsuarioORM(
                idUsuario="tut-001",
                Email="carlos.andrade@epn.edu.ec",
                PasswordHash="hash123",
                Nombres="Carlos Eduardo",
                Apellidos="Andrade Morales",
                Rol="tutor",
                Cedula="1712345678",
                Carrera="SISTEMAS",
                Estado="Activo",
                EsEliminado=0,
            )
            student = UsuarioORM(
                idUsuario="est-001",
                Email="genesis.vasconez@epn.edu.ec",
                PasswordHash="hash123",
                Nombres="Genesis Daena",
                Apellidos="Vasconez Rios",
                Rol="estudiante",
                Cedula="1723456789",
                Carrera="SISTEMAS",
                TutorAcademico="carlos.andrade@epn.edu.ec",
                Estado="Activo",
                EsEliminado=0,
            )
            session.add_all([tutor, student])

            form1 = FormularioORM(
                idFormulario="f-finalizado-1",
                VersionPlantilla="F_AA_119_v4",
                Estado=EstadoFormulario.FINALIZADO.value,
                idEstudiante="est-001",
                TutorAcademicoEpn="CARLOS.ANDRADE@EPN.EDU.EC",
                EsEliminado=0,
            )
            form2 = FormularioORM(
                idFormulario="f-aprobado-2",
                VersionPlantilla="F_AA_119_v4",
                Estado=EstadoFormulario.APROBADO.value,
                idEstudiante="est-001",
                TutorAcademicoEpn="tut-001",
                EsEliminado=0,
            )
            session.add_all([form1, form2])

    repo = SQLiteFormularioRepository(sqlite_url)

    # 1. Query by lowercase email
    res1 = await repo.list_by_tutor_email("carlos.andrade@epn.edu.ec")
    assert len(res1) == 2
    ids1 = {f.id for f in res1}
    assert "f-finalizado-1" in ids1
    assert "f-aprobado-2" in ids1

    # 2. Query by uppercase email
    res2 = await repo.list_by_tutor_email("CARLOS.ANDRADE@EPN.EDU.EC")
    assert len(res2) == 2

    # 3. Query by tutor ID
    res3 = await repo.list_by_tutor_email("tut-001")
    assert len(res3) == 2

    # 4. Query by tutor full name
    res4 = await repo.list_by_tutor_email("Carlos Eduardo Andrade Morales")
    assert len(res4) == 2
