# Bitácora de Problemas Encontrados y Soluciones

Este documento registra de forma cronológica los problemas críticos identificados durante las auditorías y el desarrollo del proyecto, así como las soluciones arquitectónicas y técnicas aplicadas en los commits del repositorio.

---

## 1. División de Horas y Campos `ui_only`
**El Problema:**
El formulario institucional oficial NO debía contener filas adicionales para los campos dinámicos de "Hora de Almuerzo" y "Práctica Remunerada". Sin embargo, en el frontend estos campos eran necesarios para generar estadísticas en el Módulo KPI de Secretaría. Como resultado, al exportar a Excel/PDF, el motor `openpyxl` inyectaba estas celdas y desplazaba la estructura de la hoja de firmas del documento oficial (fila 53: Observaciones).

**La Solución (`feat: implementar lógica de división de horas...`):**
Se configuró en el JSON (`plantilla_F_AA_119_v4.json`) la bandera `ui_only: true` y el embebido `ui_embed: "observaciones_panel"` en la celda `B53`. En el frontend se recalculó la lógica matemática de horas para restar las horas de almuerzo dinámicamente antes de enviar el payload al backend, manteniendo la geometría 1:1 (filas 1 a 114) entre la web y el documento impreso.

---

## 2. Arreglo de Exportación PDF y Excel
**El Problema:**
El backend generaba PDFs con páginas en blanco sobrantes y el exportador nativo de Excel (`excel_generator.py`) seguía inyectando los campos de control (`ui_only`), invalidando el Excel oficial descargado. Adicionalmente, los archivos temporales generados se acumulaban en el servidor causando riesgo de saturación de almacenamiento.

**La Solución (`fix: arreglar exportación a PDF y Excel aislando campos ui_only...`):**
- Se añadió el filtro `if getattr(campo, 'ui_only', False): continue` en `excel_generator.py` para garantizar que el archivo `.xlsx` oficial quede limpio.
- Se limitó el área de impresión (`print_area`) en `pdf_generator.py` estrictamente hasta la fila `114` (`min(config.grid.max_row, 114)`), eliminando las páginas en blanco.
- Se implementó `BackgroundTasks` en FastAPI para eliminar (`os.remove`) los archivos temporales inmediatamente después de despacharlos al cliente.

---

## 3. Persistencia `FileStorage` y Volúmenes de Docker
**El Problema:**
Al subir documentos PDF históricos (`migrar-historico`), el sistema respondía HTTP 201 pero al inspeccionar la base de datos `epn_informes.db` desde el host Windows, la tabla `FileStorage` aparecía vacía.

**La Solución (`fix: corregir persistencia en FileStorage, migraciones históricas y bind mounts de Docker`):**
El problema radicaba en que `docker-compose.yml` utilizaba un *Volumen Nombrado* (`sqlite_data:/app/data`), aislando la base de datos dentro del contenedor Linux y desconectándola del archivo `.db` en Windows. Se reemplazaron los volúmenes nombrados por **Bind Mounts** (actualmente consolidados en `./storage/database:/app/storage/database`, `./storage/datafile:/app/storage/datafile` y `./storage/generated:/app/storage/generated`), sincronizando en tiempo real el host con el contenedor.

---

## 4. Documentación y Endpoints de Reportes
**El Problema:**
Existía desincronización documental respecto al rediseño de base de datos (`RediseñoBD`), los 7 KPIs de Comisión y el nuevo Módulo Acta (DeepSeek) para generación de informes narrativos en Word (`.docx`).

**La Solución (`docs: actualizar documentación...` y `feat: añadir endpoints de reportes...`):**
Se consolidó la fuente de verdad en [`../arquitectura/CONTEXTO_PROYECTO.md`](../arquitectura/CONTEXTO_PROYECTO.md) y se versionaron los endpoints de reportes, KPIs y generación de actas.

---

## 5. Timeout en Cargas Pesadas del Frontend
**El Problema:**
Al abrir vistas con procesamiento intensivo (como el cálculo semestral de los 7 KPIs de Comisión o la Bandeja de Aprobaciones en Secretaría), el frontend arrojaba el error: `"El servidor no respondió a tiempo. Verifique que el backend esté en http://localhost:8000..."` debido a que el cliente HTTP cortaba la petición a los 20 segundos.

