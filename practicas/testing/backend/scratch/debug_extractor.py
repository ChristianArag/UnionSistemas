import json
from pathlib import Path
from app.services.pdf_extractor import PdfExtractorService

pdf_path = Path("d:/epn-informes-laborales/F_AA_119_SC ALAVA GOMEZ KLEYTON LEANDRO-(ej Servicio Comunitario).pdf")
with open(pdf_path, "rb") as f:
    pdf_bytes = f.read()

res = PdfExtractorService.extract_from_bytes(pdf_bytes)

print("=== EXTRACTED RESULT ===")
print("Estudiante:", res["datos_estudiante"])
print("Tipo Práctica:", res["tipo_practica"])
print("Horas:", res["horas"])
print("Empresa:", res["empresa"])
print("Tutor:", res["tutor_academico_epn"])
print("PDF Hash:", res["pdf_hash"])
print("PDF Base64 Length:", len(res["pdf_base64"]))
print("\nJSON Data sample:")
print(json.dumps(res["datos"], indent=2, ensure_ascii=False))
