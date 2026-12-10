"""Formulario CRUD, Excel export y endpoints de revisión por tutor."""

from __future__ import annotations

import base64
import hashlib
import json
import logging
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Annotated, Any

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, Response

from app.api.deps import (
    get_excel_matrix_service,
    get_file_storage_service,
    get_formulario_service,
    get_pdf_service,
)
from app.core.config import get_settings
from app.core.exceptions import (
    ExcelGenerationError,
    ExcelTemplateMissingError,
    FormularioEnRevisionError,
    FormularioNotFoundError,
    PlantillaNotFoundError,
)
from app.domain.models import (
    ExcelGenerateRequest,
    FileStorage,
    FormularioCreateRequest,
    FormularioHistorico,
    FormularioRevisionRequest,
    FormularioUpdateRequest,
)
from app.domain.repositories import FileStorageRepository
from app.services.excel_matrix_service import ExcelMatrixService
from app.services.formulario_service import FormularioService
from app.services.pdf_extractor import PdfExtractionError, PdfExtractorService
from app.services.pdf_generator import PdfGeneratorService

router = APIRouter(prefix="/formularios", tags=["formularios"])


# ─────────────────────────────────────────────────────────────────────────────
#  CRUD básico
# ─────────────────────────────────────────────────────────────────────────────

@router.get("", response_model=list[FormularioHistorico])
async def listar_formularios(
    service: Annotated[FormularioService, Depends(get_formulario_service)],
    estudiante_id: str | None = None,
    estudiante_identificacion: str | None = None,
) -> list[FormularioHistorico]:
    if estudiante_id:
        return await service.list_by_estudiante_id(estudiante_id)
    if estudiante_identificacion:
        return await service.list_by_estudiante(estudiante_identificacion)
    return await service.list_all()


@router.post("", response_model=FormularioHistorico, status_code=201)
async def crear_formulario(
    payload: FormularioCreateRequest,
    service: Annotated[FormularioService, Depends(get_formulario_service)],
) -> FormularioHistorico:
    try:
        return await service.create(payload)
    except PlantillaNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


# ─────────────────────────────────────────────────────────────────────────────
#  HITO 3: Endpoint del tutor (debe declararse ANTES de /{formulario_id})
# ─────────────────────────────────────────────────────────────────────────────

@router.get(
    "/tutor/{tutor_email:path}",
    response_model=list[FormularioHistorico],
    summary="Lista formularios asignados a un tutor por email",
    description=(
        "Devuelve todos los informes cuyo campo `tutor_academico_epn` coincide "
        "con el email del tutor (normalizado a MAYÚSCULAS). "
        "Reemplaza el listener `onSnapshot` de Firestore en el TutorDashboard."
    ),
)
async def listar_formularios_tutor(
    tutor_email: str,
    service: Annotated[FormularioService, Depends(get_formulario_service)],
) -> list[FormularioHistorico]:
    """
    GET /api/v1/formularios/tutor/{tutor_email}

    El frontend hace polling cada 30s a este endpoint para simular
    reactividad en tiempo real ahora que eliminamos Firebase del cliente.
    """
    normalized = tutor_email.upper().strip()
    return await service.formulario_repo.list_by_tutor_email(normalized)


# ─────────────────────────────────────────────────────────────────────────────
#  Rutas con {formulario_id} (deben ir DESPUÉS de las rutas con slug fijo)
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/{formulario_id}", response_model=FormularioHistorico)
async def obtener_formulario(
    formulario_id: str,
    service: Annotated[FormularioService, Depends(get_formulario_service)],
) -> FormularioHistorico:
    try:
        return await service.get(formulario_id)
    except FormularioNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.patch("/{formulario_id}", response_model=FormularioHistorico)
