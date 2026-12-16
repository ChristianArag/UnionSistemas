# Scripts Operativos del Backend

Este directorio contiene los scripts utilitarios, migradores de datos y herramientas de mantenimiento del backend para la gestión de bases de datos (SQLite / SQL Server) y plantillas del formulario institucional **F_AA_119**.

---

## 1. Inicialización de Bases de Datos y Cuentas

| Script | Motor | Descripción | Modo de Uso |
| :--- | :--- | :--- | :--- |
| [`setup_sqlite_schema.sql`](./setup_sqlite_schema.sql) | SQLite | DDL canónico de creación de tablas del RediseñoBD (`Usuario`, `Formulario`, `FormularioDetalle`, `FileStorage`, `ActaDocumento`). | `python -c "import sqlite3; conn = sqlite3.connect('../storage/database/epn_informes.db'); conn.executescript(open('scripts/setup_sqlite_schema.sql', encoding='utf-8').read()); conn.close()"` |
| [`setup_dgip_simulation.sql`](./setup_dgip_simulation.sql) | SQL Server | Creación de base de datos `DGIP`, tablas maestras y vistas estandarizadas (`vwAlumno`, `vwTutor`, `vwCarrera`, `vwConvenio`, etc.). | Ejecutar en Azure Data Studio / SSMS conectado al contenedor `epn_sqlserver` (puerto 14333). |
| [`seed_usuarios.py`](./seed_usuarios.py) | SQLite | Puebla los usuarios iniciales de prueba (1 Tutor, 1 Secretaría, 4 Estudiantes) con contraseñas hasheadas (`epn2026`). | `python scripts/seed_usuarios.py` |
| [`seed_formularios.py`](./seed_formularios.py) | SQLite | Siembra formularios institucionales `F_AA_119_v4` (`Formulario` + `FormularioDetalle`) en múltiples estados y modalidades de forma idempotente. Se ejecuta automáticamente al levantar Docker (`SEED_DEMO=true`). | `python scripts/seed_formularios.py [--db-file RUTA] [--force]` |

---

## 2. Migración y Mantenimiento de Datos

| Script | Propósito | Modo de Uso |
| :--- | :--- | :--- |
| [`migrate_storage_layout.py`](./migrate_storage_layout.py) | Centraliza el almacenamiento legacy (`backend/data`, `backend/uploads`, `backend/generated`) hacia `storage/` y actualiza rutas en la BD. Idempotente. | `python scripts/migrate_storage_layout.py [--dry-run]` |
| [`migrar_excel_2025B.py`](./migrar_excel_2025B.py) | Importación masiva de la matriz de prácticas histórica 2025B hacia SQLite, procesando las 31 columnas de FP002 y 17 de Monitoreo. | `python scripts/migrar_excel_2025B.py` |
| [`normalize_carreras.py`](./normalize_carreras.py) | Normaliza los nombres de carreras registrados en la BD a la nomenclatura oficial del plan RRA20 de la EPN FIIS. | `python scripts/normalize_carreras.py` |
| [`reset_data.py`](./reset_data.py) | Limpia todos los datos transaccionales (formularios, actas, archivos) preservando los usuarios semilla de prueba. | `python scripts/reset_data.py [--force] [--keep-files]` |

---

## 3. Gestión y Auditoría de Plantillas (F_AA_119)

| Script | Propósito | Modo de Uso |
| :--- | :--- | :--- |
| [`audit_plantilla_vs_xlsx.py`](./audit_plantilla_vs_xlsx.py) | Compara coordenadas, celdas fusionadas (merges) y etiquetas estáticas entre el archivo `.xlsx` oficial y el JSON de configuración. | `python scripts/audit_plantilla_vs_xlsx.py` |
| [`sync_plantilla_official_merges.py`](./sync_plantilla_official_merges.py) | Extrae los merges del archivo Excel institucional e inyecta la configuración en el JSON de plantilla. | `python scripts/sync_plantilla_official_merges.py` |
| [`restore_plantilla_1to1_embed_obs.py`](./restore_plantilla_1to1_embed_obs.py) | Restaura la geometría 1:1 (filas 1..114) e inyecta los campos adicionales de almuerzo y remuneración embebidos en la celda `B53`. | `python scripts/restore_plantilla_1to1_embed_obs.py` |
| [`promote_actualizado_template.py`](./promote_actualizado_template.py) | Promueve una versión actualizada de la plantilla Excel limpiando placeholders y textos guía de las celdas editables. | `python scripts/promote_actualizado_template.py` |
| [`repair_template.py`](./repair_template.py) | Restaura la estructura de la plantilla XLSX en caso de corrupción o desfase de filas. | `python scripts/repair_template.py [--dry-run]` |
| [`populate_pdf_celda.py`](./populate_pdf_celda.py) | Genera el mapeo de coordenadas para celdas textarea en exportación PDF según el esquema del JSON de plantilla. | `python scripts/populate_pdf_celda.py` |
