"""SQLite repositories — adaptadores Clean Architecture (esquema RediseñoBD)."""

from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from sqlalchemy import func, or_, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.passwords import hash_password, verify_password
from app.domain.models import (
    DatosEstudianteResumen,
    EstadoRegistro,
    FileStorage,
    FormularioHistorico,
    RolUsuario,
    Usuario,
)
from app.domain.repositories import FileStorageRepository, FormularioRepository, UsuarioRepository
from app.infrastructure.database import (
    FileStorageORM,
    FormularioDetalleORM,
    FormularioORM,
    UsuarioORM,
    get_session_factory,
)

logger = logging.getLogger(__name__)


def _serialize(obj: Any) -> str:
    if obj is None:
        return "null"
    return json.dumps(obj, ensure_ascii=False, default=str)


def _deserialize(raw: str | None) -> Any:
    if not raw or raw == "null":
        return None
    try:
        return json.loads(raw)
    except (json.JSONDecodeError, TypeError):
        return None


def _cedula_from_datos_estudiante(raw: str | None) -> str | None:
    data = _deserialize(raw)
    if isinstance(data, dict):
        return data.get("cedula") or data.get("Cedula")
    return None


def _orm_to_formulario(
    row: FormularioORM, detalle: FormularioDetalleORM | None = None
) -> FormularioHistorico:
    datos_raw = _deserialize(row.Datos) or {}
    datos_estudiante_raw = _deserialize(row.DatosEstudiante)

    datos_estudiante: DatosEstudianteResumen | None = None
    if isinstance(datos_estudiante_raw, dict):
        datos_estudiante = DatosEstudianteResumen.model_validate(datos_estudiante_raw)

    cedula = None
    if datos_estudiante is not None:
        cedula = datos_estudiante.cedula
    if not cedula:
        cedula = _cedula_from_datos_estudiante(row.DatosEstudiante)

    empresa = detalle.Empresa if detalle else None
    horas = float(detalle.TotalHoras) if detalle and detalle.TotalHoras is not None else None

    historial = _deserialize(row.HistorialComentarios)

    # Leer comentario guardado en la columna dedicada; si está vacío (registros
    # anteriores a la migración), recuperarlo del último historial de devolucion.
    comentarios_col = getattr(row, "ComentariosEncargado", None) or None
    if not comentarios_col and isinstance(historial, list) and historial:
        last = historial[-1]
        if isinstance(last, dict) and last.get("accion") in ("devolver", "revisar"):
            comentarios_col = last.get("comentario") or None

    return FormularioHistorico(
        id=row.idFormulario,
        version_plantilla=row.VersionPlantilla,
        estado=row.Estado,  # type: ignore[arg-type]
        estudiante_id=row.idEstudiante,
        estudiante_identificacion=cedula,
        tutor_academico_epn=row.TutorAcademicoEpn,
        empresa=empresa,
        horas=horas,
        comentarios_encargado=comentarios_col,
        historial_comentarios=historial,
        datos_estudiante=datos_estudiante,
        datos=datos_raw,
        creado_por=row.idUsuarioCrea,
        creado_en=row.FechaCreacion,
        actualizado_en=row.FechaModificacion,
        migrado=getattr(row, "Migrado", 0),
        migrado_detalle=getattr(row, "MigradoDetalle", "") or "",
    )


async def _get_detalle(
    session: AsyncSession, id_formulario: str
) -> FormularioDetalleORM | None:
    result = await session.execute(
        select(FormularioDetalleORM).where(
            FormularioDetalleORM.idFormulario == id_formulario,
            FormularioDetalleORM.EsEliminado == 0,
        )
    )
    return result.scalars().first()


