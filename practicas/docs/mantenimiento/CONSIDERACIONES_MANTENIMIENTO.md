# Consideraciones de Mantenimiento

Notas de mantenimiento tras la limpieza de código muerto y la centralización del
almacenamiento y las pruebas (rama `chore/limpieza-codigo-muerto`).

Hay dos partes. La primera es **obligatoria**: son los pasos que no viajan por
git y que cada quien debe ejecutar en su máquina después de hacer `pull`, o el
backend arrancará apuntando a rutas equivocadas. La segunda es deuda conocida,
para que nadie la reporte como bug nuevo.

---

## 1. Obligatorio después de hacer `pull`

### 1.1. Actualiza tu `backend/.env`

El `.env` está en `.gitignore`, así que **los cambios de rutas no llegan solos**.
Además ahora las rutas relativas se anclan a la raíz del monorepo y no al
directorio de trabajo, de modo que un valor antiguo como
`TEMPLATES_DIR=../storage/templates` resolvería **fuera** del repositorio.

Copia estas líneas desde [`backend/.env.example`](../../backend/.env.example):

```env
TEMPLATES_DIR=storage/templates
GENERATED_DIR=storage/generated
UPLOADS_DIR=storage/datafile
LOCAL_CONFIG_PATH=shared/config/plantilla_F_AA_119_v4.json
SQLITE_URL=sqlite+aiosqlite:///storage/database/epn_informes.db
```

Sin `../` y sin `./backend/`. Si tu `.env` tenía `GENERATED_DIR=./generated` o
`SQLITE_URL=...///../storage/...`, quedan mal.

### 1.2. Migra tus datos a `storage/`

La base de datos y los PDFs firmados se movieron de sitio, y las rutas
absolutas que estaban **guardadas dentro de la base** se reescribieron. Eso se
hizo en una sola máquina; en las demás hay que ejecutarlo:

```powershell
cd backend
.\.venv\Scripts\python.exe scripts\migrate_storage_layout.py --dry-run   # ver que hara
.\.venv\Scripts\python.exe scripts\migrate_storage_layout.py             # aplicar
```

El script es **idempotente**: se puede correr varias veces sin efectos
secundarios. Si ya estabas migrado, no hace nada.

### 1.3. Si trabajas con Docker

Cambiaron los bind mounts (`./storage/datafile` y `./storage/generated`) y se
eliminaron dos volúmenes que no se usaban. Hay que recrear los contenedores:

```powershell
docker compose down
docker compose up -d --build
```

---

## 2. Cómo se resuelven las rutas ahora

Toda ruta relativa de configuración se ancla a la **raíz del monorepo**, no al
directorio desde el que se ejecuta el proceso. Así el backend, los scripts de
mantenimiento y las pruebas (que corren desde `testing/backend/`) resuelven
siempre el mismo `storage/`. Las rutas **absolutas se respetan tal cual**, que
es lo que necesita Docker.

La lógica vive en `_anchor()` dentro de
[`backend/app/core/config.py`](../../backend/app/core/config.py). No construyas
rutas a mano: usa las propiedades de `Settings`.

| Propiedad             | Apunta a                          |
| --------------------- | --------------------------------- |
| `templates_path`      | `storage/templates`               |
| `generated_path`      | `storage/generated`               |
| `actas_path`          | `storage/generated/actas`         |
| `uploads_path`        | `storage/datafile`                |
| `pdf_firmados_path`   | `storage/datafile/pdf_firmados`   |
| `local_config_resolved` | JSON de la plantilla            |
| `sqlite_url_resolved` | URL de SQLite con la ruta anclada |

> Usa `sqlite_url_resolved`, **no** `sqlite_url`. El segundo devuelve el valor
> crudo del `.env`, sin anclar.

Estructura de `storage/`: [`storage/README.md`](../../storage/README.md).

---

## 3. Las pruebas ya no viven en `backend/` ni en `frontend/`

Están en `testing/backend/` (pytest) y `testing/frontend/` (Vitest + Testing
Library). Cada una con su propia configuración; la de frontend tiene
`package.json` aparte para no meter dependencias de test en `frontend/`.

Detalles y comandos: [`ProjectArtifacts/TestCases/README.md`](../../ProjectArtifacts/TestCases/README.md).

