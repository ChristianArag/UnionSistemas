import json
from pathlib import Path
from openpyxl import load_workbook
from openpyxl.styles import Border, Side, Alignment, Font
from app.services.excel_generator import ExcelGeneratorService
from app.core.config import Settings
from app.domain.models import ConfigPlantilla

plantilla_path = Path("shared/config/plantilla_F_AA_119_v4.json")
if not plantilla_path.exists():
    plantilla_path = Path("../shared/config/plantilla_F_AA_119_v4.json")

with open(plantilla_path, encoding="utf-8") as f:
    config_dict = json.load(f)

config = ConfigPlantilla(**config_dict)
settings = Settings()
excel_service = ExcelGeneratorService(settings)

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
wb = load_workbook(xlsx_path)
ws = wb["FORMULARIO"] if "FORMULARIO" in wb.sheetnames else wb.active

cell_a83 = ws["A83"]
print("=== A83 AFTER GENERATE ===")
print("Value:", cell_a83.value)
print("Border top style:", cell_a83.border.top.style)
print("Border bottom style:", cell_a83.border.bottom.style)
print("Border left style:", cell_a83.border.left.style)
print("Border right style:", cell_a83.border.right.style)