async def _upsert_detalle(
    session: AsyncSession,
    *,
    id_formulario: str,
    id_usuario: str,
    empresa: str | None,
    horas: float | None,
    tipo: str = "Práctica Preprofesional",
    migrado: int = 0,
    migrado_detalle: str = "",
) -> None:
    detalle = await _get_detalle(session, id_formulario)
    now = datetime.now(timezone.utc)
    total = int(horas) if horas is not None else 0
    if detalle is None:
        session.add(
            FormularioDetalleORM(
                idFormulario=id_formulario,
                idUsuario=id_usuario,
                Tipo=tipo,
                Empresa=empresa,
                TotalHoras=total,
                Estado=EstadoRegistro.ACTIVO.value,
                FechaCreacion=now,
                FechaModificacion=now,
                idUsuarioCrea=id_usuario,
                EsEliminado=0,
                Migrado=migrado,
                MigradoDetalle=migrado_detalle,
            )
        )
    else:
        detalle.Empresa = empresa if empresa is not None else detalle.Empresa
        if horas is not None:
            detalle.TotalHoras = total
        detalle.Migrado = migrado
        detalle.MigradoDetalle = migrado_detalle
        detalle.FechaModificacion = now
        detalle.idUsuarioModifica = id_usuario


class SQLiteFormularioRepository(FormularioRepository):
    def __init__(self, sqlite_url: str) -> None:
        self._session_factory = get_session_factory(sqlite_url)

    async def create(self, formulario: FormularioHistorico) -> FormularioHistorico:
        doc_id = formulario.id or uuid4().hex
        now = datetime.now(timezone.utc)
        id_est = formulario.estudiante_id or formulario.creado_por or "unknown"

        datos_est_dump = None
        if formulario.datos_estudiante is not None:
            datos_est_dump = formulario.datos_estudiante.model_dump(by_alias=True)

        row = FormularioORM(
            idFormulario=doc_id,
            VersionPlantilla=formulario.version_plantilla,
            Estado=formulario.estado.value
            if hasattr(formulario.estado, "value")
            else str(formulario.estado),
            idEstudiante=id_est,
            TutorAcademicoEpn=formulario.tutor_academico_epn,
            Datos=_serialize(formulario.datos),
            HistorialComentarios=_serialize(formulario.historial_comentarios),
            DatosEstudiante=_serialize(datos_est_dump),
            FechaCreacion=formulario.creado_en or now,
            FechaModificacion=formulario.actualizado_en or now,
            idUsuarioCrea=formulario.creado_por or id_est,
            EsEliminado=0,
            Migrado=formulario.migrado,
            MigradoDetalle=formulario.migrado_detalle,
        )

        async with self._session_factory() as session:
            async with session.begin():
                session.add(row)
                await _upsert_detalle(
                    session,
                    id_formulario=doc_id,
                    id_usuario=id_est,
                    empresa=formulario.empresa,
                    horas=formulario.horas,
                    migrado=formulario.migrado,
                    migrado_detalle=formulario.migrado_detalle,
                )

        logger.info("Formulario creado: idFormulario=%s", doc_id)
        return formulario.model_copy(
            update={
                "IdFormulario": doc_id,
                "FechaCreacion": row.FechaCreacion,
                "FechaModificacion": row.FechaModificacion,
            }
        )

    async def get_by_id(self, formulario_id: str) -> FormularioHistorico | None:
        async with self._session_factory() as session:
            row = await session.get(FormularioORM, formulario_id)
            if row is None or row.EsEliminado:
                return None
            detalle = await _get_detalle(session, formulario_id)
            return _orm_to_formulario(row, detalle)

    async def update(
        self, formulario_id: str, patch: dict[str, Any]
    ) -> FormularioHistorico | None:
        async with self._session_factory() as session:
            async with session.begin():
                row = await session.get(FormularioORM, formulario_id)
                if row is None or row.EsEliminado:
                    return None

                now = datetime.now(timezone.utc)
                empresa = patch.get("empresa")
                horas = patch.get("horas")

                if "datos" in patch:
                    row.Datos = _serialize(patch["datos"])
                if "estado" in patch:
                    estado_val = patch["estado"]
                    row.Estado = (
                        estado_val.value
                        if hasattr(estado_val, "value")
                        else str(estado_val)
                    )
                if "tutor_academico_epn" in patch:
                    row.TutorAcademicoEpn = patch["tutor_academico_epn"]
                if "historial_comentarios" in patch:
                    row.HistorialComentarios = _serialize(patch["historial_comentarios"])
                if "comentarios_encargado" in patch:
                    row.ComentariosEncargado = patch["comentarios_encargado"] or None
                if "datos_estudiante" in patch:
                    datos_est = patch["datos_estudiante"]
                    if hasattr(datos_est, "model_dump"):
                        datos_est = datos_est.model_dump(by_alias=True)
                    row.DatosEstudiante = _serialize(datos_est)
                if "migrado" in patch:
                    row.Migrado = int(patch["migrado"])
                if "migrado_detalle" in patch:
                    row.MigradoDetalle = str(patch["migrado_detalle"])

                row.FechaModificacion = patch.get("actualizado_en", now)
                row.idUsuarioModifica = patch.get("idUsuarioModifica") or row.idUsuarioCrea

                if empresa is not None or horas is not None or "migrado" in patch:
                    await _upsert_detalle(
                        session,
                        id_formulario=formulario_id,
                        id_usuario=row.idEstudiante,
                        empresa=empresa,
                        horas=horas,
                        migrado=row.Migrado,
                        migrado_detalle=row.MigradoDetalle,
                    )

        return await self.get_by_id(formulario_id)

    async def list_by_estudiante(
        self, estudiante_identificacion: str
    ) -> list[FormularioHistorico]:
        async with self._session_factory() as session:
            result = await session.execute(
                select(FormularioORM).where(FormularioORM.EsEliminado == 0)
            )
            out: list[FormularioHistorico] = []
            for row in result.scalars().all():
                detalle = await _get_detalle(session, row.idFormulario)
                form = _orm_to_formulario(row, detalle)
                if form.estudiante_identificacion == estudiante_identificacion:
                    out.append(form)
            return out

    async def list_by_estudiante_id(self, estudiante_id: str) -> list[FormularioHistorico]:
        async with self._session_factory() as session:
            result = await session.execute(
                select(FormularioORM).where(
                    FormularioORM.idEstudiante == estudiante_id,
                    FormularioORM.EsEliminado == 0,
                )
            )
            rows = result.scalars().all()
            out: list[FormularioHistorico] = []
            for row in rows:
                detalle = await _get_detalle(session, row.idFormulario)
                out.append(_orm_to_formulario(row, detalle))
            return out

    async def list_by_tutor_email(self, tutor_email: str) -> list[FormularioHistorico]:
        email_clean = tutor_email.strip().lower()
        email_upper = tutor_email.strip().upper()
        async with self._session_factory() as session:
            # 1. Buscar si existe el tutor en UsuarioORM por email, ID o nombre
            tutor_user_res = await session.execute(
                select(UsuarioORM).where(
                    (func.lower(UsuarioORM.Email) == email_clean) |
                    (func.lower(UsuarioORM.idUsuario) == email_clean) |
                    (func.upper(func.trim(UsuarioORM.Nombres) + " " + func.trim(UsuarioORM.Apellidos)) == email_upper) |
                    (UsuarioORM.Apellidos.ilike(f"%{email_clean}%")),
                    UsuarioORM.EsEliminado == 0,
                )
            )
            tutor_user = tutor_user_res.scalars().first()

            # 2. Buscar estudiantes asignados a este tutor en la base de datos
            student_ids: list[str] = []
            if tutor_user:
                tutor_email_norm = (tutor_user.Email or "").strip().lower()
                students_res = await session.execute(
                    select(UsuarioORM.idUsuario).where(
                        (func.lower(func.coalesce(UsuarioORM.TutorAcademico, "")) == tutor_email_norm) |
                        (func.lower(func.coalesce(UsuarioORM.TutorAcademico, "")) == email_clean) |
                        (UsuarioORM.TutorAcademico == tutor_user.idUsuario),
                        UsuarioORM.EsEliminado == 0,
                    )
                )
                student_ids = list(students_res.scalars().all())

            # 3. Construir condiciones flexibles para encontrar todos sus informes
            conds = [
                func.lower(func.coalesce(FormularioORM.TutorAcademicoEpn, "")) == email_clean,
                FormularioORM.TutorAcademicoEpn == email_upper,
            ]
            if tutor_user:
                if tutor_user.Email:
                    conds.append(func.lower(func.coalesce(FormularioORM.TutorAcademicoEpn, "")) == tutor_user.Email.strip().lower())
                conds.append(FormularioORM.TutorAcademicoEpn == tutor_user.idUsuario)
                full_name = f"{tutor_user.Nombres} {tutor_user.Apellidos}".strip().upper()
                if full_name:
                    conds.append(func.upper(func.coalesce(FormularioORM.TutorAcademicoEpn, "")) == full_name)
                    if tutor_user.Apellidos and tutor_user.Apellidos.strip():
                        conds.append(FormularioORM.TutorAcademicoEpn.ilike(f"%{tutor_user.Apellidos.strip()}%"))
                if student_ids:
                    conds.append(FormularioORM.idEstudiante.in_(student_ids))

            result = await session.execute(
                select(FormularioORM).where(
                    or_(*conds),
                    FormularioORM.EsEliminado == 0,
                )
            )
            out: list[FormularioHistorico] = []
            for row in result.scalars().all():
                detalle = await _get_detalle(session, row.idFormulario)
                out.append(_orm_to_formulario(row, detalle))
            return out

    async def list_all(self) -> list[FormularioHistorico]:
        async with self._session_factory() as session:
            result = await session.execute(
                select(FormularioORM).where(FormularioORM.EsEliminado == 0)
            )
            out: list[FormularioHistorico] = []
            for row in result.scalars().all():
                detalle = await _get_detalle(session, row.idFormulario)
                out.append(_orm_to_formulario(row, detalle))
            return out

    async def delete(self, formulario_id: str) -> bool:
        """Soft delete (EsEliminado=1) según RediseñoBD."""
        now = datetime.now(timezone.utc)
        async with self._session_factory() as session:
            async with session.begin():
                row = await session.get(FormularioORM, formulario_id)
                if row is None:
                    return False
                row.EsEliminado = 1
                row.FechaModificacion = now
                detalle = await _get_detalle(session, formulario_id)
                if detalle is not None:
                    detalle.EsEliminado = 1
                    detalle.Estado = EstadoRegistro.INACTIVO.value
                    detalle.FechaModificacion = now
                # Marcar archivos asociados en FileStorage como eliminados
                await session.execute(
                    text(
                        "UPDATE FileStorage SET EsEliminado=1, Estado='Inactivo', "
                        "FechaModificacion=:now "
                        "WHERE idFormulario=:fid"
                    ),
                    {"now": now.isoformat(), "fid": formulario_id},
                )
        return True


