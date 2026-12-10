"""Shared domain exceptions."""


class DomainError(Exception):
    """Base domain exception."""


class PlantillaNotFoundError(DomainError):
    def __init__(self, version: str) -> None:
        self.version = version
        super().__init__(f"Plantilla de configuración no encontrada: {version}")


class FormularioNotFoundError(DomainError):
    def __init__(self, formulario_id: str) -> None:
        self.formulario_id = formulario_id
        super().__init__(f"Formulario no encontrado: {formulario_id}")


class FormularioEnRevisionError(DomainError):
    def __init__(self, formulario_id: str) -> None:
        self.formulario_id = formulario_id
        super().__init__(
            f"No se puede eliminar un formulario en estado de revisión: {formulario_id}"
        )


class ExcelTemplateMissingError(DomainError):
    def __init__(self, path: str) -> None:
        self.path = path
        super().__init__(
            f"Plantilla Excel no encontrada en '{path}'. "
            "Coloque el archivo institucional oficial en storage/templates/."
        )


class ExcelGenerationError(DomainError):
    def __init__(self, detail: str) -> None:
        super().__init__(f"Error al generar Excel: {detail}")


class InvalidPathError(DomainError):
    def __init__(self, path: str) -> None:
        super().__init__(f"Ruta de datos inválida o ausente: {path}")
