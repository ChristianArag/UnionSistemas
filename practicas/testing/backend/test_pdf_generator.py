"""Smoke: PdfGeneratorService elige LibreOffice si está disponible."""

from __future__ import annotations

from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest

from app.services.pdf_generator import PdfGeneratorService


def test_find_soffice_respects_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    fake = tmp_path / "soffice"
    fake.write_text("", encoding="utf-8")
    monkeypatch.setenv("LIBREOFFICE_PATH", str(fake))
    assert PdfGeneratorService._find_soffice() == str(fake)


def test_xlsx_to_pdf_uses_libreoffice_when_present(tmp_path: Path) -> None:
    xlsx = tmp_path / "form.xlsx"
    xlsx.write_bytes(b"PK")  # minimal placeholder
    pdf = tmp_path / "form.pdf"

    def fake_run(cmd, **kwargs):  # type: ignore[no-untyped-def]
        out = Path(cmd[cmd.index("--outdir") + 1]) / "form.pdf"
        out.write_bytes(b"%PDF-1.4")
        return MagicMock(returncode=0, stdout="ok", stderr="")

    with (
        patch.object(PdfGeneratorService, "_find_soffice", return_value="/usr/bin/soffice"),
        patch("app.services.pdf_generator.subprocess.run", side_effect=fake_run),
    ):
        PdfGeneratorService._xlsx_to_pdf(xlsx, pdf)

    assert pdf.exists()
    assert pdf.read_bytes().startswith(b"%PDF")