async def actualizar_formulario(
    formulario_id: str,
    payload: FormularioUpdateRequest,
    service: Annotated[FormularioService, Depends(get_formulario_service)],
) -> FormularioHistorico:
    """
    Actualiza parcialmente un formulario.

    Acepta los siguientes campos (todos opcionales):
      - datos: dict        → contenido del formulario
      - estado: str        → nuevo estado del workflow
      - empresa: str
      - horas: float
      - comentarios_encargado: str   → comentario general del tutor
      - tutor_academico_epn: str
      - historial_comentarios: list  → array de HistorialComentario (se reemplaza completo)
      - datos_estudiante: dict

    El frontend (useTutorReview.ts) usa este endpoint para:
      PATCH /formularios/{id}  →  { estado: "devuelto_por_tutor", historial_comentarios: [...], comentarios_encargado: "..." }
    """
    try:
        return await service.update(formulario_id, payload)
    except FormularioNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get(
    "/estudiante/{identificacion}",
    response_model=list[FormularioHistorico],
)
async def listar_por_estudiante(
    identificacion: str,
    service: Annotated[FormularioService, Depends(get_formulario_service)],
) -> list[FormularioHistorico]:
    return await service.list_by_estudiante(identificacion)


@router.delete("/{formulario_id}", response_class=Response, status_code=204)
async def eliminar_formulario(
    formulario_id: str,
    service: Annotated[FormularioService, Depends(get_formulario_service)],
):
    try:
        await service.delete(formulario_id)
        return Response(status_code=204)
    except FormularioNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except FormularioEnRevisionError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/{formulario_id}/revision", response_model=FormularioHistorico)
async def revisar_formulario(
    formulario_id: str,
    payload: FormularioRevisionRequest,
    service: Annotated[FormularioService, Depends(get_formulario_service)],
) -> FormularioHistorico:
    try:
        return await service.revisar(formulario_id, payload)
    except FormularioNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


# ─────────────────────────────────────────────────────────────────────────────
#  Export Excel / PDF
# ─────────────────────────────────────────────────────────────────────────────

@router.post("/export/excel")
async def exportar_excel(
    payload: ExcelGenerateRequest,
    service: Annotated[FormularioService, Depends(get_formulario_service)],
    fs_repo: Annotated[FileStorageRepository, Depends(get_file_storage_service)],
) -> FileResponse:
    try:
        path = await service.generate_excel(payload)
    except PlantillaNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except (ExcelTemplateMissingError, ExcelGenerationError) as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    # Registrar en FileStorage si viene de un formulario guardado
    if payload.formulario_id:
        cod = (
            (payload.datos or {}).get("fase_1_registro_estudiante", {}).get("datos_personales", {}).get("cedula")
            or payload.formulario_id[:8]
        )
        await fs_repo.save(
            formulario_id=payload.formulario_id,
            cod_estudiante=str(cod),
            tipo="XLSX",
            nombre=path.name,
            path=str(path.resolve()),
        )

    return FileResponse(
        path=path,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename=path.name,
    )


@router.post("/{formulario_id}/export/excel")
async def exportar_excel_desde_formulario(
    formulario_id: str,
    service: Annotated[FormularioService, Depends(get_formulario_service)],
    fs_repo: Annotated[FileStorageRepository, Depends(get_file_storage_service)],
) -> FileResponse:
    try:
        path = await service.generate_excel_from_formulario(formulario_id)
    except (FormularioNotFoundError, PlantillaNotFoundError) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ExcelGenerationError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    # Obtener código del estudiante desde el formulario
    form = await service.get(formulario_id)
    cod = (
        (form.estudiante_identificacion or formulario_id[:8])
        if form else formulario_id[:8]
    )
    await fs_repo.save(
        formulario_id=formulario_id,
        cod_estudiante=str(cod),
        tipo="XLSX",
        nombre=path.name,
        path=str(path.resolve()),
    )

    return FileResponse(
        path=path,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename=path.name,
    )


# ─── PDF export (xlsx → PDF vía LibreOffice / Excel COM) ──────────────────────

