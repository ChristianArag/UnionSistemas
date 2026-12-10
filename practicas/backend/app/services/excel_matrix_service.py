"""
Servicio para procesamiento bidireccional de Excel Matriz de Prácticas (2025B).
Soporta:
1. Inspección de estructura y carga de Excel Matriz a SQLite con asignación de 'S/D'.
2. Exportación de libro institucional completo con 3 hojas (FP002, Monitoreo, Estadísticas).
"""

from __future__ import annotations

import io
import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from sqlalchemy import delete, or_, select

from app.core.config import Settings
from app.domain.models import FormularioHistorico
from app.services.kpi_service import _extract_periodo
from app.infrastructure.database import (
    FormularioDetalleORM,
    FormularioORM,
    UsuarioORM,
    get_session_factory,
)

logger = logging.getLogger(__name__)

# Paleta y Estilos Institucionales
BORDER_THIN = Border(
    left=Side(style="thin", color="B0B0B0"),
    right=Side(style="thin", color="B0B0B0"),
    top=Side(style="thin", color="B0B0B0"),
    bottom=Side(style="thin", color="B0B0B0"),
)
FILL_HOJA1_HEADER = PatternFill("solid", fgColor="68A6DF")
FILL_HOJA2_HEADER = PatternFill("solid", fgColor="FCD259")
FILL_HOJA3_HEADER = PatternFill("solid", fgColor="217346")
FILL_ZEBRA = PatternFill("solid", fgColor="F8FAFC")

# 31 Columnas Oficiales de Hoja 1: FP002 PRACTICAS
HOJA1_COLUMNS = [
    {"key": "id_num", "label": "ID Nº", "width": 8},
    {"key": "nombre_estudiante", "label": "Nombre del estudiante", "width": 34},
    {"key": "creditos_aprobados", "label": "% de créditos aprobados", "width": 20},
    {"key": "horas_realizadas", "label": "Horas realizadas", "width": 16},
    {"key": "tipo_practica", "label": "Tipo de Práctica", "width": 22},
    {"key": "entidad_receptora", "label": "Entidad receptora", "width": 32},
    {"key": "rep_legal_director", "label": "Representante Legal / Director del Proyecto", "width": 32},
    {"key": "tutor_academico", "label": "Tutor Académico", "width": 30},
    {"key": "contacto", "label": "Contacto", "width": 22},
    {"key": "area_departamento", "label": "Área / departamento", "width": 24},
    {"key": "jefe_inmediato", "label": "Jefe inmediato", "width": 26},
    {"key": "actividades", "label": "Actividades sugeridas a realizar", "width": 35},
    {"key": "fecha_inicio", "label": "Fecha de Inicio", "width": 15},
    {"key": "fecha_fin", "label": "Fecha estimada de Fin", "width": 15},
    {"key": "periodo_academico", "label": "Periodo académico", "width": 16},
    {"key": "convalidacion", "label": "Convalidación", "width": 14},
    {"key": "tipo_convalidacion", "label": "Tipo de Convalidación", "width": 26},
    {"key": "convenio_proyecto", "label": "Nombre del Convenio / Proyecto", "width": 30},
    {"key": "gestion", "label": "Gestión", "width": 15},
    {"key": "pagadas", "label": "Pagadas", "width": 12},
    {"key": "remuneracion", "label": "Remuneración", "width": 14},
    {"key": "carrera", "label": "Carrera", "width": 26},
    {"key": "estado", "label": "Estado", "width": 14},
    {"key": "documentos", "label": "Documentos", "width": 15},
    {"key": "alerta", "label": "Alerta", "width": 18},
    {"key": "fisicos_electronicos", "label": "Físicos / Electrónicos", "width": 18},
    {"key": "fecha_ingreso_docs", "label": "Fecha Ingreso documentos", "width": 20},
    {"key": "fecha_validacion_cpp", "label": "Fecha de Validación por la CPP", "width": 22},
    {"key": "fecha_aprobacion_cpp", "label": "Fecha de aprobación sesión CPP", "width": 22},
    {"key": "fecha_registro_sistema", "label": "Fecha Registro en el Sistema", "width": 22},
    {"key": "observacion", "label": "Observación", "width": 30},
]

# 17 Columnas Oficiales de Hoja 2: MONITOREO PRÁCTICAS
HOJA2_COLUMNS = [
    {"key": "nombre_estudiante", "label": "NOMBRE DEL ESTUDIANTE", "width": 34},
    {"key": "periodo", "label": "PERIODO", "width": 12},
    {"key": "convalidacion", "label": "CONVALIDACIÓN", "width": 14},
    {"key": "tipo_convalidacion", "label": "TIPO DE CONVALIDACIÓN", "width": 26},
    {"key": "tutor", "label": "Tutor", "width": 30},
    {"key": "fecha_inicio", "label": "FECHA DE INICIO", "width": 15},
    {"key": "primer_seguimiento", "label": "1er SEGUIMIENTO", "width": 18},
    {"key": "alerta1", "label": "ALERTA", "width": 14},
    {"key": "segundo_seguimiento", "label": "2do SEGUIMIENTO", "width": 18},
    {"key": "alerta2", "label": "ALERTA2", "width": 14},
    {"key": "fecha_fin", "label": "FECHA DE FIN", "width": 15},
    {"key": "estado4", "label": "ESTADO4", "width": 14},
    {"key": "fecha_esperado_docs", "label": "FECHA ESPERADO DE DOCUMENTOS", "width": 22},
    {"key": "documentos", "label": "DOCUMENTOS", "width": 18},
    {"key": "alerta_docs", "label": "ALERTA", "width": 14},
    {"key": "memorando", "label": "Memorando", "width": 22},
    {"key": "cumplimiento", "label": "CUMPLIMIENTO", "width": 14},
]


def clean_val(val: Any) -> str:
    if val is None:
        return "S/D"
    if isinstance(val, datetime):
        return val.strftime("%Y-%m-%d")
    s = str(val).strip()
    return "S/D" if not s or s.lower() in ("none", "null", "s/d", "") else s


