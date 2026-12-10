import json
from pathlib import Path
from app.services.excel_generator import ExcelGeneratorService
from app.services.pdf_generator import PdfGeneratorService
from app.core.config import Settings
from app.domain.models import ConfigPlantilla

# Load plantilla config
plantilla_path = Path("shared/config/plantilla_F_AA_119_v4.json")
if not plantilla_path.exists():
    plantilla_path = Path("../shared/config/plantilla_F_AA_119_v4.json")

with open(plantilla_path, encoding="utf-8") as f:
    config_dict = json.load(f)

config = ConfigPlantilla(**config_dict)
settings = Settings()
excel_service = ExcelGeneratorService(settings)

# Sample datos with 3 activities in registro_actividades_seguimiento
datos = {
    "fase_3_tutor_academico": {
        "seguimiento_y_evaluacion": {
            "registro_actividades_seguimiento": [
                {
                    "actividad": "Primer contacto con el estudiante",
                    "fecha": "20/8/2025",
                    "resultados_obtenidos": "Establecimiento de la información inicial."
                },
                {
                    "actividad": "Establecer contacto con la entidad",
                    "fecha": "22/8/2025",
                    "resultados_obtenidos": "Validación de actividades."
                },
                {
                    "actividad": "Revisión final del informe",
                    "fecha": "17/9/2025",
                    "resultados_obtenidos": "Revisión completa de documentación."
                }
            ]
        }
    }
}

xlsx_path = excel_service.generate(config, datos)
print("Generated Excel:", xlsx_path)

from openpyxl import load_workbook
wb = load_workbook(xlsx_path)
ws = wb["FORMULARIO"] if "FORMULARIO" in wb.sheetnames else wb.active

print("Row 81 (Index 0): A81=", ws["A81"].value, "| D81=", ws["D81"].value, "| F81=", ws["F81"].value)
print("Row 82 (Index 1): A82=", ws["A82"].value, "| D82=", ws["D82"].value, "| F82=", ws["F82"].value)
print("Row 83 (Index 2): A83=", ws["A83"].value, "| D83=", ws["D83"].value, "| F83=", ws["F83"].value)