@router.post("/export/pdf")
async def exportar_pdf(
    payload: ExcelGenerateRequest,
    background_tasks: BackgroundTasks,
    service: Annotated[FormularioService, Depends(get_formulario_service)],
    pdf_service: Annotated[PdfGeneratorService, Depends(get_pdf_service)],
    fs_repo: Annotated[FileStorageRepository, Depends(get_file_storage_service)],
) -> FileResponse:
    """
    Genera el formulario en PDF:
    1. Produce el mismo .xlsx oficial (openpyxl + plantilla).
    2. Lo convierte a PDF con LibreOffice headless (Docker/Linux)
       o Excel COM en Windows si LibreOffice no está instalado.
    3. Registra el path generado en FileStorage.
    4. Elimina el archivo temporal físico en background.
    """
    try:
        version = payload.version_plantilla or "F_AA_119_v4"
        config = await service._plantillas.get_by_version(version)
        if config is None:
            raise PlantillaNotFoundError(version)
        path = pdf_service.generate(config, payload.datos)
    except PlantillaNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except (ExcelTemplateMissingError, ExcelGenerationError) as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    # Registrar en FileStorage si viene de un formulario guardado
    if payload.formulario_id:
        cod = (
            (payload.datos or {}).get("fase_1_registro_estudiante", {}).get("datos_personales", {}).get("cedula")
            or payload.formulario_id[:8]
        )
        await fs_repo.save(
            formulario_id=payload.formulario_id,
            cod_estudiante=str(cod),
            tipo="PDF",
            nombre=path.name,
            path=str(path.resolve()),
        )

    def remove_file(filepath: str):
        if os.path.exists(filepath):
            try:
                os.remove(filepath)
            except Exception as e:
                import logging
                logging.getLogger("app.api").warning("No se pudo eliminar archivo temporal %s: %s", filepath, e)

    background_tasks.add_task(remove_file, str(path.resolve()))

    return FileResponse(
        path=path,
        media_type="application/pdf",
        filename=path.name,
        background=background_tasks,
    )


# ─── PDF Extractor (Carga Histórica) ──────────────────────────────────────────

@router.post("/extraer-pdf")
async def extraer_datos_pdf(
    file: UploadFile = File(...),
) -> dict:
    """Extrae datos de un informe PDF oficial F_AA_119 v4 para carga histórica."""
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="El archivo subido debe tener formato PDF (.pdf).")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="El archivo PDF subido está vacío.")

    if not content.startswith(b"%PDF"):
        raise HTTPException(status_code=400, detail="El archivo subido no es un documento PDF válido.")

    try:
        resultado = PdfExtractorService.extract_from_bytes(content)
        return resultado
    except PdfExtractionError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error inesperado al procesar el PDF: {exc}") from exc


# ─── PDF Firmado Storage (Opción A: Servidor Backend) ─────────────────────────

def _pdf_firmados_dir() -> Path:
    """Directorio de PDFs firmados, resuelto desde `Settings` (bajo storage/)."""
    path = get_settings().pdf_firmados_path
    path.mkdir(parents=True, exist_ok=True)
    return path


@router.post("/{formulario_id}/subir-pdf-firmado", response_model=FormularioHistorico)
async def subir_pdf_firmado(
    formulario_id: str,
    file: UploadFile = File(...),
    service: Annotated[FormularioService, Depends(get_formulario_service)] = None,
    fs_repo: Annotated[FileStorageRepository, Depends(get_file_storage_service)] = None,
) -> FormularioHistorico:
    """
    Subida del PDF con firmas físicas/digitales escaneadas por Secretaría.
    Guarda en `storage/datafile/pdf_firmados/` y actualiza el estado a 'finalizado'.
    Registra el path en FileStorage (tipo=HISTORICO_PDF).
    """
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="El archivo subido debe tener formato PDF (.pdf).")

    content = await file.read()
    if not content or not content.startswith(b"%PDF"):
        raise HTTPException(status_code=400, detail="El archivo subido no es un documento PDF válido.")

    form = await service.get(formulario_id)
    if not form:
        raise HTTPException(status_code=404, detail="Formulario no encontrado.")

    file_hash = hashlib.sha256(content).hexdigest()
    codigo_unico = f"FIRM-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:8].upper()}"
    filename = f"FIRMADO_{formulario_id}_{codigo_unico}.pdf"
    target_path = _pdf_firmados_dir() / filename

    with open(target_path, "wb") as f:
        f.write(content)

    datos_updated = dict(form.datos or {})
    documento_firmado_meta = {
        "codigo_unico": codigo_unico,
        "hash_sha256": file_hash,
        "ruta_archivo": str(target_path),
        "nombre_archivo": filename,
        "fecha_carga": datetime.now(timezone.utc).isoformat(),
        "cargado_por": "secretaria@epn.edu.ec",
    }
    datos_updated["documento_firmado"] = documento_firmado_meta

    # Registrar en FileStorage
    cod = form.estudiante_identificacion or formulario_id[:8]
    await fs_repo.save(
        formulario_id=formulario_id,
        cod_estudiante=str(cod),
        tipo="HISTORICO_PDF",
        nombre=filename,
        path=str(target_path.resolve()),
        creado_por="secretaria",
    )

    patch = {
        "estado": "finalizado",
        "datos": datos_updated,
        "actualizado_en": datetime.now(timezone.utc),
    }

    updated = await service.formulario_repo.update(formulario_id, patch)
    if not updated:
        raise HTTPException(status_code=500, detail="Error al actualizar el estado del formulario.")
    return updated