**No devuelvas tests a `backend/` ni a `frontend/`**, ni `conftest.py`, ni
`__tests__/`, ni configuración de runners.

---

## 4. Estado del linter del frontend

`npm run lint` estaba roto por dos motivos: no existía ningún `eslint.config`, y
el script llamaba a `next lint`, un comando que **Next 16 eliminó**. Por eso
knip reportaba `eslint` y `eslint-config-next` como dependencias sin usar.

Ahora hay `frontend/eslint.config.mjs` (flat config, obligatorio en ESLint 9) y
el script es `eslint .`.

**El lint todavía no puede usarse como gate de CI**, porque sale en rojo por
deuda preexistente. Al cerrar esta rama quedaban ~125 errores, casi todos de dos
reglas:

| Regla | Qué implica |
| --- | --- |
| `@typescript-eslint/no-explicit-any` | Tipado laxo. Cambio mecánico pero extenso. |
| `react-hooks/set-state-in-effect` | Regla nueva de React 19. Marca `setState` dentro de efectos: son **posibles bugs reales** de re-render, y arreglarlos cambia comportamiento. |

Para ver el estado actual:

```powershell
cd frontend
npm run lint
```

La regla `no-unused-vars` está configurada para respetar el prefijo `_`, que el
código ya usaba para marcar lo que se descarta a propósito (`_err`, `_ignored`).
Si necesitas un parámetro sin usar, nómbralo `_algo`.

---

## 5. Deuda conocida

| Tema | Dónde | Detalle |
| --- | --- | --- |
| Errores de ruff | `backend/` | Cientos de violaciones preexistentes. Verifica con `python -m ruff check .` desde `backend/`. |
| `.cursorignore` | raíz | Resuelto en Octubre 2026: reemplazada la línea obsoleta `backend/uploads/` por `storage/datafile/` y `storage/generated/`. |
| Scripts y archivos residuales | `backend/scripts/`, `backend/scratch/` | Resuelto en Octubre 2026: eliminados volcados temporales (`_api_enc.txt`, `_plantilla_*.json`), carpetas `scratch/` y scripts de parcheo obsoletos. Los 13 scripts vigentes están catalogados en `backend/scripts/README.md`. |
| Registros huérfanos | tabla `FileStorage` | Algunas filas apuntan a PDFs que nunca existieron, así que esas descargas dan 404. Es previo al refactor. |
| Cobertura de tests | `testing/` | La suite valida generación de Excel, extracción de PDF y KPIs, pero no el flujo de estados completo. |

---

## 6. Decisiones deliberadas (no son hallazgos)

Cosas que knip u otras herramientas marcan y que **están así a propósito**:

- **`auth` y `db` en `frontend/src/lib/firebase.ts`** aparecen como exports sin
  usar. Se conservan por precaución explícita.
- **`storage/templates/F_AA_119_v5.xlsx`** no tiene JSON de configuración y el
  código no la usa. Se conserva porque la
  [guía de cambio de plantilla](../plantillas/GUIA_CAMBIO_PLANTILLA.md) la documenta como el
  camino de migración, y podría ser trabajo en curso.
- **`storage/templates/F_AA_119_v4.xlsx.bak_before_actualizado`** y
  **`F_AA_119_v4_CON_ALMUERZO.xlsx`** parecen residuos pero los usan
  `promote_actualizado_template.py` y `repair_template.py`. No los borres.
- **El parámetro `_config` de `exportToPdf`** no se usa, pero la firma es pública
  y está marcada como intocable; solo se renombró con `_`.
- **`frontend/next-env.d.ts`** alterna su contenido según si el último comando
  fue `next dev` o `next build`. Es comportamiento normal de Next; Next pide que
  el archivo se versione.

---

## 7. Verificación rápida

Para comprobar que todo sigue en verde:

```powershell
# Backend (18 pruebas)
cd testing\backend
..\..\backend\.venv\Scripts\python.exe -m pytest -q

# Frontend (4 pruebas)
cd ..\frontend
npm test

# Tipos, lint y build
cd ..\..\frontend
npm run typecheck
npm run lint
npx next build

# Código muerto
npx knip
```

`knip` debería reportar únicamente `auth` y `db` (ver sección 6). Cualquier otra
cosa es nueva.
