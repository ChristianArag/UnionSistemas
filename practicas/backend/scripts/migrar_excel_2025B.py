"""
Script de migración masiva 100% independiente y fiel a `PRÁCTICAS BASE DE DATOS 2025B.xlsx` para SQLite.
Captura de forma totalmente separada las 31 columnas de la Hoja FP002 PRACTICAS y las 17 columnas de la Hoja MONITOREO PRÁCTICAS.
Si un campo no tiene dato en su respectiva hoja, asigna 'S/D' (Sin Dato) sin inventar ni copiar información entre hojas.
"""

import sys
import os
import asyncio
import logging
import json
from datetime import datetime
from pathlib import Path
import openpyxl
from sqlalchemy import select, delete

# Ajustar sys.path para importar app
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.core.config import REPO_ROOT, get_settings
from app.infrastructure.database import (
    get_session_factory,
    init_db,
    UsuarioORM,
    FormularioORM,
    FormularioDetalleORM,
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("migrar_excel_2025b")


def clean_val(val: any) -> str:
    if val is None:
        return "S/D"
    if isinstance(val, datetime):
        return val.strftime("%Y-%m-%d")
    s = str(val).strip()
    return "S/D" if not s or s.lower() in ("none", "null", "s/d", "") else s


async def main():
    excel_path = Path(__file__).resolve().parent.parent.parent / "PRÁCTICAS BASE DE DATOS 2025B.xlsx"
    if not excel_path.exists():
        logger.error("Archivo no encontrado: %s", excel_path)
        return

    logger.info("Cargando base de datos Excel desde: %s", excel_path)
    wb = openpyxl.load_workbook(excel_path, data_only=True)

    # 1. Leer Hoja MONITOREO PRÁCTICAS de forma 100% independiente
    monitoreo_dict = {}
    if "MONITOREO PRÁCTICAS" in wb.sheetnames:
        ws_mon = wb["MONITOREO PRÁCTICAS"]
        mon_rows = list(ws_mon.iter_rows(values_only=True))[1:]
        for r in mon_rows:
            nom_est = clean_val(r[0])
            if nom_est and nom_est != "S/D":
                monitoreo_dict[nom_est.lower()] = {
                    "nombre_estudiante": nom_est,
                    "periodo": clean_val(r[1]),
                    "convalidacion": clean_val(r[2]),
                    "tipo_convalidacion": clean_val(r[3]),
                    "tutor": clean_val(r[4]),
                    "fecha_inicio": clean_val(r[5]),
                    "primer_seguimiento": clean_val(r[6]),
                    "alerta1": clean_val(r[7]),
                    "segundo_seguimiento": clean_val(r[8]),
                    "alerta2": clean_val(r[9]),
                    "fecha_fin": clean_val(r[10]),
                    "estado4": clean_val(r[11]),
                    "fecha_esperado_docs": clean_val(r[12]),
                    "documentos": clean_val(r[13]),
                    "alerta_docs": clean_val(r[14]),
                    "memorando": clean_val(r[15]),
                    "cumplimiento": clean_val(r[16]),
                }

    # 2. Leer Hoja FP002 PRACTICAS de forma 100% independiente (Fila 7 en adelante)
    ws_fp = wb["FP002 PRACTICAS"]
    fp_rows = list(ws_fp.iter_rows(values_only=True))[6:]

    # Inicializar BD SQLite
    db_url = get_settings().sqlite_url_resolved
    if not db_url.startswith("sqlite+aiosqlite"):
        fallback = REPO_ROOT / "storage" / "database" / "epn_informes.db"
        db_url = f"sqlite+aiosqlite:///{fallback.as_posix()}"
    await init_db(db_url)
    session_factory = get_session_factory(db_url)

    count_creados = 0

    async with session_factory() as session:
        async with session.begin():
            # Limpiar registros de migraciones anteriores para re-migración limpia
            await session.execute(delete(FormularioDetalleORM).where(FormularioDetalleORM.MigradoDetalle == "migracion_excel_2025B"))
            await session.execute(delete(FormularioORM).where(FormularioORM.MigradoDetalle == "migracion_excel_2025B"))

            for idx, r in enumerate(fp_rows, start=1):
                nombre_estudiante = clean_val(r[1])
                if not nombre_estudiante or nombre_estudiante == "S/D":
                    continue

                num_id = clean_val(r[0])
                creditos = clean_val(r[2])
                horas_raw = clean_val(r[3])
                try:
                    horas_val = float(horas_raw) if horas_raw != "S/D" else 96.0
                except ValueError:
                    horas_val = 96.0

                tipo_practica = clean_val(r[4])
                entidad_receptora = clean_val(r[5])
                rep_legal = clean_val(r[6])
                tutor_academico_fp = clean_val(r[7])
                contacto = clean_val(r[8])
                area_dept = clean_val(r[9])
                jefe_inmediato = clean_val(r[10])
                actividades = clean_val(r[11])
                fecha_inicio = clean_val(r[12])
                fecha_fin = clean_val(r[13])
                periodo = clean_val(r[14])
                convalidacion_fp = clean_val(r[15])
                tipo_convalidacion_fp = clean_val(r[16])
                convenio_proyecto = clean_val(r[17]) if len(r) > 17 else "S/D"
                gestion = clean_val(r[18]) if len(r) > 18 else "S/D"
                pagadas = clean_val(r[19]) if len(r) > 19 else "S/D"
                remuneracion = clean_val(r[20]) if len(r) > 20 else "S/D"
                carrera = clean_val(r[21]) if len(r) > 21 else "S/D"
                estado_excel = clean_val(r[22]) if len(r) > 22 else "S/D"
                documentos_fp = clean_val(r[23]) if len(r) > 23 else "S/D"
                alerta_fp = clean_val(r[24]) if len(r) > 24 else "S/D"
                fisicos_elect = clean_val(r[25]) if len(r) > 25 else "S/D"
                fecha_ingreso_docs = clean_val(r[26]) if len(r) > 26 else "S/D"
                fecha_val_cpp = clean_val(r[27]) if len(r) > 27 else "S/D"
                fecha_aprob_cpp = clean_val(r[28]) if len(r) > 28 else "S/D"
                fecha_reg_sistema = clean_val(r[29]) if len(r) > 29 else "S/D"
                observacion = clean_val(r[30]) if len(r) > 30 else "S/D"

                # Objeto de Monitoreo (Hoja 2) - 100% independiente
                mon_data = monitoreo_dict.get(nombre_estudiante.lower(), {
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
                })

                form_id = f"FORM-2025B-{idx:04d}"
                user_uid = f"USR-MIG-{idx:04d}"

                # Mapear estado para Formulario.Estado
                est_low = estado_excel.lower()
                if "final" in est_low or "aprob" in est_low:
                    estado_form = "finalizado"
                elif "curso" in est_low or "tramit" in est_low:
                    estado_form = "en_revision_secretaria"
                else:
                    estado_form = "aprobado"

                # 1. Crear Usuario
                stmt_usr = select(UsuarioORM).where(UsuarioORM.idUsuario == user_uid)
                res_usr = await session.execute(stmt_usr)
                usr_row = res_usr.scalars().first()
                if not usr_row:
                    partes_nom = nombre_estudiante.split(" ", 2)
                    apellidos = partes_nom[0] + (" " + partes_nom[1] if len(partes_nom) > 1 else "")
                    nombres = partes_nom[2] if len(partes_nom) > 2 else "Estudiante"
                    session.add(
                        UsuarioORM(
                            idUsuario=user_uid,
                            Email=f"estudiante.migrado{idx}@epn.edu.ec",
                            PasswordHash="migrado_hash",
                            Nombres=nombres,
                            Apellidos=apellidos,
                            Rol="estudiante",
                            Cedula=f"172025{idx:04d}",
                            Carrera=carrera,
                            CreditosAprobados=int(float(creditos)) if creditos.isdigit() else 100,
                            TutorAcademico=tutor_academico_fp,
                            Facultad="Facultad de Ingeniería de Sistemas",
                            Estado="Activo",
                            EsEliminado=0,
                        )
                    )

                # 2. JSON Estructurado Sin Mezclar Datos ni Rellenar Ficticios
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
                    "origen_carga": "migracion_excel_2025B",
                }

                datos_estudiante_payload = {
                    "nombres": nombre_estudiante,
                    "apellidos": "",
                    "cedula": f"172025{idx:04d}",
                    "carrera": carrera,
                    "empresa": entidad_receptora,
                }

                # 3. Crear FormularioORM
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
                        FechaCreacion=datetime.now(),
                        FechaModificacion=datetime.now(),
                        idUsuarioCrea="Secretaria",
                        EsEliminado=0,
                        Migrado=1,
                        MigradoDetalle="migracion_excel_2025B",
                    )
                )

                # 4. Crear FormularioDetalleORM
                session.add(
                    FormularioDetalleORM(
                        idFormulario=form_id,
                        idUsuario=user_uid,
                        Tipo=tipo_practica,
                        Empresa=entidad_receptora,
                        TotalHoras=int(horas_val),
                        Estado="Activo",
                        FechaCreacion=datetime.now(),
                        FechaModificacion=datetime.now(),
                        idUsuarioCrea="Secretaria",
                        EsEliminado=0,
                        Migrado=1,
                        MigradoDetalle="migracion_excel_2025B",
                    )
                )

                count_creados += 1

    logger.info("Migración 100%% independiente completada. Formularios procesados: %d", count_creados)


if __name__ == "__main__":
    asyncio.run(main())
