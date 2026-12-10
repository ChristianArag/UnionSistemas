# TestCases — Casos de Prueba, Muestras y Fixtures

Esta carpeta contiene los archivos de prueba reales, plantillas de muestra y fixtures utilizados por las suites de pruebas automatizadas y la verificación manual del sistema.

---

## 1. Muestras de Prueba (`samples/`)

Archivos institucionales oficiales utilizados para validar la extracción de datos, inyección en celdas y exportación:

| Archivo | Formato | Tipo de Caso | Uso Principal |
| :--- | :--- | :--- | :--- |
| `F_AA_119_SC ALAVA GOMEZ KLEYTON LEANDRO-(ej Servicio Comunitario).pdf` | PDF firmado | Servicio Comunitario (96 hrs) | **Fixture oficial de pytest** para el test `test_pdf_extractor.py` del backend. |
| `1.-F_AA_119_DORIAN JOEL ALBÁN LUCAS-signed-signed.pdf` | PDF firmado | Prácticas Laborales (240 hrs) | Validación de extracción de horarios, actividades y firmas en modalidad laboral. |
| `F_AA_119_INFORME DE PRACTICAS PREPROFESIONALES Completo.xlsx` | Excel (.xlsx) | Formulario F_AA_119 v4 diligenciado | Comparación visual de celdas, merges y cálculo de horas totales. |
| `F_AA_119_INFORME DE PRACTICAS PREPROFESIONALES Vacio.xlsx` | Excel (.xlsx) | Plantilla limpia | Verificación de generación de plantillas en blanco e inyección desde cero. |

> [!IMPORTANT]
> Los archivos de `samples/` son dependencias activas de la suite de pruebas del backend. **No deben ser renombrados ni eliminados**.

---

## 2. Fixtures de Validación (`fixtures/`)

| Archivo | Descripción |
| :--- | :--- |
| [`esquema_formulario.json`](./fixtures/esquema_formulario.json) | Esquema estructural en JSON que modela los tipos y campos esperados del formulario `F_AA_119_v4` (`fase_1_registro_estudiante`, `fase_2_entidad_receptora`, etc.). |

---

## 3. Matriz de Pruebas del Sistema

Las pruebas del backend se ejecutan desde `backend/tests/` con el entorno virtual del backend:

### Backend (Pytest — `backend/tests/`)
- **Extracción de PDFs:** `test_pdf_extractor.py` — valida la extracción precisa del PDF de muestra con `pdfplumber`.
- **Generación y Mapeo Excel:** `test_excel_generator.py` — valida inyección 1:1 y navegación por `path`.
- **Módulo KPI Comisión:** `test_kpi_comision.py` — valida los 7 KPIs, porcentajes y equivalencia de modalidades.
- **Matriz Excel de 3 Hojas:** `test_excel_matrix.py` — valida importación/exportación de hojas FP002, Monitoreo y KPIs.
- **Flujo de Eliminación:** `test_formulario_delete.py`, `test_delete_migrado.py` — integridad referencial con `FileStorage`.
- **Exportación PDF:** `test_pdf_generator.py` — detección de LibreOffice headless o Excel COM.

Comando de ejecución:
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest tests\ -v
```

### Frontend (Vitest + Testing Library)
- Smoke tests y validación de componentes de renderizado de la grilla y estados de autenticación.

Comando de ejecución:
```powershell
cd frontend
npm test
```
