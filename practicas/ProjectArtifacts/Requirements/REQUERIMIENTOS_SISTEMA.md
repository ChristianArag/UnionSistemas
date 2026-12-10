# Requerimientos del Sistema: EPN Informes de Prácticas Preprofesionales

> **Documento de especificación de requisitos formalizado para el sistema institucional.**

---

## 1. Requerimientos Funcionales (RF)

### Módulo de Formulario Institucional (F_AA_119)
- **RF-01 (Arquitectura Data-Driven 1:1):** La interfaz web debe reproducir con fidelidad la geometría del formulario Excel oficial (`F_AA_119_v4`), incluyendo filas 1 a 114, columnas A a J, celdas combinadas (`merges`) y etiquetas no editables a partir de un archivo JSON de configuración (`shared/config/plantilla_F_AA_119_v4.json`).
- **RF-02 (Celdas Embebidas sin Alteración de Geometría):** Los campos adicionales no presentes en el impreso oficial (ej. hora de almuerzo, práctica remunerada) deben capturarse dentro del panel embebido de la celda `B53` (`ObservacionesPanel`), evitando la inserción de filas físicas.
- **RF-03 (Auto-guardado Transaccional):** Toda modificación realizada por el estudiante o tutor en las celdas editables debe persistirse automáticamente en la base de datos vía HTTP PATCH con un debounce de 800 ms.
- **RF-04 (Control de Acceso y Modo Dios del Tutor):** 
  - El estudiante solo puede editar las celdas habilitadas para su fase.
  - El tutor académico cuenta con permisos de edición total ("Modo Dios") sobre cualquier celda del formulario durante la fase de revisión.
  - Las celdas con datos autoritativos institucionales (nombres, cédula, carrera, créditos) son de solo lectura (`readonly: true`).

### Módulo de Aprobaciones y Roles
- **RF-05 (Flujo de Revisión Multietapa):** El sistema debe gestionar el ciclo de estados: `borrador` → `en_revision` (tutor) → `devuelto_por_tutor` → `en_revision_secretaria` → `devuelto_por_secretaria` → `aprobado`, registrando el historial completo de observaciones.
- **RF-06 (Exportación Fiel XLSX y PDF):** Generación descargable del archivo oficial `.xlsx` mediante `openpyxl` inyectando datos sobre la plantilla limpia `storage/templates/F_AA_119_v4.xlsx`, y conversión a formato `.pdf` mediante LibreOffice headless en Docker o Excel COM en Windows.

### Módulo de Ingestión de Históricos (PDF)
- **RF-07 (Extracción Estructurada desde PDF):** Capacidad para procesar formularios físicos/digitales históricos en formato PDF mediante `pdfplumber`, extrayendo datos de entidad receptora, estudiante, fechas, horas y actividades.
- **RF-08 (Detección de Duplicados SHA-256):** Validación previa de huella criptográfica SHA-256 sobre el archivo PDF para prevenir registros duplicados.
- **RF-09 (Modal de Cotejo Manual):** Secretaría debe previsualizar, corregir y validar los datos extraídos antes de confirmar la persistencia definitiva.

### Módulo de Estadísticas y KPIs de Comisión
- **RF-10 (Cálculo de los 7 KPIs Oficiales):** Visualización interactiva de los 7 indicadores oficiales de la Comisión de Prácticas (Formalización, Cobertura CPP, Sostenibilidad, Tech Stack, Eficacia, Eficiencia y Ranking de Partners).
- **RF-11 (Filtro por Modalidad y Semestre):** Segmentación instantánea entre prácticas **Laborales** y **Servicio a la Comunidad** (incluyendo variantes textuales normalizadas), y filtrado por período académico.
- **RF-12 (Matriz Excel de 3 Hojas):** Exportación e importación de libros matriz de prácticas (`FP002`, `Monitoreo` y Hoja 3 de `KPIs con gráficos nativos`).

### Módulo de Actas con Inteligencia Artificial
- **RF-13 (Redacción Analítica con DeepSeek):** Generación de borradores narrativos de actas semestrales consultando al modelo DeepSeek a partir de las estadísticas exactas del período, sin alucinación de cifras.
- **RF-14 (Editor Formato A4 y Descarga DOCX):** Previsualización en editor web con apariencia de hoja A4 y exportación final a documento `.docx` incorporando gráficos estadísticos generados con `matplotlib`.

---

## 2. Requerimientos No Funcionales (RNF)

- **RNF-01 (Arquitectura Aislada y Sin Dependencias Externas Cloud):** El sistema debe operar de forma totalmente local ("air-gapped"), sin SDKs de Firebase ni servicios de terceros para autenticación o base de datos.
- **RNF-02 (Arquitectura Limpia y Desacoplamiento):** El backend debe estructurarse bajo los principios de *Clean Architecture* (capas `domain`, `services`, `infrastructure`, `api`) utilizando el patrón *Repository* con inyección de dependencias.
- **RNF-03 (Degradación Elegante / Graceful Degradation):** Si la base de datos externa SQL Server (DGIP) se encuentra inactiva o deshabilitada (`DGIP_ENABLED=false`), el sistema debe continuar operando con normalidad utilizando SQLite para login, formularios y KPIs, informando el estado mediante un banner informativo no bloqueante.
- **RNF-04 (Concurrencia Asíncrona sin Bloqueo de Event Loop):** Las operaciones de base de datos local deben ejecutarse mediante `aiosqlite` y `SQLAlchemy Async`. Las consultas externas sincrónicas (`pymssql`) deben aislarse en hilos separados con `asyncio.to_thread` y límite de tiempo (timeout) para no degradar la respuesta del servidor.
- **RNF-05 (Resiliencia y Timeouts en Frontend):** Las peticiones HTTP desde el cliente web deben contar con un tiempo de espera configurado de hasta 60 segundos (`timeoutMs = 60000`) para soportar procesos analíticos pesados y generación de actas sin abortos inesperados.
- **RNF-06 (Portabilidad y Despliegue en Docker):** El sistema completo (Frontend en Next.js standalone, Backend en FastAPI con LibreOffice headless y SQL Server en Azure SQL Edge) debe desplegarse con un solo comando (`docker compose up -d --build`).
- **RNF-07 (Centralización de Almacenamiento y Rutas Monorepo):** Todos los directorios de persistencia deben residir en `storage/` (`database/`, `templates/`, `datafile/`, `generated/`) y anclarse a la raíz del monorepo mediante `_anchor()` en la configuración del backend.
