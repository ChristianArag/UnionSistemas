# storage/

Almacenamiento centralizado del sistema. Antes estaba repartido dentro de
`backend/` (`backend/data`, `backend/generated`, `backend/uploads`); ahora todo
cuelga de aquí.

| Directorio                      | Contenido                              | ¿En git?                  |
| ------------------------------- | -------------------------------------- | ------------------------- |
| `templates/`                    | Plantillas `.xlsx` oficiales (F_AA_119) | Sí, son fuente            |
| `database/`                     | SQLite `epn_informes.db`                | No (ignorado)             |
| `datafile/pdf_firmados/`        | PDFs firmados subidos por Secretaría    | No (datos de producción)  |
| `generated/`                    | Exportables XLSX/PDF y `actas/`         | No (regenerable)          |

## Cómo se configuran las rutas

Se definen en `backend/app/core/config.py` y se pueden sobreescribir por entorno
(`TEMPLATES_DIR`, `GENERATED_DIR`, `UPLOADS_DIR`, `SQLITE_URL`).

**Las rutas relativas se resuelven desde la raíz del monorepo, no desde el
directorio de trabajo.** Así el backend, los scripts de `backend/scripts/` y los
tests de `testing/backend/` resuelven todos el mismo `storage/`. Las rutas
absolutas (como las que usa Docker, `/app/storage/...`) se respetan tal cual.

No construyas rutas de almacenamiento a mano: usa las propiedades de `Settings`
(`templates_path`, `generated_path`, `actas_path`, `uploads_path`,
`pdf_firmados_path`, `sqlite_url_resolved`).

## Migración

`backend/scripts/migrate_storage_layout.py` mueve los datos del layout antiguo a
este y reescribe las rutas absolutas guardadas en la base de datos. Es
idempotente y admite `--dry-run`.