class SQLiteUsuarioRepository(UsuarioRepository):
    def __init__(self, sqlite_url: str) -> None:
        self._session_factory = get_session_factory(sqlite_url)

    def _orm_to_usuario(self, row: UsuarioORM) -> Usuario:
        return Usuario(
            uid=row.idUsuario,
            email=row.Email,
            nombres=row.Nombres,
            apellidos=row.Apellidos,
            rol=RolUsuario(row.Rol),
            cedula=row.Cedula,
            carrera=row.Carrera,
            creditos_aprobados=row.CreditosAprobados,
            tutor_academico=row.TutorAcademico,
            facultad=row.Facultad,
            estado_registro=row.Estado or EstadoRegistro.ACTIVO.value,
        )

    async def get_by_email(self, email: str) -> Usuario | None:
        normalized = email.strip().lower()
        async with self._session_factory() as session:
            result = await session.execute(
                select(UsuarioORM).where(
                    func.lower(UsuarioORM.Email) == normalized,
                    UsuarioORM.EsEliminado == 0,
                    UsuarioORM.Estado == EstadoRegistro.ACTIVO.value,
                )
            )
            row = result.scalars().first()
            return self._orm_to_usuario(row) if row else None

    async def get_by_uid(self, uid: str) -> Usuario | None:
        async with self._session_factory() as session:
            row = await session.get(UsuarioORM, uid)
            if row is None or row.EsEliminado:
                return None
            return self._orm_to_usuario(row)

    async def verify_credentials(self, email: str, password: str) -> Usuario | None:
        normalized = email.strip().lower()
        async with self._session_factory() as session:
            result = await session.execute(
                select(UsuarioORM).where(
                    func.lower(UsuarioORM.Email) == normalized,
                    UsuarioORM.EsEliminado == 0,
                    UsuarioORM.Estado == EstadoRegistro.ACTIVO.value,
                )
            )
            row = result.scalars().first()
            if row is None or not verify_password(password, row.PasswordHash):
                return None
            return self._orm_to_usuario(row)

    async def list_all(self) -> list[Usuario]:
        async with self._session_factory() as session:
            result = await session.execute(
                select(UsuarioORM).where(UsuarioORM.EsEliminado == 0)
            )
            return [self._orm_to_usuario(r) for r in result.scalars().all()]

    async def seed_default_users(self) -> None:
        async with self._session_factory() as session:
            existing_result = await session.execute(
                select(func.lower(UsuarioORM.Email))
            )
            existing_emails = {
                str(e).strip().lower() for e in existing_result.scalars().all() if e
            }

        seeds = [
            {
                "uid": "tut-001",
                "email": "carlos.andrade@epn.edu.ec",
                "password": "epn2026",
                "nombres": "Carlos Eduardo",
                "apellidos": "Andrade Morales",
                "rol": "tutor",
                "cedula": "1712345678",
                "facultad": "Facultad de Ingenieria de Sistemas",
            },
            {
                "uid": "sec-001",
                "email": "secretaria@epn.edu.ec",
                "password": "epn2026",
                "nombres": "Maria Elena",
                "apellidos": "Salazar Ortiz",
                "rol": "secretaria",
                "cedula": "1709876543",
                "facultad": "Facultad de Ingenieria de Sistemas",
            },
            {
                "uid": "est-001",
                "email": "genesis.vasconez@epn.edu.ec",
                "password": "epn2026",
                "nombres": "Genesis Daena",
                "apellidos": "Vasconez Rios",
                "rol": "estudiante",
                "cedula": "1723456789",
                "carrera": "(RRA20) Software",
                "creditos_aprobados": 180,
                "tutor_academico": "carlos.andrade@epn.edu.ec",
            },
            {
                "uid": "est-002",
                "email": "miguel.torres@epn.edu.ec",
                "password": "epn2026",
                "nombres": "Miguel Angel",
                "apellidos": "Torres Salazar",
                "rol": "estudiante",
                "cedula": "1734567890",
                "carrera": "(RRA20) Software",
                "creditos_aprobados": 165,
                "tutor_academico": "carlos.andrade@epn.edu.ec",
            },
            {
                "uid": "est-003",
                "email": "valeria.mora@epn.edu.ec",
                "password": "epn2026",
                "nombres": "Valeria Alejandra",
                "apellidos": "Mora Cifuentes",
                "rol": "estudiante",
                "cedula": "1745678901",
                "carrera": "(RRA20) Computacion",
                "creditos_aprobados": 172,
                "tutor_academico": "carlos.andrade@epn.edu.ec",
            },
            {
                "uid": "est-004",
                "email": "diana.mora@epn.edu.ec",
                "password": "epn2026",
                "nombres": "Diana Estefania",
                "apellidos": "Mora Cifuentes",
                "rol": "estudiante",
                "cedula": "1799999999",
                "carrera": "(RRA20) Electricidad",
                "creditos_aprobados": 105,
                "tutor_academico": "carlos.andrade@epn.edu.ec",
            },
        ]

        now = datetime.now(timezone.utc)
        inserted = 0
        async with self._session_factory() as session:
            async with session.begin():
                for raw in seeds:
                    if raw["email"].strip().lower() in existing_emails:
                        continue
                    session.add(
                        UsuarioORM(
                            idUsuario=raw["uid"],
                            Email=raw["email"].strip().lower(),
                            PasswordHash=hash_password(raw["password"]),
                            Nombres=raw["nombres"],
                            Apellidos=raw["apellidos"],
                            Rol=raw["rol"],
                            Cedula=raw.get("cedula"),
                            Carrera=raw.get("carrera"),
                            CreditosAprobados=raw.get("creditos_aprobados"),
                            TutorAcademico=raw.get("tutor_academico"),
                            Facultad=raw.get("facultad"),
                            Estado=EstadoRegistro.ACTIVO.value,
                            FechaCreacion=now,
                            FechaModificacion=now,
                            idUsuarioCrea="system",
                            EsEliminado=0,
                        )
                    )
                    inserted += 1

        logger.info("Usuarios sembrados en Usuario (%d nuevos).", inserted)