@router.get("/{formulario_id}/descargar-pdf-firmado")
async def descargar_pdf_firmado(
    formulario_id: str,
    service: Annotated[FormularioService, Depends(get_formulario_service)] = None,
):
    """Descarga el PDF firmado oficial asignado al formulario."""
    import base64
    from fastapi.responses import Response

    form = await service.get(formulario_id)
    if not form:
        raise HTTPException(status_code=404, detail="Formulario no encontrado.")

    doc_meta = form.datos.get("documento_firmado") if isinstance(form.datos, dict) else None
    if doc_meta and doc_meta.get("ruta_archivo"):
        file_path = Path(doc_meta["ruta_archivo"])
        if file_path.exists():
            return FileResponse(
                path=file_path,
                media_type="application/pdf",
                filename=f"Informe_Oficial_Firmado_{form.estudiante_identificacion or 'EPN'}.pdf",
            )

    pdf_base64 = form.datos.get("pdf_base64") if isinstance(form.datos, dict) else None
    if pdf_base64:
        try:
            pdf_bytes = base64.b64decode(pdf_base64)
            return Response(
                content=pdf_bytes,
                media_type="application/pdf",
                headers={
                    "Content-Disposition": f'attachment; filename="Informe_Oficial_Firmado_{form.estudiante_identificacion or "EPN"}.pdf"'
                },
            )
        except Exception:
            pass

    raise HTTPException(status_code=404, detail="Este formulario aún no tiene un PDF firmado o registrado en el servidor.")


@router.post("/migrar-historico", response_model=FormularioHistorico, status_code=201)
async def migrar_historico_pdf(
    file: UploadFile = File(...),
    datos_json: str = Form(...),
    estudiante_identificacion: str = Form(...),
    estudiante_nombres: str = Form(...),
    estudiante_apellidos: str = Form(...),
    carrera: str = Form(""),
    empresa: str = Form("Entidad Receptora"),
    horas: float = Form(0),
    tutor_academico_epn: str | None = Form(None),
    service: Annotated[FormularioService, Depends(get_formulario_service)] = None,
    fs_repo: Annotated[FileStorageRepository, Depends(get_file_storage_service)] = None,
) -> FormularioHistorico:
    """
    Guarda atómicamente la migración de un informe histórico PDF:
    1. Almacena el PDF en el servidor (`storage/datafile/pdf_firmados`).
    2. Registra el path en FileStorage.
    3. Registra el formulario JSON en estado 'finalizado'.
    """
    import hashlib
    import json
    import uuid
    from datetime import datetime, timezone

    from app.domain.models import EstadoFormulario

    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="El archivo subido debe tener formato PDF (.pdf).")

    content = await file.read()
    if not content or not content.startswith(b"%PDF"):
        raise HTTPException(status_code=400, detail="El archivo subido no es un documento PDF válido.")

    try:
        parsed_datos = json.loads(datos_json)
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Estructura JSON inválida.") from exc

    form_id = f"FORM-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:8].upper()}"
    file_hash = hashlib.sha256(content).hexdigest()
    codigo_unico = f"FIRM-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:8].upper()}"
    filename = f"FIRMADO_{form_id}_{codigo_unico}.pdf"
    target_path = _pdf_firmados_dir() / filename

    with open(target_path, "wb") as f:
        f.write(content)

    doc_meta = {
        "codigo_unico": codigo_unico,
        "hash_sha256": file_hash,
        "ruta_archivo": str(target_path),
        "nombre_archivo": filename,
        "fecha_carga": datetime.now(timezone.utc).isoformat(),
        "cargado_por": "Secretaría (Migración Histórica PDF)",
    }

    parsed_datos.pop("pdf_base64", None)
    parsed_datos.pop("_pdf_base64", None)
    parsed_datos["documento_firmado"] = doc_meta
    parsed_datos["pdf_hash"] = file_hash
    parsed_datos["origen_carga"] = "historico_pdf"

    estudiante_id = f"hist_{estudiante_identificacion.strip()}"

    create_payload = FormularioCreateRequest(
        version_plantilla="F_AA_119_v4",
        estado=EstadoFormulario.FINALIZADO,
        estudiante_id=estudiante_id,
        estudiante_identificacion=estudiante_identificacion.strip(),
        empresa=empresa.strip() or "Entidad Receptora",
        horas=horas,
        tutor_academico_epn=tutor_academico_epn.strip().upper() if tutor_academico_epn else None,
        datos_estudiante={
            "nombres": estudiante_nombres.strip(),
            "apellidos": estudiante_apellidos.strip(),
            "cedula": estudiante_identificacion.strip(),
            "carrera": carrera.strip(),
        },
        datos=parsed_datos,
        creado_por="Secretaría (Carga Histórica PDF)",
        migrado=1,
        migrado_detalle="historico_pdf",
    )

    formulario = await service.create_custom_id(form_id, create_payload)

    # Registrar en FileStorage
    await fs_repo.save(
        formulario_id=form_id,
        cod_estudiante=estudiante_identificacion.strip(),
        tipo="HISTORICO_PDF",
        nombre=filename,
        path=str(target_path.resolve()),
        creado_por="secretaria_migracion",
    )

    return formulario