class ExcelMatrixService:
    def __init__(self, settings: Settings):
        self._settings = settings

    async def inspect_and_import(self, file_bytes: bytes, filename: str) -> dict[str, Any]:
        """
        Interpreta la estructura del archivo Excel subido, mapea las columnas
        coincidentes, rellena campos faltantes con 'S/D' y persiste en SQLite.
        """
        wb = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True)
        sheet_names = wb.sheetnames

        # Identificar hojas por nombre aproximado
        sheet_fp_name = next(
            (s for s in sheet_names if "FP" in s.upper() or "HOJA 1" in s.upper() or "PRACTICA" in s.upper()),
            sheet_names[0] if sheet_names else None,
        )
        sheet_mon_name = next(
            (s for s in sheet_names if "MONITOR" in s.upper() or "HOJA 2" in s.upper() or "SEGUIM" in s.upper()),
            None,
        )

        # 1. Leer Monitoreo si existe
        monitoreo_dict: dict[str, dict[str, str]] = {}
        if sheet_mon_name and sheet_mon_name in wb.sheetnames:
            ws_mon = wb[sheet_mon_name]
            mon_rows = list(ws_mon.iter_rows(values_only=True))
            if len(mon_rows) > 1:
                for r in mon_rows[1:]:
                    nom = clean_val(r[0] if len(r) > 0 else None)
                    if nom != "S/D":
                        monitoreo_dict[nom.lower()] = {
                            "nombre_estudiante": nom,
                            "periodo": clean_val(r[1] if len(r) > 1 else None),
                            "convalidacion": clean_val(r[2] if len(r) > 2 else None),
                            "tipo_convalidacion": clean_val(r[3] if len(r) > 3 else None),
                            "tutor": clean_val(r[4] if len(r) > 4 else None),
                            "fecha_inicio": clean_val(r[5] if len(r) > 5 else None),
                            "primer_seguimiento": clean_val(r[6] if len(r) > 6 else None),
                            "alerta1": clean_val(r[7] if len(r) > 7 else None),
                            "segundo_seguimiento": clean_val(r[8] if len(r) > 8 else None),
                            "alerta2": clean_val(r[9] if len(r) > 9 else None),
                            "fecha_fin": clean_val(r[10] if len(r) > 10 else None),
                            "estado4": clean_val(r[11] if len(r) > 11 else None),
                            "fecha_esperado_docs": clean_val(r[12] if len(r) > 12 else None),
                            "documentos": clean_val(r[13] if len(r) > 13 else None),
                            "alerta_docs": clean_val(r[14] if len(r) > 14 else None),
                            "memorando": clean_val(r[15] if len(r) > 15 else None),
                            "cumplimiento": clean_val(r[16] if len(r) > 16 else None),
                        }

        # 2. Leer Hoja Principal (FP002)
        if not sheet_fp_name or sheet_fp_name not in wb.sheetnames:
            raise ValueError("No se encontró una hoja válida de prácticas en el libro subido.")

        ws_fp = wb[sheet_fp_name]
        fp_rows = list(ws_fp.iter_rows(values_only=True))

        # Detectar fila de encabezados (usualmente fila 1 o fila 6 en plantilla oficial)
        start_row_idx = 1
        for idx_r, row in enumerate(fp_rows[:10]):
            row_str = " ".join([str(c or "").lower() for c in row])
            if "estudiante" in row_str or "nombres" in row_str:
                start_row_idx = idx_r + 1
                break

        data_rows = fp_rows[start_row_idx:]

        db_url = self._settings.sqlite_url_resolved
        session_factory = get_session_factory(db_url)
        procesados = 0

        async with session_factory() as session:
            async with session.begin():
                # ─── Limpieza atómica de la matriz anterior para evitar duplicados en re-importación ───
                await session.execute(
                    delete(FormularioDetalleORM).where(
                        or_(
                            FormularioDetalleORM.MigradoDetalle == "migracion_excel_matriz",
                            FormularioDetalleORM.MigradoDetalle == "migracion_excel_2025B",
                            FormularioDetalleORM.idFormulario.like("MATRIZ-%"),
                            FormularioDetalleORM.idFormulario.like("FORM-2025B-%"),
                        )
                    )
                )
                await session.execute(
                    delete(FormularioORM).where(
                        or_(
                            FormularioORM.MigradoDetalle == "migracion_excel_matriz",
                            FormularioORM.MigradoDetalle == "migracion_excel_2025B",
                            FormularioORM.idFormulario.like("MATRIZ-%"),
                            FormularioORM.idFormulario.like("FORM-2025B-%"),
                        )
                    )
                )

                for idx, r in enumerate(data_rows, start=1):
                    # Asignar valores por índice o 'S/D'
                    val = lambda i: clean_val(r[i] if i < len(r) else None)
                    num_id = val(0)
                    nombre_estudiante = val(1)

                    if not nombre_estudiante or nombre_estudiante == "S/D":
                        continue

                    creditos = val(2)
                    horas_raw = val(3)
                    try:
                        horas_val = float(horas_raw) if horas_raw != "S/D" else 96.0
                    except ValueError:
                        horas_val = 96.0

                    tipo_practica = val(4)
                    entidad_receptora = val(5)
                    rep_legal = val(6)
                    tutor_academico_fp = val(7)
                    contacto = val(8)
                    area_dept = val(9)
                    jefe_inmediato = val(10)
                    actividades = val(11)
                    fecha_inicio = val(12)
                    fecha_fin = val(13)
                    periodo = val(14)
                    convalidacion_fp = val(15)
                    tipo_convalidacion_fp = val(16)
                    convenio_proyecto = val(17)
                    gestion = val(18)
                    pagadas = val(19)
                    remuneracion = val(20)
                    carrera = val(21)
                    estado_excel = val(22)
                    documentos_fp = val(23)
                    alerta_fp = val(24)
                    fisicos_elect = val(25)
                    fecha_ingreso_docs = val(26)
                    fecha_val_cpp = val(27)
                    fecha_aprob_cpp = val(28)
                    fecha_reg_sistema = val(29)
                    observacion = val(30)

                    mon_data = monitoreo_dict.get(
                        nombre_estudiante.lower(),
                        {
                            "nombre_estudiante": nombre_estudiante,
                            "periodo": "S/D",
                            "convalidacion": "S/D",
                            "tipo_convalidacion": "S/D",
                            "tutor": "S/D",
                            "fecha_inicio": "S/D",
                            "primer_seguimiento": "S/D",
                            "alerta1": "S/D",
                            "segundo_seguimiento": "S/D",
                            "alerta2": "S/D",
                            "fecha_fin": "S/D",
                            "estado4": "S/D",
                            "fecha_esperado_docs": "S/D",
                            "documentos": "S/D",
                            "alerta_docs": "S/D",
                            "memorando": "S/D",
                            "cumplimiento": "S/D",
                        },
                    )

                    import uuid
                    import hashlib

                    # Identificador determinístico de usuario según su nombre
                    user_hash = hashlib.md5(nombre_estudiante.lower().strip().encode("utf-8")).hexdigest()[:8]
                    user_uid = f"USR-MATRIZ-{user_hash}"
                    unique_suffix = uuid.uuid4().hex[:6].upper()
                    form_id = f"MATRIZ-{datetime.now().strftime('%Y%m%d')}-{unique_suffix}"

                    # Mapeo de estado para workflow
                    est_low = estado_excel.lower()
                    if "final" in est_low or "aprob" in est_low:
                        estado_form = "finalizado"
                    elif "curso" in est_low or "tramit" in est_low:
                        estado_form = "en_revision_secretaria"
                    else:
                        estado_form = "aprobado"

                    # 1. Crear Usuario si no existe
                    stmt_usr = select(UsuarioORM).where(
                        (UsuarioORM.idUsuario == user_uid) |
                        ((UsuarioORM.Nombres + " " + UsuarioORM.Apellidos) == nombre_estudiante)
                    )
                    res_usr = await session.execute(stmt_usr)
                    usr_row = res_usr.scalars().first()
                    if usr_row:
                        user_uid = usr_row.idUsuario
                    else:
                        partes = nombre_estudiante.split(" ", 2)
                        apellidos = partes[0] + (" " + partes[1] if len(partes) > 1 else "")
                        nombres = partes[2] if len(partes) > 2 else "Estudiante"
                        session.add(
                            UsuarioORM(
                                idUsuario=user_uid,
                                Email=f"estudiante.{user_hash}@epn.edu.ec",
                                PasswordHash="matriz_hash",
                                Nombres=nombres,
                                Apellidos=apellidos,
                                Rol="estudiante",
                                Cedula=f"17{int(user_hash, 16) % 100000000:08d}",
                                Carrera=carrera,
                                CreditosAprobados=int(float(creditos)) if creditos.replace('.', '', 1).isdigit() else 100,
                                TutorAcademico=tutor_academico_fp,
                                Facultad="Facultad de Ingeniería de Sistemas",
                                Estado="Activo",
                                EsEliminado=0,
                            )
                        )

                    # 2. JSON Estructurado Fiel con 'S/D' en faltantes
                    datos_payload = {
                        "fp002": {
                            "id_num": num_id,
                            "nombre_estudiante": nombre_estudiante,
                            "creditos_aprobados": creditos,
                            "horas_realizadas": int(horas_val),
                            "tipo_practica": tipo_practica,
                            "entidad_receptora": entidad_receptora,
                            "rep_legal_director": rep_legal,
                            "tutor_academico": tutor_academico_fp,
                            "contacto": contacto,
                            "area_departamento": area_dept,
                            "jefe_inmediato": jefe_inmediato,
                            "actividades": actividades,
                            "fecha_inicio": fecha_inicio,
                            "fecha_fin": fecha_fin,
                            "periodo_academico": periodo,
                            "convalidacion": convalidacion_fp,
                            "tipo_convalidacion": tipo_convalidacion_fp,
                            "convenio_proyecto": convenio_proyecto,
                            "gestion": gestion,
                            "pagadas": pagadas,
                            "remuneracion": remuneracion,
                            "carrera": carrera,
                            "estado": estado_excel,
                            "documentos": documentos_fp,
                            "alerta": alerta_fp,
                            "fisicos_electronicos": fisicos_elect,
                            "fecha_ingreso_docs": fecha_ingreso_docs,
                            "fecha_validacion_cpp": fecha_val_cpp,
                            "fecha_aprobacion_cpp": fecha_aprob_cpp,
                            "fecha_registro_sistema": fecha_reg_sistema,
                            "observacion": observacion,
                        },
                        "monitoreo": mon_data,
                        "origen_carga": "migracion_excel_matriz",
                    }

                    datos_estudiante_payload = {
                        "nombres": nombre_estudiante,
                        "apellidos": "",
                        "cedula": f"172025{idx:04d}",
                        "carrera": carrera,
                        "empresa": entidad_receptora,
                    }

                    # 3. FormularioORM
                    session.add(
                        FormularioORM(
                            idFormulario=form_id,
                            VersionPlantilla="v2025B",
                            Estado=estado_form,
                            idEstudiante=user_uid,
                            TutorAcademicoEpn=tutor_academico_fp,
                            Datos=json.dumps(datos_payload, ensure_ascii=False),
                            HistorialComentarios=json.dumps([{"comentario": observacion, "autor": "Secretaria"}], ensure_ascii=False),
                            DatosEstudiante=json.dumps(datos_estudiante_payload, ensure_ascii=False),
                            FechaCreacion=datetime.now(timezone.utc),
                            FechaModificacion=datetime.now(timezone.utc),
                            idUsuarioCrea="Secretaria (Subir Excel Matriz)",
                            EsEliminado=0,
                            Migrado=1,
                            MigradoDetalle="migracion_excel_matriz",
                        )
                    )

                    # 4. FormularioDetalleORM
                    session.add(
                        FormularioDetalleORM(
                            idFormulario=form_id,
                            idUsuario=user_uid,
                            Tipo=tipo_practica,
                            Empresa=entidad_receptora,
                            TotalHoras=int(horas_val),
                            Estado="Activo",
                            FechaCreacion=datetime.now(timezone.utc),
                            FechaModificacion=datetime.now(timezone.utc),
                            idUsuarioCrea="Secretaria",
                            EsEliminado=0,
                            Migrado=1,
                            MigradoDetalle="migracion_excel_matriz",
                        )
                    )
                    procesados += 1

        return {
            "archivo": filename,
            "hojas_encontradas": sheet_names,
            "hoja_principal_usada": sheet_fp_name,
            "hoja_monitoreo_usada": sheet_mon_name,
            "registros_importados": procesados,
            "columnas_hoja1_mapeadas": len(HOJA1_COLUMNS),
            "columnas_hoja2_mapeadas": len(HOJA2_COLUMNS),
            "estado": "completado_exitosamente",
        }

    async def export_official_matrix(self, forms: list[FormularioHistorico]) -> Path:
        """
        Genera el libro Excel de 3 hojas 100% fiel al formato oficial 2025B.
        """
        wb = openpyxl.Workbook()
        # Eliminar hoja por defecto
        wb.remove(wb.active)

        # ─── 1. Hoja 1: FP002 PRACTICAS (Azul) ───────────────────────────────
        ws1 = wb.create_sheet(title="FP002 PRACTICAS")
        font_header1 = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
        font_data = Font(name="Calibri", size=9)
        align_center = Alignment(horizontal="center", vertical="center", wrap_text=True)
        align_left = Alignment(horizontal="left", vertical="center", wrap_text=True)

        # Encabezados
        for col_idx, col_def in enumerate(HOJA1_COLUMNS, start=1):
            c = ws1.cell(row=1, column=col_idx, value=col_def["label"])
            c.font = font_header1
            c.fill = FILL_HOJA1_HEADER
            c.alignment = align_center
            c.border = BORDER_THIN
            col_letter = get_column_letter(col_idx)
            ws1.column_dimensions[col_letter].width = col_def["width"]

        # Filas de datos Hoja 1
        for row_idx, f in enumerate(forms, start=2):
            datos = f.datos if isinstance(f.datos, dict) else {}
            fp002 = datos.get("fp002", {})

            # Extraer campos de estudiante de forma segura (soporta dict y Pydantic model)
            de_nombres, de_apellidos, de_carrera = "", "", ""
            if f.datos_estudiante:
                if isinstance(f.datos_estudiante, dict):
                    de_nombres = f.datos_estudiante.get("nombres") or ""
                    de_apellidos = f.datos_estudiante.get("apellidos") or ""
                    de_carrera = f.datos_estudiante.get("carrera") or ""
                else:
                    de_nombres = getattr(f.datos_estudiante, "nombres", "") or getattr(f.datos_estudiante, "Nombres", "") or ""
                    de_apellidos = getattr(f.datos_estudiante, "apellidos", "") or getattr(f.datos_estudiante, "Apellidos", "") or ""
                    de_carrera = getattr(f.datos_estudiante, "carrera", "") or getattr(f.datos_estudiante, "Carrera", "") or ""

            full_student_name = f"{de_nombres} {de_apellidos}".strip()

            # Extraer campos con fallback declarativo
            id_num = fp002.get("id_num") or str(row_idx - 1)
            nom_est = fp002.get("nombre_estudiante") or (
                full_student_name if full_student_name else (f.estudiante_identificacion or "S/D")
            )
            cred = fp002.get("creditos_aprobados") or "S/D"
            horas = fp002.get("horas_realizadas") or f.horas or 96
            tipo_p = fp002.get("tipo_practica") or (f.tipo_practica if hasattr(f, "tipo_practica") else "Prácticas Laborales")
            emp = fp002.get("entidad_receptora") or f.empresa or "EPN"
            rep_leg = fp002.get("rep_legal_director") or "S/D"
            tut_acad = fp002.get("tutor_academico") or f.tutor_academico_epn or "S/D"
            contacto = fp002.get("contacto") or "S/D"
            area_dept = fp002.get("area_departamento") or "S/D"
            jefe_inm = fp002.get("jefe_inmediato") or "S/D"
            actividades = fp002.get("actividades") or "S/D"
            fecha_ini = fp002.get("fecha_inicio") or (f.creado_en.strftime("%Y-%m-%d") if f.creado_en else "S/D")
            fecha_fin = fp002.get("fecha_fin") or (f.actualizado_en.strftime("%Y-%m-%d") if f.actualizado_en else "S/D")
            periodo = fp002.get("periodo_academico") or _extract_periodo(f)
            conval = fp002.get("convalidacion") or "No"
            tipo_conval = fp002.get("tipo_convalidacion") or "No aplica"
            convenio = fp002.get("convenio_proyecto") or "S/D"
            gestion = fp002.get("gestion") or "Autogestión"
            pagadas = fp002.get("pagadas") or "No"
            remun = fp002.get("remuneracion") or "S/D"
            carrera = fp002.get("carrera") or (de_carrera if de_carrera else "S/D")
            estado = fp002.get("estado") or (f.estado.value if hasattr(f.estado, "value") else str(f.estado))
            docs = fp002.get("documentos") or "Entregado"
            alerta = fp002.get("alerta") or "Ninguna"
            fis_elec = fp002.get("fisicos_electronicos") or "Electrónico"
            f_ing_doc = fp002.get("fecha_ingreso_docs") or "S/D"
            f_val_cpp = fp002.get("fecha_validacion_cpp") or "S/D"
            f_apr_cpp = fp002.get("fecha_aprobacion_cpp") or "S/D"
            f_reg_sis = fp002.get("fecha_registro_sistema") or "S/D"
            last_comentario = "S/D"
            if f.historial_comentarios and len(f.historial_comentarios) > 0:
                item = f.historial_comentarios[-1]
                if isinstance(item, dict):
                    last_comentario = item.get("comentario") or "S/D"
                else:
                    last_comentario = getattr(item, "comentario", None) or getattr(item, "Comentario", None) or "S/D"

            obs = fp002.get("observacion") or last_comentario

            values_row1 = [
                id_num, nom_est, cred, horas, tipo_p, emp, rep_leg, tut_acad, contacto, area_dept,
                jefe_inm, actividades, fecha_ini, fecha_fin, periodo, conval, tipo_conval, convenio,
                gestion, pagadas, remun, carrera, estado, docs, alerta, fis_elec, f_ing_doc, f_val_cpp,
                f_apr_cpp, f_reg_sis, obs
            ]

            for c_idx, val in enumerate(values_row1, start=1):
                cell = ws1.cell(row=row_idx, column=c_idx, value=val)
                cell.font = font_data
                cell.border = BORDER_THIN
                cell.alignment = align_center if c_idx in (1, 3, 4, 13, 14, 15, 16, 20, 23, 24, 25, 26, 27, 28, 29, 30) else align_left
                if row_idx % 2 == 1:
                    cell.fill = FILL_ZEBRA

        # Activar autofiltros para las 31 columnas de Hoja 1
        ws1.auto_filter.ref = f"A1:AE{max(len(forms) + 1, 2)}"

        # ─── 2. Hoja 2: MONITOREO PRÁCTICAS (Amarillo) ──────────────────────
        ws2 = wb.create_sheet(title="MONITOREO PRÁCTICAS")
        font_header2 = Font(name="Calibri", size=10, bold=True, color="000000")

        for col_idx, col_def in enumerate(HOJA2_COLUMNS, start=1):
            c = ws2.cell(row=1, column=col_idx, value=col_def["label"])
            c.font = font_header2
            c.fill = FILL_HOJA2_HEADER
            c.alignment = align_center
            c.border = BORDER_THIN
            col_letter = get_column_letter(col_idx)
            ws2.column_dimensions[col_letter].width = col_def["width"]

        for row_idx, f in enumerate(forms, start=2):
            datos = f.datos if isinstance(f.datos, dict) else {}
            mon = datos.get("monitoreo", {})
            fp002 = datos.get("fp002", {})

            # Extraer campos de estudiante de forma segura
            de_nombres, de_apellidos = "", ""
            if f.datos_estudiante:
                if isinstance(f.datos_estudiante, dict):
                    de_nombres = f.datos_estudiante.get("nombres") or ""
                    de_apellidos = f.datos_estudiante.get("apellidos") or ""
                else:
                    de_nombres = getattr(f.datos_estudiante, "nombres", "") or getattr(f.datos_estudiante, "Nombres", "") or ""
                    de_apellidos = getattr(f.datos_estudiante, "apellidos", "") or getattr(f.datos_estudiante, "Apellidos", "") or ""

            full_student_name = f"{de_nombres} {de_apellidos}".strip()
            if not full_student_name:
                full_student_name = datos.get("fase_1_registro_estudiante", {}).get("datos_practicante", {}).get("nombres_apellidos", "")

            nom_est = (
                mon.get("nombre_estudiante") or
                fp002.get("nombre_estudiante") or
                (full_student_name if full_student_name else None) or
                f.estudiante_identificacion or
                "S/D"
            )
            periodo = mon.get("periodo") or fp002.get("periodo_academico") or _extract_periodo(f)
            conval = mon.get("convalidacion") or fp002.get("convalidacion") or "NO"
            tipo_conval = mon.get("tipo_convalidacion") or fp002.get("tipo_convalidacion") or "No aplica"
            tutor = mon.get("tutor") or fp002.get("tutor_academico") or f.tutor_academico_epn or "S/D"
            f_ini = mon.get("fecha_inicio") or fp002.get("fecha_inicio") or (f.creado_en.strftime("%Y-%m-%d") if f.creado_en else "S/D")
            p_seg = mon.get("primer_seguimiento") or "Realizada"
            alt1 = mon.get("alerta1") or "Ninguna"
            s_seg = mon.get("segundo_seguimiento") or "Realizada"
            alt2 = mon.get("alerta2") or "Ninguna"
            f_fin = mon.get("fecha_fin") or fp002.get("fecha_fin") or (f.actualizado_en.strftime("%Y-%m-%d") if f.actualizado_en else "S/D")
            est4 = mon.get("estado4") or fp002.get("estado") or (f.estado.value if hasattr(f.estado, "value") else str(f.estado))
            f_esp_docs = mon.get("fecha_esperado_docs") or "S/D"
            docs = mon.get("documentos") or "Entregado"
            alt_docs = mon.get("alerta_docs") or "Ninguna"
            memo = mon.get("memorando") or f"EPN-FISSD-2025-{row_idx:04d}-O"
            cumpl = mon.get("cumplimiento") or "Sí"

            values_row2 = [
                nom_est, periodo, conval, tipo_conval, tutor, f_ini, p_seg, alt1, s_seg, alt2,
                f_fin, est4, f_esp_docs, docs, alt_docs, memo, cumpl
            ]

            for c_idx, val in enumerate(values_row2, start=1):
                cell = ws2.cell(row=row_idx, column=c_idx, value=val)
                cell.font = font_data
                cell.border = BORDER_THIN
                cell.alignment = align_center if c_idx in (2, 3, 6, 8, 10, 11, 12, 13, 15, 17) else align_left
                if row_idx % 2 == 1:
                    cell.fill = FILL_ZEBRA

        # Activar autofiltros para las 17 columnas de Hoja 2
        ws2.auto_filter.ref = f"A1:Q{max(len(forms) + 1, 2)}"

        # ─── 3. Hoja 3: Estadísticas (Verde Institucional — 7 KPIs Comisión) ─────────
        ws3 = wb.create_sheet(title="Estadísticas")
        font_header3 = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
        font_subhead = Font(name="Calibri", size=10, bold=True, color="217346")

        # Título General
        ws3.merge_cells("A1:D1")
        title_cell = ws3["A1"]
        title_cell.value = "CUADRO RESUMEN ESTADÍSTICO - 7 KPIS COMISIÓN DE PRÁCTICAS"
        title_cell.font = Font(name="Calibri", size=12, bold=True, color="FFFFFF")
        title_cell.fill = FILL_HOJA3_HEADER
        title_cell.alignment = align_center

        ws3.column_dimensions["A"].width = 44
        ws3.column_dimensions["B"].width = 18
        ws3.column_dimensions["C"].width = 24
        ws3.column_dimensions["D"].width = 18

        # Calcular los 7 KPIs oficiales de la Comisión
        from app.services.kpi_service import KpiComisionService, _safe_pct

        kpi_svc = KpiComisionService(dgip=None)
        kpis = kpi_svc.compute(forms, semestre="TODOS", modalidad="todos")

        curr_row = 3

        # ── 1. Formalización y Relacionamiento Estratégico ─────────────────────
        form_rows = [
            [
                "Con Convenio / Proyecto",
                kpis["formalizacion"]["formularios_formalizados"],
                f"{kpis['formalizacion']['porcentaje']}%",
            ],
            [
                "Autogestión sin convenio",
                kpis["formalizacion"]["formularios_autogestion"],
                f"{round(max(0.0, 100.0 - kpis['formalizacion']['porcentaje']), 1)}%",
            ],
        ]
        curr_row = self._render_kpi_block(
            ws3,
            start_row=curr_row,
            title="1. Formalización y Relacionamiento Estratégico",
            headers=["Relación Institucional", "Formularios", "Porcentaje"],
            rows=form_rows,
            chart_type="pie",
            font_subhead=font_subhead,
            font_data=font_data,
        )

        # ── 2. Cobertura Institucional (CPP vs Autogestión) ───────────────────
        cpp_count = kpis["cobertura_institucional"]["gestionadas_cpp"]
        total_p = kpis["cobertura_institucional"]["total_practicas"]
        autogest_count = max(0, total_p - cpp_count)
        cob_rows = [
            [
                "Convocatoria CPP",
                cpp_count,
                f"{kpis['cobertura_institucional']['porcentaje']}%",
            ],
            [
                "Autogestión / Otras",
                autogest_count,
                f"{round(max(0.0, 100.0 - kpis['cobertura_institucional']['porcentaje']), 1)}%",
            ],
        ]
        curr_row = self._render_kpi_block(
            ws3,
            start_row=curr_row,
            title="2. Cobertura Institucional (Convocatoria CPP vs Autogestión)",
            headers=["Modelo de Gestión", "Prácticas", "Porcentaje"],
            rows=cob_rows,
            chart_type="pie",
            font_subhead=font_subhead,
            font_data=font_data,
        )

        # ── 3. Sostenibilidad de la Red ───────────────────────────────────────
        sost_multi = kpis["sostenibilidad_red"]["proyectos_multiuso"]
        sost_tot = kpis["sostenibilidad_red"]["total_proyectos_activos"]
        sost_resto = max(0, sost_tot - sost_multi)
        sost_rows = [
            [
                "Proyectos Multiuso (≥2 estudiantes)",
                sost_multi,
                f"{kpis['sostenibilidad_red']['porcentaje']}%",
            ],
            [
                "Resto de Proyectos Activos",
                sost_resto,
                f"{round(max(0.0, 100.0 - kpis['sostenibilidad_red']['porcentaje']), 1)}%",
            ],
        ]
        curr_row = self._render_kpi_block(
            ws3,
            start_row=curr_row,
            title="3. Sostenibilidad de la Red (Proyectos Multiuso)",
            headers=["Categoría de Proyecto", "Cantidad", "Porcentaje"],
            rows=sost_rows,
            chart_type="col",
            y_title="Proyectos",
            font_subhead=font_subhead,
            font_data=font_data,
        )

        # ── 4. Calidad y Pertinencia Académica (Tech Stack) ───────────────────
        tech_list = kpis["pertinencia_academica"]["tech_stack"]
        if tech_list:
            tech_rows = [
                [t["tecnologia"], t["frecuencia"], f"{t['porcentaje']}%"]
                for t in tech_list[:10]
            ]
        else:
            tech_rows = [["Sin tecnologías registradas", 0, "0.0%"]]
        curr_row = self._render_kpi_block(
            ws3,
            start_row=curr_row,
            title="4. Calidad y Pertinencia Académica (Tech Stack y Asignaturas)",
            headers=["Tecnología / Asignatura", "Frecuencia", "Porcentaje"],
            rows=tech_rows,
            chart_type="bar",
            y_title="Frecuencia",
            font_subhead=font_subhead,
            font_data=font_data,
        )

        # ── 5. Eficacia de Culminación del Trámite ─────────────────────────────
        fin_students = kpis["eficacia_culminacion"]["estudiantes_finalizados"]
        matriculados = kpis["eficacia_culminacion"]["alumnos_matriculados"]
        no_fin_students = max(0, matriculados - fin_students)
        efic_rows = [
            [
                "Estudiantes Finalizados",
                fin_students,
                f"{kpis['eficacia_culminacion']['porcentaje']}%",
            ],
            [
                "Pendientes / No Finalizados",
                no_fin_students,
                f"{round(max(0.0, 100.0 - kpis['eficacia_culminacion']['porcentaje']), 1)}%",
            ],
        ]
        curr_row = self._render_kpi_block(
            ws3,
            start_row=curr_row,
            title="5. Eficacia de Culminación del Trámite",
            headers=["Estado", "Estudiantes", "Porcentaje"],
            rows=efic_rows,
            chart_type="pie",
            font_subhead=font_subhead,
            font_data=font_data,
        )

        # ── 6. Eficiencia Operativa del Proceso ───────────────────────────────
        dias_com = kpis["eficiencia_operativa"]["dias_promedio_comision"]
        dias_proc = kpis["eficiencia_operativa"]["dias_promedio_proceso"]
        dias_resto = max(0.0, round(dias_proc - dias_com, 2))
        efi_rows = [
            [
                "Días Comisión (Revisión)",
                dias_com,
                f"{_safe_pct(dias_com, dias_proc)}%",
            ],
            [
                "Resto del Proceso (Estudiante/Tutor)",
                dias_resto,
                f"{_safe_pct(dias_resto, dias_proc)}%",
            ],
        ]
        curr_row = self._render_kpi_block(
            ws3,
            start_row=curr_row,
            title=f"6. Eficiencia Operativa del Proceso (Eficiencia: {kpis['eficiencia_operativa']['porcentaje']}%)",
            headers=["Etapa del Proceso", "Días Promedio", "% del Tiempo"],
            rows=efi_rows,
            chart_type="col",
            y_title="Días",
            font_subhead=font_subhead,
            font_data=font_data,
        )

        # ── 7. Ranking de Partners Estratégicos ───────────────────────────────
        partners = kpis["ranking_partners"]
        if partners:
            partner_rows = [
                [
                    p["empresa"],
                    p["score"],
                    f"{p['pasantias_remuneradas']} rem. / {p['practicas_no_remuneradas']} no rem.",
                ]
                for p in partners[:10]
            ]
        else:
            partner_rows = [["Sin entidades registradas", 0, "0 rem. / 0 no rem."]]
        curr_row = self._render_kpi_block(
            ws3,
            start_row=curr_row,
            title="7. Ranking de Partners Estratégicos (Score: 3×Remuneradas + 1×No Remuneradas)",
            headers=["Entidad Receptora", "Score Ponderado", "Desglose"],
            rows=partner_rows,
            chart_type="bar",
            y_title="Score",
            font_subhead=font_subhead,
            font_data=font_data,
        )

        # Guardar en generated
        self._settings.generated_path.mkdir(parents=True, exist_ok=True)
        out_path = self._settings.generated_path / f"PRACTICAS_MATRIZ_2025B_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
        wb.save(out_path)
        logger.info("Libro Matriz Oficial generado en: %s", out_path)
        return out_path

    async def export_practicas_convenios(
        self,
        forms: list[FormularioHistorico],
        semestre: str | None = None,
    ) -> Path:
        """
        Exportación Comisión EPN — 2 hojas:
          1. Prácticas (estudiantes, horas, modalidad, remuneración, horario/almuerzo)
          2. Convenios (entidades receptoras y detalles institucionales)
        """
        wb = openpyxl.Workbook()
        wb.remove(wb.active)
        font_h = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
        font_d = Font(name="Calibri", size=9)
        align_c = Alignment(horizontal="center", vertical="center", wrap_text=True)
        align_l = Alignment(horizontal="left", vertical="center", wrap_text=True)

        def _semestre_of(f: FormularioHistorico) -> str:
            datos = f.datos if isinstance(f.datos, dict) else {}
            fp = datos.get("fp002") or {}
            return clean_val(fp.get("periodo_academico") or "S/D")

        filtered = forms
        if semestre and semestre.strip() and semestre.upper() != "TODOS":
            sem = semestre.strip().upper()
            filtered = [f for f in forms if _semestre_of(f).upper() == sem]

        # ── Hoja 1: Prácticas ───────────────────────────────────────────────
        ws1 = wb.create_sheet(title="Prácticas")
        cols1 = [
            ("Nombre", 34),
            ("Cédula", 14),
            ("Carrera", 24),
            ("Empresa", 30),
            ("Tipo de Práctica", 22),
            ("Horas Ejecutadas", 14),
            ("Práctica Remunerada", 16),
            ("Valor Mensual Cancelado", 18),
            ("Horario Semanal (neto)", 28),
            ("Almuerzo", 28),
            ("Periodo Académico", 14),
            ("Estado", 14),
        ]
        for i, (label, width) in enumerate(cols1, start=1):
            c = ws1.cell(row=1, column=i, value=label)
            c.font = font_h
            c.fill = FILL_HOJA1_HEADER
            c.alignment = align_c
            c.border = BORDER_THIN
            ws1.column_dimensions[get_column_letter(i)].width = width

        for row_idx, f in enumerate(filtered, start=2):
            datos = f.datos if isinstance(f.datos, dict) else {}
            fp = datos.get("fp002") or {}
            fase1 = datos.get("fase_1_registro_estudiante") or {}
            fase2 = datos.get("fase_2_entidad_receptora") or {}
            act = fase2.get("actividades_realizadas") or {}
            pract = fase1.get("datos_practicante") or {}
            info = fase1.get("informacion_practicas") or {}

            de_n, de_a, de_c = "", "", ""
            if f.datos_estudiante:
                if isinstance(f.datos_estudiante, dict):
                    de_n = f.datos_estudiante.get("nombres") or ""
                    de_a = f.datos_estudiante.get("apellidos") or ""
                    de_c = f.datos_estudiante.get("cedula") or ""
                else:
                    de_n = getattr(f.datos_estudiante, "nombres", "") or ""
                    de_a = getattr(f.datos_estudiante, "apellidos", "") or ""
                    de_c = getattr(f.datos_estudiante, "cedula", "") or ""

            nombre = (
                fp.get("nombre_estudiante")
                or f"{de_n} {de_a}".strip()
                or pract.get("nombres_apellidos")
                or "S/D"
            )
            cedula = (
                de_c
                or pract.get("numero_identificacion")
                or f.estudiante_identificacion
                or "S/D"
            )
            carrera = fp.get("carrera") or (getattr(f.datos_estudiante, "carrera", None) if f.datos_estudiante and not isinstance(f.datos_estudiante, dict) else None) or (f.datos_estudiante.get("carrera") if isinstance(f.datos_estudiante, dict) else None) or "S/D"
            empresa = fp.get("entidad_receptora") or f.empresa or fase1.get("entidad_receptora", {}).get("razon_social") or "S/D"
            tipo = fp.get("tipo_practica") or info.get("tipo_practica") or "S/D"
            horas = fp.get("horas_realizadas") or act.get("numero_total_horas_practicas") or f.horas or 0

            rem_bool = act.get("practica_remunerada")
            if rem_bool is None:
                rem_bool = (act.get("pasantia_pagada") or {}).get("es_pagada")
            rem_label = "Sí" if rem_bool is True else ("No" if rem_bool is False else clean_val(fp.get("pagadas")))
            valor = act.get("valor_mensual_cancelado")
            if valor is None:
                valor = (act.get("pasantia_pagada") or {}).get("valor_mensual")
            if valor is None:
                valor = fp.get("remuneracion")

            horario = act.get("horario_semanal") or {}
            resumen_h, resumen_a = [], []
            for dia in ("lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"):
                franjas = horario.get(dia) or []
                if not franjas:
                    continue
                fr0 = franjas[0] if isinstance(franjas, list) else franjas
                if not isinstance(fr0, dict):
                    continue
                ini, fin = fr0.get("inicio") or "", fr0.get("fin") or ""
                if ini and fin:
                    resumen_h.append(f"{dia[:3]} {ini}-{fin}")
                ai, af = fr0.get("almuerzo_inicio") or "", fr0.get("almuerzo_fin") or ""
                if ai and af:
                    resumen_a.append(f"{dia[:3]} {ai}-{af}")

            considera_alm = act.get("considera_hora_almuerzo")
            horas_alm = act.get("horas_almuerzo")
            if considera_alm in (True, "Sí", "Si", "sí", "si", "SI", "SÍ"):
                resumen_a = [f"Sí — {horas_alm} h" if horas_alm not in (None, "") else "Sí"]
            elif considera_alm in (False, "No", "NO", "no"):
                resumen_a = ["No"]

            estado = fp.get("estado") or (
                f.estado.value if hasattr(f.estado, "value") else str(f.estado)
            )
            values = [
                nombre,
                cedula,
                carrera,
                empresa,
                tipo,
                horas,
                rem_label,
                valor if valor not in (None, "") else "S/D",
                "; ".join(resumen_h) or "S/D",
                "; ".join(resumen_a) or "S/D",
                _semestre_of(f),
                estado,
            ]
            for c_idx, val in enumerate(values, start=1):
                cell = ws1.cell(row=row_idx, column=c_idx, value=clean_val(val) if c_idx != 6 else val)
                cell.font = font_d
                cell.border = BORDER_THIN
                cell.alignment = align_c if c_idx in (2, 6, 7, 11, 12) else align_l

        ws1.auto_filter.ref = f"A1:L{max(len(filtered) + 1, 2)}"

        # ── Hoja 2: Convenios ───────────────────────────────────────────────
        ws2 = wb.create_sheet(title="Convenios")
        cols2 = [
            ("Entidad Receptora", 32),
            ("RUC", 14),
            ("Representante / Responsable", 30),
            ("Tipo Relación", 22),
            ("Código Convenio/Proyecto", 22),
            ("Título Convenio/Proyecto", 36),
            ("Ciudad", 16),
            ("Correo", 26),
            ("Teléfono", 14),
            ("N° Estudiantes (semestre)", 16),
        ]
        for i, (label, width) in enumerate(cols2, start=1):
            c = ws2.cell(row=1, column=i, value=label)
            c.font = font_h
            c.fill = FILL_HOJA3_HEADER
            c.alignment = align_c
            c.border = BORDER_THIN
            ws2.column_dimensions[get_column_letter(i)].width = width

        convenio_map: dict[str, dict[str, Any]] = {}
        for f in filtered:
            datos = f.datos if isinstance(f.datos, dict) else {}
            fp = datos.get("fp002") or {}
            fase1 = datos.get("fase_1_registro_estudiante") or {}
            ent = fase1.get("entidad_receptora") or {}
            rel = (fase1.get("informacion_practicas") or {}).get("relacion_institucional") or {}
            empresa = clean_val(
                fp.get("entidad_receptora")
                or f.empresa
                or ent.get("razon_social")
            )
            key = empresa.upper()
            if key not in convenio_map:
                convenio_map[key] = {
                    "empresa": empresa,
                    "ruc": clean_val(ent.get("ruc")),
                    "rep": clean_val(
                        fp.get("rep_legal_director") or ent.get("responsable_nombre")
                    ),
                    "tipo_rel": clean_val(rel.get("tipo") or "CONVENIO"),
                    "codigo": clean_val(
                        rel.get("codigo")
                        or rel.get("proyecto_investigacion_codigo")
                        or rel.get("proyecto_vinculacion_codigo")
                        or fp.get("convenio_proyecto")
                    ),
                    "titulo": clean_val(
                        rel.get("titulo")
                        or rel.get("proyecto_investigacion_titulo")
                        or rel.get("proyecto_vinculacion_titulo")
                        or fp.get("convenio_proyecto")
                    ),
                    "ciudad": clean_val(ent.get("ciudad")),
                    "correo": clean_val(ent.get("correo_electronico")),
                    "telefono": clean_val(ent.get("telefono") or ent.get("celular")),
                    "count": 0,
                }
            convenio_map[key]["count"] += 1

        for row_idx, item in enumerate(convenio_map.values(), start=2):
            values = [
                item["empresa"],
                item["ruc"],
                item["rep"],
                item["tipo_rel"],
                item["codigo"],
                item["titulo"],
                item["ciudad"],
                item["correo"],
                item["telefono"],
                item["count"],
            ]
            for c_idx, val in enumerate(values, start=1):
                cell = ws2.cell(row=row_idx, column=c_idx, value=val)
                cell.font = font_d
                cell.border = BORDER_THIN
                cell.alignment = align_c if c_idx in (2, 10) else align_l

        ws2.auto_filter.ref = f"A1:J{max(len(convenio_map) + 1, 2)}"

        self._settings.generated_path.mkdir(parents=True, exist_ok=True)
        out_path = (
            self._settings.generated_path
            / f"COMISION_PRACTICAS_CONVENIOS_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
        )
        wb.save(out_path)
        logger.info("Libro Prácticas/Convenios generado: %s", out_path)
        return out_path

    def _render_kpi_block(
        self,
        ws: openpyxl.worksheet.worksheet.Worksheet,
        start_row: int,
        title: str,
        headers: list[str],
        rows: list[list[Any]],
        chart_type: str | None = "pie",
        chart_title: str | None = None,
        y_title: str = "Cantidad",
        font_subhead: Font | None = None,
        font_data: Font | None = None,
    ) -> int:
        from openpyxl.chart import BarChart, PieChart, Reference

        fill_sub_header = PatternFill("solid", fgColor="E2EFDA")
        font_tbl_head = Font(name="Calibri", size=9, bold=True, color="217346")

        # Título del Bloque KPI
        title_cell = ws.cell(row=start_row, column=1, value=title)
        title_cell.font = font_subhead or Font(name="Calibri", size=10, bold=True, color="217346")

        # Encabezados de la tabla
        header_row = start_row + 1
        for col_idx, h_text in enumerate(headers, start=1):
            c = ws.cell(row=header_row, column=col_idx, value=h_text)
            c.font = font_tbl_head
            c.fill = fill_sub_header
            c.border = BORDER_THIN
            c.alignment = Alignment(horizontal="center", vertical="center")

        # Filas de datos
        data_start_row = header_row + 1
        current_row = data_start_row
        for r_data in rows:
            for col_idx, val in enumerate(r_data, start=1):
                cell = ws.cell(row=current_row, column=col_idx, value=val)
                cell.font = font_data or Font(name="Calibri", size=9)
                cell.border = BORDER_THIN
                cell.alignment = Alignment(
                    horizontal="left" if col_idx == 1 else "center",
                    vertical="center",
                )
            current_row += 1

        data_end_row = current_row - 1

        # Generar gráfico openpyxl si aplica
        if chart_type and data_end_row >= data_start_row:
            labels_ref = Reference(ws, min_col=1, min_row=data_start_row, max_row=data_end_row)
            data_ref = Reference(ws, min_col=2, min_row=header_row, max_row=data_end_row)

            clean_title = (chart_title or title).split("(")[0].strip()

            if chart_type == "pie":
                chart = PieChart()
                chart.title = clean_title
                chart.width = 14
                chart.height = 7.5
                chart.add_data(data_ref, titles_from_data=True)
                chart.set_categories(labels_ref)
                ws.add_chart(chart, f"E{start_row}")
            elif chart_type in ("bar", "col"):
                chart = BarChart()
                chart.type = "bar" if chart_type == "bar" else "col"
                chart.style = 10
                chart.title = clean_title
                if chart_type == "col":
                    chart.y_axis.title = y_title
                else:
                    chart.x_axis.title = y_title
                chart.legend = None
                chart.width = 15
                chart.height = 8.0
                chart.add_data(data_ref, titles_from_data=True)
                chart.set_categories(labels_ref)
                ws.add_chart(chart, f"E{start_row}")

        # Retornar siguiente fila libre dejando espacio vertical para el gráfico
        return max(current_row + 2, start_row + 16)