**La Solución (`fix: aumentar timeout de fetch para endpoints pesados` — `b445262`):**
En `frontend/src/lib/api.ts` (función `request<T>`), se incrementó la constante `timeoutMs` por defecto de `20000` (20 s) a `60000` (60 s), permitiendo que las consultas analíticas y de IA completen su ejecución sin abortar prematuramente la petición en el navegador.

---

## 6. Experiencia de Usuario: Wizard para Datos de la Empresa
**El Problema:**
En la vista del estudiante ("Notificación de Inicio de Prácticas"), el apartado "Datos de la Empresa o Institución" mostraba inicialmente un único bloque de texto o una grilla simultánea de 9 campos, lo que resultaba confuso y propenso a errores de digitación.

**La Solución (`feat: rediseño tipo wizard para datos de la empresa` — `b445262`):**
Se rediseñó la experiencia de usuario en `InicioProcesoTab.tsx` implementando un asistente paso a paso (*Wizard*) que presenta cada uno de los 9 campos ("Razón Social", "RUC", etc.) de forma secuencial con barra de progreso y botones de navegación ("Anterior" / "Siguiente").

---

## 7. Centralización de `storage/`, Anclaje de Rutas (`_anchor`) y Separación de `testing/`
**El Problema:**
1. Los archivos persistentes estaban dispersos entre `backend/data`, `backend/templates`, `backend/generated` y una ruta hardcodeada `Path("uploads/pdf_firmados")` que creaba carpetas vacías al importar módulos durante los tests.
2. Las rutas relativas del `.env` dependían del directorio actual de ejecución (`cwd`), fallando si el backend, un script o `pytest` se invocaban desde carpetas distintas.
3. Las pruebas unitarias vivían mezcladas dentro de `backend/tests` y `frontend/`, contaminando las dependencias de producción.

**La Solución (`refactor(storage,testing): completar la centralizacion y la salida de tests` — `10a94fd`, `e7867e5`, `70ccfd3`):**
- Se unificó todo el almacenamiento en el directorio de primer nivel `storage/` (`database/`, `templates/`, `datafile/`, `generated/`) y se creó el script idempotente `backend/scripts/migrate_storage_layout.py` para migrar archivos y actualizar rutas en la BD.
- Se implementó `_anchor()` en `backend/app/core/config.py` para resolver toda ruta relativa respecto a la raíz del monorepo (y respetar rutas absolutas en Docker).
- Se trasladaron todas las suites de prueba a `testing/backend/` (`pytest.ini` + `conftest.py`) y `testing/frontend/` (Vitest + Testing Library con su propio `package.json`).

---

## 8. Limpieza de Código Muerto (`knip`) y Configuración de ESLint 9
**El Problema:**
El comando `npm run lint` en el frontend fallaba porque Next.js 16 eliminó `next lint` y no existía archivo de configuración para ESLint 9. Además, el análisis estático con `knip` detectó funciones y módulos huérfanos (como `exportExcelFromFormulario` tras refactorizar las descargas).

**La Solución (`chore(frontend): configurar ESLint y eliminar el codigo muerto restante` — `9101fec`, `2a50be3`, `0927e69`):**
- Se creó `frontend/eslint.config.mjs` utilizando el formato *Flat Config* de ESLint 9 y se actualizó el script `lint` a `eslint .`.
- Se eliminaron los archivos y exports huérfanos en `frontend/`, dejando documentadas las decisiones deliberadas en [`CONSIDERACIONES_MANTENIMIENTO.md`](./CONSIDERACIONES_MANTENIMIENTO.md).

---

## 9. Exportación PDF con LibreOffice en Docker (`0x81a`) y Dependencias Asíncronas
**El Problema:**
Al exportar formularios a PDF desde el contenedor Docker (Linux), LibreOffice fallaba con el código de error `SfxBaseModel::impl_store failed: 0x81a` debido a comillas dobles internas mal escapadas en el parámetro `--convert-to 'pdf:calc_pdf_Export'`. Asimismo, en entornos Docker limpios faltaban las dependencias `greenlet` y `sqlalchemy[asyncio]` necesarias para el motor asíncrono de SQLAlchemy.

**La Solución (`fix(pdf): corregir parámetro de filtro LibreOffice y dependencias en Docker` — `4731a2d`):**
- Se corrigió el argumento de conversión en `backend/app/services/pdf_generator.py` pasando `pdf:calc_pdf_Export` sin comillas anidadas.
- Se añadieron `greenlet` y `sqlalchemy[asyncio]` en `backend/requirements.txt`, habilitando la exportación PDF en contenedores y garantizando el soporte asíncrono completo.
