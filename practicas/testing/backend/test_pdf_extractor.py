from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_extraer_pdf_endpoint(pdf_sample: Path):
    with open(pdf_sample, "rb") as f:
        files = {"file": ("informe.pdf", f, "application/pdf")}
        response = client.post("/api/v1/formularios/extraer-pdf", files=files)

    assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
    data = response.json()

    assert "datos" in data
    assert "datos_estudiante" in data
    assert data["datos_estudiante"]["cedula"] == "1751555382"
    assert data["tipo_practica"] == "SERVICIO COMUNITARIO"
    assert data["horas"] == 96
    assert "pdf_hash" in data
    assert "pdf_base64" in data
