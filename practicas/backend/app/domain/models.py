"""Domain models — persistencia PascalCase (RediseñoBD) + plantilla snake_case."""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class CampoTipo(str, Enum):
    STRING = "string"
    NUMBER = "number"
    BOOLEAN = "boolean"
    ENUM = "enum"
    DATE = "date"
    EMAIL = "email"
    TEXTAREA = "textarea"
    TIME = "time"
    MARK = "mark"
    OBJECT = "object"


class EstadoRegistro(str, Enum):
    """Dominio estricto RediseñoBD: solo Activo | Inactivo."""

    ACTIVO = "Activo"
    INACTIVO = "Inactivo"


# ── Plantilla (config JSON / UI) — snake_case intencional ─────────────────────


class ValidacionCampo(BaseModel):
    patron: str | None = None
    mensaje: str | None = None
    min: float | None = None
    max: float | None = None


class CampoMapping(BaseModel):
    path: str = Field(..., description="Dot-path into the form JSON, e.g. fase_1...ruc")
    celda: str = Field(..., description="Excel coordinate for the UI/web Excel export, e.g. B56")
    pdf_celda: str | None = Field(
        default=None,
        description=(
            "Coordenada explícita en la plantilla PDF oficial (limpia, sin filas UI-only). "
            "Si está definida, el PdfGeneratorService la usa directamente en lugar de "
            "calcular un offset matemático. Ej: si celda='B56' en la UI, pdf_celda='B53'. "
            "Si es None, se usa celda como fallback."
        ),
    )
    label: str
    tipo: CampoTipo
    fase: str
    requerido: bool = False
    opciones: list[str] | None = None
    columna_ui: str
    fila_ui: int
    validacion: ValidacionCampo | None = None
    readonly: bool = False
    autocompleteField: str | None = None
    ui_only: bool = Field(
        default=False,
        description=(
            "Si True, el campo existe ÚNICAMENTE en la interfaz web (p.ej. para KPIs) "
            "y debe excluirse del documento PDF/XLSX oficial F_AA_119."
        ),
    )
    ui_embed: str | None = Field(
        default=None,
        description="Reservado: panel embebido opcional (p.ej. observaciones_panel).",
    )



class FaseMeta(BaseModel):
    id: str
    titulo: str
    orden: int
    rango_filas: list[int] = Field(..., min_length=2, max_length=2)


class EtiquetaEstatica(BaseModel):
    celda: str
    texto: str
    estilo: Literal[
        "titulo",
        "titulo_institucion",
        "seccion",
        "subtitulo",
        "aviso",
        "label",
    ] = "label"


class GridMeta(BaseModel):
    max_col: str = "J"
    max_row: int = 114
    frozen_rows: int = 0
    frozen_cols: int = 0
    column_widths: dict[str, float] = Field(default_factory=dict)
    show_headers: bool = True
    # Filas del XLSX oficial omitidas en la grilla web (coords PDF/Excel intactas)
    hidden_rows: list[int] = Field(default_factory=list)


class ConfigPlantilla(BaseModel):
    id: str
    version: str
    tipo_documento: str
    institucion: str
    activa: bool = False
    plantilla_xlsx_path: str
    grid: GridMeta = Field(default_factory=GridMeta)
    merges: list[str] = Field(default_factory=list)
    fases: list[FaseMeta]
    campos: list[CampoMapping]
    etiquetas_estaticas: list[EtiquetaEstatica] = Field(default_factory=list)
    notas: str | None = None
    creado_en: datetime | None = None
    actualizado_en: datetime | None = None


# ── Persistencia / Auth (PascalCase + alias API) ──────────────────────────────


