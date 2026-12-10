"""Tests Hito 3 — solicitudes semanales + export Prácticas/Convenios."""

from __future__ import annotations

from datetime import datetime, timezone

import openpyxl
import pytest

from app.core.config import Settings
from app.domain.models import FormularioHistorico
from app.services.excel_matrix_service import ExcelMatrixService
from app.services.reportes_service import build_solicitudes_semanales


def _sample_form() -> FormularioHistorico:
    return FormularioHistorico(
        version_plantilla="F_AA_119_v4",
        estado="borrador",
        datos={
            "fp002": {
                "periodo_academico": "2025B",
                "tipo_practica": "LABORAL",
                "nombre_estudiante": "Ana Test",
            },
            "fase_1_registro_estudiante": {
                "datos_practicante": {
                    "nombres_apellidos": "Ana Test",
                    "numero_identificacion": "1712345678",
                },
                "entidad_receptora": {
                    "razon_social": "ACME Corp",
                    "ruc": "1790000000001",
                    "responsable_nombre": "Juan Pérez",
                },
                "informacion_practicas": {"tipo_practica": "LABORAL"},
            },
            "fase_2_entidad_receptora": {
                "actividades_realizadas": {
                    "considera_hora_almuerzo": True,
                    "horas_almuerzo": 1,
                    "practica_remunerada": True,
                    "valor_mensual_cancelado": 400,
                    "numero_total_horas_practicas": 96,
                    "horario_semanal": {
                        "lunes": [
                            {
                                "inicio": "08:00",
                                "fin": "17:00",
                            }
                        ]
                    },
                }
            },
        },
        creado_en=datetime(2026, 3, 10, tzinfo=timezone.utc),
    )


def test_solicitudes_semanales_listado_actas() -> None:
    result = build_solicitudes_semanales([_sample_form()], semestre="2025B")
    assert result["total_solicitudes"] == 1
    row = result["listado_actas"][0]
    assert row["nombre"] == "Ana Test"
    assert row["cedula"] == "1712345678"
    assert row["empresa"] == "ACME Corp"
    assert "LABORAL" in row["tipo_practica"].upper()


@pytest.mark.asyncio
async def test_export_practicas_convenios_two_sheets(tmp_path) -> None:
    settings = Settings(generated_dir=str(tmp_path))
    svc = ExcelMatrixService(settings)
    path = await svc.export_practicas_convenios([_sample_form()], semestre="2025B")
    wb = openpyxl.load_workbook(path)
    assert wb.sheetnames == ["Prácticas", "Convenios"]
    assert wb["Prácticas"]["A1"].value == "Nombre"
    assert wb["Convenios"]["A1"].value == "Entidad Receptora"
