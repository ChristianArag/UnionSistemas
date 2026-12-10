"""Rutas y fixtures compartidas por los tests del backend.

Los tests viven fuera de `backend/`, por lo que ninguna ruta se calcula a partir
de la posicion del test. Todo se ancla aqui, en la raiz del monorepo.
"""

from __future__ import annotations

from pathlib import Path

import pytest

MONOREPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_ROOT = MONOREPO_ROOT / "backend"
SHARED_CONFIG_DIR = MONOREPO_ROOT / "shared" / "config"
PLANTILLA_JSON = SHARED_CONFIG_DIR / "plantilla_F_AA_119_v4.json"
SAMPLES_DIR = MONOREPO_ROOT / "ProjectArtifacts" / "TestCases" / "samples"
PDF_SAMPLE = SAMPLES_DIR / "F_AA_119_SC ALAVA GOMEZ KLEYTON LEANDRO-(ej Servicio Comunitario).pdf"


@pytest.fixture(scope="session")
def monorepo_root() -> Path:
    return MONOREPO_ROOT


@pytest.fixture(scope="session")
def plantilla_json() -> Path:
    if not PLANTILLA_JSON.exists():
        pytest.skip(f"No se encontro la plantilla JSON en {PLANTILLA_JSON}")
    return PLANTILLA_JSON


@pytest.fixture(scope="session")
def pdf_sample() -> Path:
    if not PDF_SAMPLE.exists():
        pytest.skip(f"No se encontro el PDF de muestra en {PDF_SAMPLE}")
    return PDF_SAMPLE
