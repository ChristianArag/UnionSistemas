from __future__ import annotations

import pytest
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy import select

from app.domain.models import EstadoFormulario, EstadoRegistro
from app.infrastructure.database import Base, FormularioORM, FormularioDetalleORM, FileStorageORM, UsuarioORM, get_session_factory
from app.infrastructure.sqlite_repositories import SQLiteFormularioRepository


@pytest.mark.asyncio
async def test_sqlite_delete_migrado_form_with_filestorage(tmp_path) -> None:
    db_file = tmp_path / "test_delete.db"
    sqlite_url = f"sqlite+aiosqlite:///{db_file}"

    # Setup schema
    engine = create_async_engine(sqlite_url, echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    await engine.dispose()

    session_factory = get_session_factory(sqlite_url)

    # Seed migrated form with FormularioDetalle and FileStorage
    form_id = "FORM-20260817-TESTMIGRATED"
    async with session_factory() as session:
        async with session.begin():
            student = UsuarioORM(
                idUsuario="hist_1712345678",
                Email="hist.1712345678@epn.edu.ec",
                PasswordHash="hash",
                Nombres="ESTUDIANTE",
                Apellidos="MIGRADO",
                Rol="estudiante",
                Cedula="1712345678",
                Estado="Activo",
                EsEliminado=0,
            )
            form = FormularioORM(
                idFormulario=form_id,
                VersionPlantilla="F_AA_119_v4",
                Estado=EstadoFormulario.FINALIZADO.value,
                idEstudiante="hist_1712345678",
                Migrado=1,
                MigradoDetalle="historico_pdf",
                EsEliminado=0,
            )
            detalle = FormularioDetalleORM(
                idFormulario=form_id,
                idUsuario="hist_1712345678",
                Empresa="EMPRESA MIGRADA S.A.",
                TotalHoras=120,
                Tipo="LABORAL",
                Estado=EstadoRegistro.ACTIVO.value,
                EsEliminado=0,
            )
            file_storage = FileStorageORM(
                idFormulario=form_id,
                CodEstudiante="1712345678",
                Tipo="HISTORICO_PDF",
                NombreFormulario="FIRMADO_MIGRADO.pdf",
                Path="/app/uploads/pdf_firmados/FIRMADO_MIGRADO.pdf",
                Estado="Activo",
                EsEliminado=0,
            )
            session.add_all([student, form, detalle, file_storage])

    repo = SQLiteFormularioRepository(sqlite_url)

    # Verify form is visible in list_all
    all_before = await repo.list_all()
    assert any(f.id == form_id for f in all_before)

    # Delete form
    success = await repo.delete(form_id)
    assert success is True

    # Verify form is NOT returned in list_all (soft-deleted)
    all_after = await repo.list_all()
    assert not any(f.id == form_id for f in all_after)

    # Verify in DB that EsEliminado=1 in Formulario, FormularioDetalle, and FileStorage
    async with session_factory() as session:
        f_row = await session.get(FormularioORM, form_id)
        assert f_row is not None
        assert f_row.EsEliminado == 1

        d_res = await session.execute(select(FormularioDetalleORM).where(FormularioDetalleORM.idFormulario == form_id))
        d_row = d_res.scalars().first()
        assert d_row is not None
        assert d_row.EsEliminado == 1
        assert d_row.Estado == EstadoRegistro.INACTIVO.value

        fs_res = await session.execute(select(FileStorageORM).where(FileStorageORM.idFormulario == form_id))
        fs_row = fs_res.scalars().first()
        assert fs_row is not None
        assert fs_row.EsEliminado == 1
        assert fs_row.Estado == "Inactivo"