@router.get("/{formulario_id}/archivos")
async def listar_archivos(
    formulario_id: str,
    fs_repo: Annotated[FileStorageRepository, Depends(get_file_storage_service)],
) -> list[FileStorage]:
    """
    Devuelve la lista de archivos (PDF, XLSX, HISTORICO_PDF) generados y guardados
    para este formulario, ordenados desde el más reciente.
    """
    return await fs_repo.list_by_formulario(formulario_id)


# ─── Excel Matriz Institucional (Carga y Descarga 2025B) ──────────────────────

@router.post("/matriz-excel/subir")
async def subir_excel_matriz(
    file: UploadFile = File(...),
    matrix_service: Annotated[ExcelMatrixService, Depends(get_excel_matrix_service)] = None,
) -> dict:
    """
    Sube e interpreta un archivo Excel Matriz (ej. PRÁCTICAS BASE DE DATOS 2025B.xlsx):
    - Analiza hojas y encabezados coincidentes.
    - Llena automáticamente con los datos e inserta 'S/D' en las columnas sin coincidencia.
    - Persiste en SQLite los registros migrados.
    """
    if not file.filename or not (file.filename.lower().endswith(".xlsx") or file.filename.lower().endswith(".xlsm")):
        raise HTTPException(status_code=400, detail="El archivo debe tener formato Excel (.xlsx / .xlsm).")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="El archivo Excel subido está vacío.")

    try:
        resultado = await matrix_service.inspect_and_import(content, file.filename)
        return resultado
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error al procesar el Excel Matriz: {exc}") from exc


@router.get("/matriz-excel/exportar")
async def exportar_excel_matriz(
    service: Annotated[FormularioService, Depends(get_formulario_service)],
    matrix_service: Annotated[ExcelMatrixService, Depends(get_excel_matrix_service)],
) -> FileResponse:
    """
    Exporta el Libro Institucional de Prácticas 2025B completo con 3 hojas:
    1. FP002 PRACTICAS (31 columnas azules con datos y 'S/D')
    2. MONITOREO PRÁCTICAS (17 columnas amarillas)
    3. Estadísticas (Tablas de agregación y métricas consolidadas)
    """
    forms = await service.formulario_repo.list_all()
    try:
        path = await matrix_service.export_official_matrix(forms)
        return FileResponse(
            path=path,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            filename=path.name,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error al generar el Excel Matriz: {exc}") from exc