class EstadoFormulario(str, Enum):
    BORRADOR = "borrador"
    EN_REVISION = "en_revision"
    EN_REVISION_SECRETARIA = "en_revision_secretaria"
    DEVUELTO_POR_TUTOR = "devuelto_por_tutor"
    DEVUELTO_POR_SECRETARIA = "devuelto_por_secretaria"
    APROBADO = "aprobado"
    APROBADO_PARA_FIRMAR = "aprobado_para_firmar"
    FINALIZADO = "finalizado"
    RECHAZADO = "rechazado"


class DatosEstudianteResumen(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    Nombres: str | None = Field(default=None, alias="nombres")
    Apellidos: str | None = Field(default=None, alias="apellidos")
    Cedula: str | None = Field(default=None, alias="cedula")
    Carrera: str | None = Field(default=None, alias="carrera")

    @property
    def nombres(self) -> str | None:
        return self.Nombres

    @property
    def apellidos(self) -> str | None:
        return self.Apellidos

    @property
    def cedula(self) -> str | None:
        return self.Cedula

    @property
    def carrera(self) -> str | None:
        return self.Carrera


class FormularioHistorico(BaseModel):
    """Formulario de dominio (PascalCase) con alias snake_case para la API."""

    model_config = ConfigDict(populate_by_name=True)

    IdFormulario: str | None = Field(default=None, alias="id")
    VersionPlantilla: str = Field(..., alias="version_plantilla")
    Estado: EstadoFormulario = Field(
        default=EstadoFormulario.BORRADOR, alias="estado"
    )
    IdEstudiante: str | None = Field(default=None, alias="estudiante_id")
    EstudianteIdentificacion: str | None = Field(
        default=None, alias="estudiante_identificacion"
    )
    TutorAcademicoEpn: str | None = Field(default=None, alias="tutor_academico_epn")
    Empresa: str | None = Field(default=None, alias="empresa")
    Horas: float | None = Field(default=None, alias="horas")
    ComentariosEncargado: str | None = Field(
        default=None, alias="comentarios_encargado"
    )
    HistorialComentarios: list[dict[str, Any]] | None = Field(
        default=None, alias="historial_comentarios"
    )
    DatosEstudiante: DatosEstudianteResumen | None = Field(
        default=None, alias="datos_estudiante"
    )
    Datos: dict[str, Any] = Field(..., alias="datos")
    FechaCreacion: datetime | None = Field(default=None, alias="creado_en")
    FechaModificacion: datetime | None = Field(default=None, alias="actualizado_en")
    IdUsuarioCrea: str | None = Field(default=None, alias="creado_por")
    Migrado: int = Field(default=0, alias="migrado")
    MigradoDetalle: str = Field(default="", alias="migrado_detalle")

    @property
    def id(self) -> str | None:
        return self.IdFormulario

    @id.setter
    def id(self, value: str | None) -> None:
        self.IdFormulario = value

    @property
    def version_plantilla(self) -> str:
        return self.VersionPlantilla

    @property
    def estado(self) -> EstadoFormulario:
        return self.Estado

    @estado.setter
    def estado(self, value: EstadoFormulario | str) -> None:
        self.Estado = (
            value
            if isinstance(value, EstadoFormulario)
            else EstadoFormulario(value)
        )

    @property
    def estudiante_id(self) -> str | None:
        return self.IdEstudiante

    @property
    def estudiante_identificacion(self) -> str | None:
        return self.EstudianteIdentificacion

    @property
    def tutor_academico_epn(self) -> str | None:
        return self.TutorAcademicoEpn

    @property
    def empresa(self) -> str | None:
        return self.Empresa

    @property
    def horas(self) -> float | None:
        return self.Horas

    @property
    def comentarios_encargado(self) -> str | None:
        return self.ComentariosEncargado

    @property
    def historial_comentarios(self) -> list[dict[str, Any]] | None:
        return self.HistorialComentarios

    @property
    def datos_estudiante(self) -> DatosEstudianteResumen | None:
        return self.DatosEstudiante

    @property
    def datos(self) -> dict[str, Any]:
        return self.Datos

    @property
    def creado_en(self) -> datetime | None:
        return self.FechaCreacion

    @property
    def actualizado_en(self) -> datetime | None:
        return self.FechaModificacion

    @property
    def creado_por(self) -> str | None:
        return self.IdUsuarioCrea

    @property
    def migrado(self) -> int:
        return self.Migrado

    @property
    def migrado_detalle(self) -> str:
        return self.MigradoDetalle


class FormularioCreateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    VersionPlantilla: str | None = Field(default=None, alias="version_plantilla")
    IdEstudiante: str | None = Field(default=None, alias="estudiante_id")
    EstudianteIdentificacion: str | None = Field(
        default=None, alias="estudiante_identificacion"
    )
    TutorAcademicoEpn: str | None = Field(default=None, alias="tutor_academico_epn")
    Empresa: str | None = Field(default=None, alias="empresa")
    Horas: float | None = Field(default=None, alias="horas")
    DatosEstudiante: DatosEstudianteResumen | None = Field(
        default=None, alias="datos_estudiante"
    )
    Datos: dict[str, Any] = Field(..., alias="datos")
    Estado: EstadoFormulario = Field(
        default=EstadoFormulario.BORRADOR, alias="estado"
    )
    IdUsuarioCrea: str | None = Field(default=None, alias="creado_por")
    Migrado: int = Field(default=0, alias="migrado")
    MigradoDetalle: str = Field(default="", alias="migrado_detalle")

    @property
    def version_plantilla(self) -> str | None:
        return self.VersionPlantilla

    @property
    def estudiante_id(self) -> str | None:
        return self.IdEstudiante

    @property
    def estudiante_identificacion(self) -> str | None:
        return self.EstudianteIdentificacion

    @property
    def tutor_academico_epn(self) -> str | None:
        return self.TutorAcademicoEpn

    @property
    def empresa(self) -> str | None:
        return self.Empresa

    @property
    def horas(self) -> float | None:
        return self.Horas

    @property
    def datos_estudiante(self) -> DatosEstudianteResumen | None:
        return self.DatosEstudiante

    @property
    def datos(self) -> dict[str, Any]:
        return self.Datos

    @property
    def estado(self) -> EstadoFormulario:
        return self.Estado

    @property
    def creado_por(self) -> str | None:
        return self.IdUsuarioCrea

    @property
    def migrado(self) -> int:
        return self.Migrado

    @property
    def migrado_detalle(self) -> str:
        return self.MigradoDetalle


class FormularioUpdateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    Datos: dict[str, Any] | None = Field(default=None, alias="datos")
    Estado: EstadoFormulario | None = Field(default=None, alias="estado")
    Empresa: str | None = Field(default=None, alias="empresa")
    Horas: float | None = Field(default=None, alias="horas")
    ComentariosEncargado: str | None = Field(
        default=None, alias="comentarios_encargado"
    )
    TutorAcademicoEpn: str | None = Field(default=None, alias="tutor_academico_epn")
    HistorialComentarios: list[dict[str, Any]] | None = Field(
        default=None, alias="historial_comentarios"
    )
    DatosEstudiante: DatosEstudianteResumen | None = Field(
        default=None, alias="datos_estudiante"
    )
    Migrado: int | None = Field(default=None, alias="migrado")
    MigradoDetalle: str | None = Field(default=None, alias="migrado_detalle")

    @property
    def datos(self) -> dict[str, Any] | None:
        return self.Datos

    @property
    def estado(self) -> EstadoFormulario | None:
        return self.Estado

    @property
    def empresa(self) -> str | None:
        return self.Empresa

    @property
    def horas(self) -> float | None:
        return self.Horas

    @property
    def comentarios_encargado(self) -> str | None:
        return self.ComentariosEncargado

    @property
    def tutor_academico_epn(self) -> str | None:
        return self.TutorAcademicoEpn

    @property
    def historial_comentarios(self) -> list[dict[str, Any]] | None:
        return self.HistorialComentarios

    @property
    def datos_estudiante(self) -> DatosEstudianteResumen | None:
        return self.DatosEstudiante


class FormularioRevisionRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    Estado: Literal["aprobado", "rechazado"] = Field(..., alias="estado")
    ComentariosEncargado: str | None = Field(
        default=None, alias="comentarios_encargado"
    )

    @property
    def estado(self) -> Literal["aprobado", "rechazado"]:
        return self.Estado

    @property
    def comentarios_encargado(self) -> str | None:
        return self.ComentariosEncargado


class RolUsuario(str, Enum):
    ESTUDIANTE = "estudiante"
    TUTOR = "tutor"
    SECRETARIA = "secretaria"


class Usuario(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    IdUsuario: str = Field(..., alias="uid")
    Email: str = Field(..., alias="email")
    Nombres: str = Field(..., alias="nombres")
    Apellidos: str = Field(..., alias="apellidos")
    Rol: RolUsuario = Field(default=RolUsuario.ESTUDIANTE, alias="rol")
    Cedula: str | None = Field(default=None, alias="cedula")
    Carrera: str | None = Field(default=None, alias="carrera")
    CreditosAprobados: int | None = Field(default=None, alias="creditos_aprobados")
    TutorAcademico: str | None = Field(default=None, alias="tutor_academico")
    Facultad: str | None = Field(default=None, alias="facultad")
    Estado: EstadoRegistro = Field(
        default=EstadoRegistro.ACTIVO, alias="estado_registro"
    )

    @property
    def uid(self) -> str:
        return self.IdUsuario

    @property
    def email(self) -> str:
        return self.Email

    @property
    def nombres(self) -> str:
        return self.Nombres

    @property
    def apellidos(self) -> str:
        return self.Apellidos

    @property
    def rol(self) -> RolUsuario:
        return self.Rol

    @property
    def cedula(self) -> str | None:
        return self.Cedula

    @property
    def carrera(self) -> str | None:
        return self.Carrera

    @property
    def creditos_aprobados(self) -> int | None:
        return self.CreditosAprobados

    @property
    def tutor_academico(self) -> str | None:
        return self.TutorAcademico

    @property
    def facultad(self) -> str | None:
        return self.Facultad


class LoginRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    Email: str = Field(..., alias="email")
    Password: str = Field(..., alias="password")

    @property
    def email(self) -> str:
        return self.Email

    @property
    def password(self) -> str:
        return self.Password


class LoginResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    Success: bool = Field(..., alias="success")
    User: Usuario | None = Field(default=None, alias="user")
    Message: str | None = Field(default=None, alias="message")

    @property
    def success(self) -> bool:
        return self.Success

    @property
    def user(self) -> Usuario | None:
        return self.User

    @property
    def message(self) -> str | None:
        return self.Message


class ExcelGenerateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    VersionPlantilla: str | None = Field(default=None, alias="version_plantilla")
    Datos: dict[str, Any] = Field(..., alias="datos")
    FormularioId: str | None = Field(default=None, alias="formulario_id")

    @property
    def version_plantilla(self) -> str | None:
        return self.VersionPlantilla

    @property
    def datos(self) -> dict[str, Any]:
        return self.Datos

    @property
    def formulario_id(self) -> str | None:
        return self.FormularioId


class FormularioDetalle(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    IdFormularioDetalle: int | None = None
    IdFormulario: str
    IdUsuario: str
    Tipo: str
    PalabrasClaves: str | None = None
    Empresa: str | None = None
    TotalHoras: int = 0
    Estado: EstadoRegistro = EstadoRegistro.ACTIVO


class FileStorage(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    IdFileStorage: int | None = None
    IdFormulario: str
    CodEstudiante: str
    Tipo: str
    NombreFormulario: str
    Path: str
    Estado: EstadoRegistro = EstadoRegistro.ACTIVO