# ── FileStorageRepository ────────────────────────────────────────────────────

class SQLiteFileStorageRepository(FileStorageRepository):
    """
    Persiste registros de archivos generados (PDF, XLSX, HISTORICO_PDF)
    en la tabla `FileStorage` del SQLite.

    Tipos válidos: PDF | XLSX | HISTORICO_PDF
    """

    def __init__(self, sqlite_url: str) -> None:
        self._factory = get_session_factory(sqlite_url)

    @staticmethod
    def _orm_to_model(row: FileStorageORM) -> FileStorage:
        return FileStorage(
            IdFileStorage=row.idFileStorage,
            IdFormulario=row.idFormulario,
            CodEstudiante=row.CodEstudiante,
            Tipo=row.Tipo,
            NombreFormulario=row.NombreFormulario,
            Path=row.Path,
            Estado=row.Estado,
        )

    async def save(
        self,
        formulario_id: str,
        cod_estudiante: str,
        tipo: str,
        nombre: str,
        path: str,
        creado_por: str | None = None,
    ) -> FileStorage:
        """
        Inserta un nuevo registro de archivo generado. Si ya existe uno del
        mismo formulario+tipo, lo marca como inactivo y crea el nuevo
        (solo el más reciente queda activo).
        """
        now = datetime.now(timezone.utc)
        async with self._factory() as session:
            # Marcar registros previos del mismo tipo como Inactivo
            await session.execute(
                text(
                    "UPDATE FileStorage SET Estado='Inactivo', "
                    "FechaModificacion=:now "
                    "WHERE idFormulario=:fid AND Tipo=:tipo AND Estado='Activo' "
                    "AND EsEliminado=0"
                ),
                {"now": now.isoformat(), "fid": formulario_id, "tipo": tipo},
            )

            row = FileStorageORM(
                idFormulario=formulario_id,
                CodEstudiante=cod_estudiante,
                Tipo=tipo,
                NombreFormulario=nombre,
                Path=path,
                Estado="Activo",
                FechaCreacion=now,
                FechaModificacion=now,
                idUsuarioCrea=creado_por or "system",
                EsEliminado=0,
            )
            session.add(row)
            await session.flush()   # para obtener el idFileStorage
            await session.commit()
            await session.refresh(row)
            result = self._orm_to_model(row)

        logger.info(
            "FileStorage guardado: formulario=%s tipo=%s path=%s",
            formulario_id, tipo, path,
        )
        return result

    async def list_by_formulario(self, formulario_id: str) -> list[FileStorage]:
        """Devuelve todos los registros (activos) de archivos para un formulario."""
        async with self._factory() as session:
            result = await session.execute(
                select(FileStorageORM)
                .where(
                    FileStorageORM.idFormulario == formulario_id,
                    FileStorageORM.EsEliminado == 0,
                )
                .order_by(FileStorageORM.FechaCreacion.desc())
            )
            rows = result.scalars().all()
        return [self._orm_to_model(r) for r in rows]

    async def get_latest(
        self, formulario_id: str, tipo: str
    ) -> FileStorage | None:
        """Retorna el registro activo más reciente de un formulario para un tipo dado."""
        async with self._factory() as session:
            result = await session.execute(
                select(FileStorageORM)
                .where(
                    FileStorageORM.idFormulario == formulario_id,
                    FileStorageORM.Tipo == tipo,
                    FileStorageORM.Estado == "Activo",
                    FileStorageORM.EsEliminado == 0,
                )
                .order_by(FileStorageORM.FechaCreacion.desc())
                .limit(1)
            )
            row = result.scalar_one_or_none()
        return self._orm_to_model(row) if row else None
