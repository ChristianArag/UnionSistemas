"""Smoke tests for path utils and Excel generation."""

from __future__ import annotations

import json
from pathlib import Path

from app.core.config import Settings
from app.domain.models import ConfigPlantilla
from app.services.excel_generator import ExcelGeneratorService
from app.services.path_utils import get_by_path, set_by_path


def test_get_and_set_by_path() -> None:
    data: dict = {}
    set_by_path(data, "fase_1.entidad.ruc", "1790012345001")
    assert get_by_path(data, "fase_1.entidad.ruc") == "1790012345001"
    assert get_by_path(data, "fase_1.missing") is None


def test_excel_generation_from_local_config(tmp_path: Path, plantilla_json: Path) -> None:
    raw = json.loads(plantilla_json.read_text(encoding="utf-8"))
    config = ConfigPlantilla.model_validate(raw)

    settings = Settings(
        templates_dir=str(tmp_path / "templates"),
        generated_dir=str(tmp_path / "generated"),
        use_local_config=True,
        local_config_path=str(plantilla_json),
    )
    service = ExcelGeneratorService(settings)

    datos = {
        "metadatos_formulario": {
            "facultad": "FIEE",
            "carrera": "Software",
            "modalidad": "Presencial",
        },
        "fase_1_registro_estudiante": {
            "entidad_receptora": {
                "razon_social": "Empresa Demo S.A.",
                "ruc": "1790012345001",
            }
        },
    }

    output = service.generate(config, datos)
    assert output.exists()
    assert output.suffix == ".xlsx"
    assert output.stat().st_size > 0


def test_excel_generation_with_seguimiento_and_merged_cells(
    tmp_path: Path, plantilla_json: Path
) -> None:
    raw = json.loads(plantilla_json.read_text(encoding="utf-8"))
    config = ConfigPlantilla.model_validate(raw)

    settings = Settings(
        templates_dir=str(tmp_path / "templates"),
        generated_dir=str(tmp_path / "generated"),
        use_local_config=True,
        local_config_path=str(plantilla_json),
    )
    service = ExcelGeneratorService(settings)

    datos = {
        "fase_3_tutor_academico": {
            "seguimiento_y_evaluacion": {
                "registro_actividades_seguimiento": [
                    {
                        "actividad": "Reunión de seguimiento 1",
                        "fecha": "2026-07-01",
                        "resultados_obtenidos": "Avance de 25%",
                    },
                    {
                        "actividad": "Reunión de seguimiento 2",
                        "fecha": "2026-07-15",
                        "resultados_obtenidos": "Avance de 50%",
                    },
                ]
            }
        }
    }

    output = service.generate(config, datos)
    assert output.exists()
    assert output.suffix == ".xlsx"
    assert output.stat().st_size > 0

