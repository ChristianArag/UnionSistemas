"""Pruebas unitarias para ExcelMatrixService (Importación con 'S/D' y Exportación 3 Hojas)."""

from __future__ import annotations

import io
from pathlib import Path

import openpyxl
import pytest

from app.core.config import Settings
from app.domain.models import EstadoFormulario, FormularioHistorico
from app.services.excel_matrix_service import ExcelMatrixService


@pytest.mark.asyncio
async def test_excel_matrix_export_and_import(tmp_path: Path) -> None:
    db_file = tmp_path / "test_epn.db"
    settings = Settings(
        sqlite_url=f"sqlite+aiosqlite:///{db_file}",
        generated_dir=str(tmp_path / "generated"),
        use_sqlite=True,
    )
    from app.infrastructure.database import init_db
    await init_db(f"sqlite+aiosqlite:///{db_file}")

    service = ExcelMatrixService(settings)

    # 1. Crear formularios de prueba
    forms = [
        FormularioHistorico(
            id="FORM-TEST-001",
            version_plantilla="v2025B",
            estado=EstadoFormulario.FINALIZADO,
            estudiante_id="USR-001",
            estudiante_identificacion="1720000001",
            empresa="TECH SOLUTIONS S.A.",
            horas=96,
            tutor_academico_epn="CARLOS ANDRADE",
            datos_estudiante={"nombres": "JUAN PEREZ", "carrera": "Software"},
            datos={
                "fp002": {
                    "id_num": "1",
                    "nombre_estudiante": "JUAN PEREZ",
                    "horas_realizadas": 96,
                    "tipo_practica": "Prácticas Laborales",
                    "entidad_receptora": "TECH SOLUTIONS S.A.",
                    "tutor_academico": "CARLOS ANDRADE",
                    "carrera": "Software",
                    "gestion": "Autogestión",
                },
                "monitoreo": {
                    "nombre_estudiante": "JUAN PEREZ",
                    "primer_seguimiento": "Realizada",
                    "memorando": "MEMO-001",
                },
            },
        )
    ]

    # 2. Exportar
    out_file = await service.export_official_matrix(forms)
    assert out_file.exists()
    assert out_file.suffix == ".xlsx"

    # Verificar que tiene 3 hojas
    wb = openpyxl.load_workbook(out_file)
    assert "FP002 PRACTICAS" in wb.sheetnames
    assert "MONITOREO PRÁCTICAS" in wb.sheetnames
    assert "Estadísticas" in wb.sheetnames

    # Verificar que Hoja 3 tiene los 7 KPIs y sus 7 gráficos correspondientes
    ws3 = wb["Estadísticas"]
    assert "7 KPIS COMISIÓN" in str(ws3["A1"].value)
    assert len(ws3._charts) == 7

    # 3. Re-importar el Excel exportado
    content = out_file.read_bytes()
    res = await service.inspect_and_import(content, "test_matriz.xlsx")
    assert res["registros_importados"] >= 1
    assert res["columnas_hoja1_mapeadas"] == 31
    assert res["columnas_hoja2_mapeadas"] == 17
