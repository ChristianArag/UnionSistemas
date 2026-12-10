# EPN Informes de Prácticas Preprofesionales

Sistema web **data-driven** para gestionar el **Formulario Institucional F_AA_119** de Prácticas Preprofesionales y Comunitarias de la **Escuela Politécnica Nacional (EPN)**. La interfaz imita una hoja de cálculo Excel interactiva —el entorno mental de Secretaría— y tanto la UI como la generación del `.xlsx` y `.pdf` oficiales se derivan de un mapa de configuración versionado (JSON), no de coordenadas hardcodeadas en el código.

Incluye el **Módulo KPI** (Hoja 3 con **7 indicadores** de Comisión, vistas Laborales / Servicio a la Comunidad) y el **Módulo Acta** (.docx + DeepSeek) sobre las mismas gráficas. Detalle: [`docs/modulos/MODULO_KPI_COMISION.md`](docs/modulos/MODULO_KPI_COMISION.md).

> **Visión arquitectónica:** el código de aplicación es "inmortal" frente a cambios de versión del formulario (`v4` → `v5`). Solo se actualiza el JSON de configuración y, si aplica, el archivo plantilla `.xlsx` en blanco. **Cero cambios de código** en React ni en FastAPI.

---

## Tabla de contenidos

- [EPN Informes de Prácticas Preprofesionales](#epn-informes-de-prácticas-preprofesionales)
  - [Tabla de contenidos](#tabla-de-contenidos)
  - [1. Stack tecnológico](#1-stack-tecnológico)
  - [2. Arquitectura del sistema](#2-arquitectura-del-sistema)
    - [Visión de alto nivel](#visión-de-alto-nivel)
    - [Pipeline bidireccional (UI ← Config → Excel)](#pipeline-bidireccional-ui--config--excel)
  - [3. Roles de usuario](#3-roles-de-usuario)
    - [Ciclo de vida de un formulario](#ciclo-de-vida-de-un-formulario)
  - [4. Persistencia de datos](#4-persistencia-de-datos)
    - [4.1. SQLite (`epn_informes.db`)](#41-sqlite-epn_informesdb)
    - [4.2. Firebase (ELIMINADO)](#42-firebase-eliminado)
  - [5. Integración DGIP (SQL Server)](#5-integración-dgip-sql-server)
    - [¿Cómo funciona?](#cómo-funciona)
    - [Vistas consumidas por el backend](#vistas-consumidas-por-el-backend)
    - [¿Cómo ejecutar el script de simulación?](#cómo-ejecutar-el-script-de-simulación)
  - [6. Estrategia del mapper](#6-estrategia-del-mapper)
  - [7. Estructura del repositorio](#7-estructura-del-repositorio)
  - [8. Instalación, arranque y credenciales](#8-instalación-arranque-y-credenciales)
    - [Prerrequisitos](#prerrequisitos)
    - [Opción 1: Docker (Recomendado)](#opción-1-docker-recomendado)
    - [Opción 2: Desarrollo nativo (hot-reload)](#opción-2-desarrollo-nativo-hot-reload)
    - [Credenciales de acceso al sistema](#credenciales-de-acceso-al-sistema)
    - [Configuración de la simulación DGIP (Primera vez)](#configuración-de-la-simulación-dgip-primera-vez)
    - [Actualizar la plantilla Excel oficial](#actualizar-la-plantilla-excel-oficial)
  - [9. Flujo de trabajo operativo](#9-flujo-de-trabajo-operativo)
    - [Interacción tipo Excel](#interacción-tipo-excel)
  - [10. API REST de referencia](#10-api-rest-de-referencia)
  - [11. Buenas prácticas aplicadas](#11-buenas-prácticas-aplicadas)
  - [12. Limitaciones conocidas](#12-limitaciones-conocidas)
  - [13. Roadmap](#13-roadmap)
  - [Documentación adicional](#documentación-adicional)
  - [Licencia y contacto](#licencia-y-contacto)

---

## 1. Stack tecnológico

| Capa | Tecnología | Propósito |
|------|-----------|-----------|
| **Infraestructura** | Docker & Docker Compose | Contenedores para Frontend, Backend y BD |
| **Frontend** | Next.js 16 + React + TypeScript + Tailwind | UI tipo Excel interactivo + asistente Wizard (Turbopack en dev) |
| **Backend** | FastAPI (Python 3.11+) | API REST + generación Excel/PDF + validaciones |
| **Generación Excel / PDF** | openpyxl + LibreOffice (`calc_pdf_Export`) / Excel COM | Inyecta valores en la plantilla oficial `.xlsx` y exporta a `.pdf` |
| **Generación Word / IA** | python-docx, matplotlib, httpx | Actas `.docx` + análisis narrativo DeepSeek |
| **Extracción PDF** | pdfplumber + pypdf | Extracción de datos desde PDFs históricos |
| **BD Principal** | SQLite + SQLAlchemy (Async) | Persistencia de formularios, usuarios, archivos y actas |
| **BD Externa** | SQL Server (Azure SQL Edge en Docker) | Datos maestros DGIP (alumnos, tutores, carreras, convenios, proyectos) |
| **Autenticación** | FastAPI + Seed SQLite | Login local sin dependencias externas |
| **Arquitectura** | Clean Architecture + Repository Pattern | Puertos/adaptadores intercambiables vía DI |

> **⚠️ Firebase ha sido completamente eliminado.** Toda la persistencia, autenticación y polling del frontend se realiza a través de la API REST de FastAPI. No existe el SDK de Firebase en el proyecto.

---

## 2. Arquitectura del sistema

### Visión de alto nivel

```mermaid
flowchart TB
  subgraph Client["Frontend — Next.js / React"]
    UI["ExcelGrid<br/>(celdas A1…Ln)"]
    Hooks["React Hooks<br/>(fetch + polling)"]
  end

  subgraph API["Backend — FastAPI"]
    Routes["REST /api/v1"]
    PlantillaSvc["PlantillaService"]
    FormSvc["FormularioService"]
    AuthSvc["AuthService"]
    DGIPSvc["DGIPService"]
    ExcelSvc["ExcelGenerator / Matrix"]
    KpiSvc["KpiComisionService"]
    ActaSvc["ActaService + DeepSeek"]
  end

  subgraph Data["Persistencia"]
    SQLite[("SQLite<br/>epn_informes.db")]
    SQLServer[("SQL Server<br/>Azure SQL Edge")]
    CFG["plantilla_F_AA_119_v4.json"]
    XLS["storage/templates/*.xlsx"]
  end

  UI --> Hooks
  Hooks -->|"fetch /api/v1/*"| Routes
  Routes --> PlantillaSvc
  Routes --> FormSvc
  Routes --> AuthSvc
  Routes --> ExcelSvc
  Routes --> KpiSvc
  Routes --> ActaSvc
  AuthSvc -->|"enriquece perfil (opcional)"| DGIPSvc
  KpiSvc -->|"ping / códigos / matrícula (opcional)"| DGIPSvc
  DGIPSvc -->|"pymssql"| SQLServer
  FormSvc --> SQLite
  AuthSvc --> SQLite
  KpiSvc --> SQLite
  ActaSvc --> SQLite
  PlantillaSvc --> CFG
  ExcelSvc --> XLS
```

### Pipeline bidireccional (UI ← Config → Excel)

```mermaid
flowchart LR
  CFG["config JSON<br/>path → celda + UI meta"]

  CFG -->|"campos[].columna_ui / fila_ui / tipo"| UI["React ExcelGrid"]
  CFG -->|"campos[].celda"| XLS["openpyxl → .xlsx / .pdf"]
  DATA["datos JSON del estudiante"] --> UI
  DATA --> XLS

  UI -->|"edición en celdas"| DATA
  XLS -->|"archivo institucional"| OUT["Descarga Secretaría"]
```

Cuando el formulario institucional pasa de `F_AA_119_v4` a `v5`:

1. Se sube la nueva plantilla `.xlsx` en blanco a `storage/templates/`.
2. Se actualiza el JSON de configuración en `shared/config/` con los nuevos paths y celdas (ver [`docs/plantillas/GUIA_CAMBIO_PLANTILLA.md`](docs/plantillas/GUIA_CAMBIO_PLANTILLA.md)).
3. **Cero cambios de código** en React ni en FastAPI.

---

## 3. Roles de usuario

| Rol | Código | Descripción |
|-----|--------|-------------|
| **Estudiante** | `estudiante` | Rellena su informe de prácticas en la grilla Excel (y wizard de empresa). Envía al tutor y a la secretaría. |
| **Tutor Académico** | `tutor` | Revisa el informe, puede editar **todo** el documento (Modo Dios), y deja comentarios. Devuelve al estudiante. |
| **Secretaría** | `secretaria` | Revisión administrativa final. Aprueba o devuelve. Gestiona histórico de PDFs, **Módulo KPI (7 indicadores)** y **Actas** con IA. |

### Ciclo de vida de un formulario

```text
[borrador]          → Estudiante edita libremente (auto-save vía API POST/PATCH)
    ↓ Estudiante envía
[en_revision]       → Tutor puede ver y editar TODO (Modo Dios).
    ↓ Tutor devuelve con comentario
[devuelto_por_tutor] → Estudiante ve banner VERDE con comentario.
    ↓ Estudiante (re)envía cuando está listo
[en_revision_secretaria] → Secretaría revisa. Puede aprobar o devolver.
    ↓ Secretaría devuelve
[devuelto_por_secretaria] → Banner NARANJA. Botón "✏️ Corregir y reenviar".
    ↓ Secretaría aprueba
[aprobado]          → Banner verde. Proceso finalizado.
```

---

## 4. Persistencia de datos

### 4.1. SQLite (`epn_informes.db`)

El backend utiliza un patrón **Repository** (`SQLiteFormularioRepository`, `SQLiteUsuarioRepository`) inyectado vía `deps.py`. La base de datos se almacena dentro del contenedor Docker en `/app/storage/database/epn_informes.db`, con bind mount a `./storage/database` en el host. El esquema completo (`Usuario`, `Formulario`, `FormularioDetalle`, `FileStorage`, `ActaDocumento`) está documentado en [`docs/arquitectura/DICCIONARIO_DATOS.md`](docs/arquitectura/DICCIONARIO_DATOS.md).

**Tabla `Formulario`** (PascalCase — RediseñoBD):
| Columna | Tipo | Descripción |
|---------|------|-------------|
| `idFormulario` | STRING PK | Identificador único del formulario |
| `VersionPlantilla` | STRING | Versión de la plantilla usada (ej. `F_AA_119_v4`) |
| `Estado` | STRING | Estado del flujo (`borrador`, `en_revision`, `aprobado`, etc.) |
| `idEstudiante` | STRING | UID del estudiante propietario |
| `TutorAcademicoEpn` | STRING | Email del tutor asignado |
| `Datos` | TEXT (JSON) | **Todo el contenido del informe** como JSON schema-less |
| `HistorialComentarios` | TEXT (JSON) | Array de comentarios del flujo de revisión |
| `FechaCreacion` / `FechaModificacion` | DATETIME | Auditoría automática |

**Tabla `Usuario`** (PascalCase):
| Columna | Tipo | Descripción |
|---------|------|-------------|
| `idUsuario` | STRING PK | Identificador único |
| `Email` | STRING UNIQUE | Correo institucional |
| `PasswordHash` | STRING | Contraseña hasheada |
| `Rol` | STRING | `estudiante`, `tutor`, o `secretaria` |
| `Cedula`, `Carrera`, `TutorAcademico` | STRING | Datos académicos |

> **Seed automático:** Al arrancar por primera vez, el backend siembra 6 usuarios de prueba (contraseña: `epn2026`). Ver tabla completa en [Credenciales de acceso al sistema](#credenciales-de-acceso-al-sistema).

### 4.2. Firebase (ELIMINADO)

Firebase/Firestore **NO se utiliza en ninguna parte del sistema**. Toda referencia al SDK fue purgada del frontend. La autenticación se maneja con `sessionStorage` + endpoint `/api/v1/auth/login`. El polling de datos usa `setInterval` + `fetch`.

---

## 5. Integración DGIP (SQL Server)

El sistema simula la integración con los datos maestros de la **Dirección de Gestión de la Información y Procesos (DGIP)** de la EPN.

### ¿Cómo funciona?

1. El backend se conecta al contenedor `epn_sqlserver` mediante `pymssql` (FreeTDS).
2. Al consultar el perfil de un estudiante (`GET /api/v1/auth/perfil/{uid}`), el servicio `DGIPService` consulta las **Vistas (Views)** en SQL Server (en hilo aparte con `asyncio.to_thread` y timeout).
3. Los datos "autoritativos" (nombres, cédula, carrera, créditos, tutor) se inyectan en las celdas marcadas como `readonly: true`.
4. El Módulo KPI puede usar DGIP para códigos de convenio/proyecto y conteo de matriculados.
5. **Graceful degradation:** Si `DGIP_ENABLED=false` o SQL Server no responde, el sistema **no se detiene**; la Hoja 3 muestra **«DGIP: no disponible»** y continúa operando con SQLite.

### Vistas consumidas por el backend

Las vistas están definidas en [`backend/scripts/setup_dgip_simulation.sql`](backend/scripts/setup_dgip_simulation.sql) y se ejecutan desde SSMS o `sqlcmd`:

| Vista | Columnas clave | Uso en el sistema |
|-------|----------------|--------------------|
| `vwAlumno` | `Cedula`, `Nombres`, `Apellidos`, `Carrera`, `CreditosAprobados`, `TutorEmail`, `Estado` | Perfil del estudiante (auto-fill celdas readonly) |
| `vwTutor` | `Email`, `Nombres`, `Apellidos`, `Cedula`, `Estado` | Datos del tutor académico |
| `vwCarrera` / `vwAsignatura` / `vwCarreraAsignatura` | IDs + nombres + `Estado` | Catálogos institucionales |
| `vwConvenio` | `NumeroConvenio`, `Empresa`, fechas, `Estado` | Convenios vigentes |
| `vwProyectoInvestigacion` / `vwProyectoVinculacion` | `CodigoProyecto`, `NombreProyecto`, fechas | Proyectos de investigación y vinculación |

> Todas las vistas usan **PascalCase singular** con prefijo `vw`. Detalle completo en [`docs/arquitectura/DICCIONARIO_DATOS.md`](docs/arquitectura/DICCIONARIO_DATOS.md).

### ¿Cómo ejecutar el script de simulación?

1. Conectarse a SSMS → `localhost,14333` → usuario `sa` / contraseña `EpnDGIP2026!`
2. Abrir y ejecutar el archivo [`backend/scripts/setup_dgip_simulation.sql`](backend/scripts/setup_dgip_simulation.sql)
3. Esto crea la BD `DGIP`, las tablas base con datos de prueba y todas las vistas `vw*`.

---

## 6. Estrategia del mapper

Cada campo editable se describe una sola vez en el JSON de configuración ([`shared/config/plantilla_F_AA_119_v4.json`](shared/config/plantilla_F_AA_119_v4.json)):

```json
{
  "path": "fase_1_registro_estudiante.entidad_receptora.ruc",
  "celda": "B9",
  "label": "RUC",
  "tipo": "string",
  "fase": "fase_1_registro_estudiante",
  "requerido": true,
  "columna_ui": "B",
  "fila_ui": 9,
  "validacion": { "patron": "^\\d{13}$", "mensaje": "RUC debe tener 13 dígitos" }
}
```

| Consumidor | Qué lee |
|---|---|
| **React `ExcelGrid`** | `columna_ui`, `fila_ui`, `tipo`, `opciones`, `label`, `etiquetas_estaticas`, `fases`, `merges` |
| **openpyxl / PDF** | `celda` / `pdf_celda` + `path` → `get_by_path(datos, path)` → `ws[celda] = valor` |
| **Validación** | `tipo`, `requerido`, `validacion` (frontend y/o backend) |

Documentación detallada del mapeo 1:1: [`docs/plantillas/MAPEO_EXCEL_JSON_PLANTILLA.md`](docs/plantillas/MAPEO_EXCEL_JSON_PLANTILLA.md).

---

## 7. Estructura del repositorio

Cuatro directorios de primer nivel definen la separación operativa: `backend/` y
`frontend/` contienen **solo código de aplicación**, mientras que todo el
almacenamiento vive en [`storage/`](storage/README.md), las pruebas en [`ProjectArtifacts/TestCases/`](ProjectArtifacts/TestCases/README.md) y la documentación técnica organizada por subcarpetas en [`docs/`](docs/README.md).

```text
practicas_preprofesionales_sistema/
├── docker-compose.yml              # Orquesta Frontend, Backend y SQL Server
├── README.md                       # Este archivo
│
├── backend/
│   ├── Dockerfile                  # Imagen Python 3.11-slim + LibreOffice headless
│   ├── .env                        # Rutas ancladas a la raíz del monorepo (sin ./ ni ../)
│   ├── .env.example                # Plantilla de configuración (versionada)
│   ├── pyproject.toml              # Config de ruff (pytest vive en testing/)
│   ├── app/
│   │   ├── main.py                 # Lifespan: init_db(), seed de usuarios
│   │   ├── api/routes/             # auth.py, formularios.py, kpis.py, acta.py, plantillas.py
│   │   ├── core/config.py          # Settings + _anchor() (ancla rutas al monorepo)
│   │   ├── domain/                 # Modelos Pydantic + puertos Repository abstractos
│   │   ├── infrastructure/         # ORM SQLAlchemy + repos SQLite async
│   │   └── services/
│   │       ├── kpi_service.py      # 7 KPIs Comisión + normalización canónica
│   │       ├── acta_service.py     # Orquestación DeepSeek + render .docx
│   │       ├── excel_matrix_service.py  # Exportación 3 hojas + KPIs + gráficos
│   │       ├── dgip_service.py     # Integración SQL Server (pymssql)
│   │       ├── formulario_service.py
│   │       ├── pdf_generator.py    # Conversión XLSX → PDF (LibreOffice / COM)
│   │       └── pdf_extractor.py    # Extracción de datos desde PDFs
│   └── scripts/
│       ├── setup_dgip_simulation.sql   # Crea la BD DGIP en SSMS
│       ├── setup_sqlite_schema.sql     # DDL SQLite manual (si se necesita)
│       ├── seed_usuarios.py
│       └── migrate_storage_layout.py   # Migra datos al layout storage/ (idempotente)
│
├── frontend/
│   ├── Dockerfile                  # Node 20-alpine multi-stage (standalone)
│   ├── eslint.config.mjs           # Flat config (ESLint 9)
│   ├── .env.local                  # NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
│   └── src/
│       ├── contexts/AuthContext.tsx # Auth via API REST (sessionStorage)
│       ├── hooks/                  # useFormStore, useTutorForms, useStudents
│       ├── components/
│       │   ├── excel/              # ExcelGrid + ObservacionesPanel (B53)
│       │   ├── dashboard/          # SecretariaDashboard
│       │   ├── tutor/              # TutorDashboard, TutorReturnModal
│       │   ├── ui/KpiCharts.tsx    # Gráficos Recharts reutilizables (Pie, Bar)
│       │   └── tabs/
│       │       ├── KpiTab.tsx      # H1/H2 + contenedor H3 + descarga Matriz 3 hojas
│       │       ├── KpiHoja3Comision.tsx  # 7 paneles KPI + toggle modalidad
│       │       └── ActaTab.tsx     # 7 gráficas + DeepSeek + editor A4 + historial
│       ├── lib/api.ts              # Cliente HTTP (fetch + timeout 60s) hacia FastAPI
│       └── types/                  # InformePracticas, FormDocument, ConfigPlantilla
│
├── storage/                        # Almacenamiento centralizado — storage/README.md
│   ├── templates/                  # Plantillas .xlsx oficiales (F_AA_119_v4.xlsx)
│   ├── database/                   # epn_informes.db (gitignored)
│   ├── datafile/                   # pdf_firmados/ (gitignored)
│   └── generated/                  # .xlsx / .pdf / actas .docx (gitignored)
│
├── testing/                        # Todas las pruebas — testing/README.md
│   ├── backend/                    # pytest — 18 pruebas
│   └── frontend/                   # Vitest + Testing Library — 4 pruebas
│
├── shared/
│   ├── config/plantilla_F_AA_119_v4.json  # JSON del mapper F_AA_119
│   └── acta_plantilla.json               # 7 gráficas disponibles para el Acta
│
└── docs/                           # Documentación organizada por subcarpetas — docs/README.md
    ├── README.md                   # Índice navegable de la documentación
    ├── arquitectura/               # CONTEXTO_PROYECTO.md, DICCIONARIO_DATOS.md
    ├── plantillas/                 # MAPEO_EXCEL_JSON_PLANTILLA.md, GUIA_CAMBIO_PLANTILLA.md
    ├── modulos/                    # MODULO_KPI_COMISION.md + informacionHojasExcel/ (HOJA1, HOJA2, HOJA3)
    └── mantenimiento/              # GUIA_DOCKER.md, CONSIDERACIONES_MANTENIMIENTO.md, BITACORA_SOLUCIONES.md
```

> **Regla:** `backend/` y `frontend/` no deben volver a contener pruebas,
> `conftest.py`, `__tests__/` ni directorios de datos generados. Ver
> [`docs/mantenimiento/CONSIDERACIONES_MANTENIMIENTO.md`](docs/mantenimiento/CONSIDERACIONES_MANTENIMIENTO.md).

---

## 8. Instalación, arranque y credenciales

> **⚠️ Si actualizas un clon existente, lee primero
> [`docs/mantenimiento/CONSIDERACIONES_MANTENIMIENTO.md`](docs/mantenimiento/CONSIDERACIONES_MANTENIMIENTO.md).** El
> almacenamiento se centralizó en `storage/` y las rutas relativas ahora se
> anclan a la raíz del monorepo. Tu `.env` está gitignoreado, así que **no se
> actualiza solo**, y los datos existentes (base de datos y PDFs firmados)
> necesitan una migración que se ejecuta una sola vez por máquina.

### Prerrequisitos

- **Docker Desktop** instalado y corriendo
- (Opcional) **SSMS 20.2** para administrar SQL Server
- (Opcional, solo para desarrollo nativo) Python 3.11+ y Node.js 20+

### Opción 1: Docker (Recomendado)

```bash
# Desde la raíz del proyecto
docker compose up -d --build
```

Esto levanta los 3 servicios automáticamente. **No requiere instalar dependencias locales.** Guía completa en [`docs/mantenimiento/GUIA_DOCKER.md`](docs/mantenimiento/GUIA_DOCKER.md).

| Servicio | URL |
|----------|-----|
| **Frontend** | [http://localhost:3000](http://localhost:3000) |
| **Backend (Swagger)** | [http://localhost:8000/docs](http://localhost:8000/docs) |
| **SQL Server** | `localhost,14333` (SSMS: `sa` / `EpnDGIP2026!`) |

### Opción 2: Desarrollo nativo (hot-reload)

> **Antes de la primera vez (o tras un `pull`):** Verifica que tu `backend/.env` tenga las rutas correctas (sin `./` ni `../`, tomando como referencia [`backend/.env.example`](backend/.env.example)). Si actualizas desde una versión anterior, ejecuta el script de migración de storage:
>
> ```powershell
> cd backend
> .\.venv\Scripts\python.exe scripts\migrate_storage_layout.py --dry-run  # ver qué hará
> .\.venv\Scripts\python.exe scripts\migrate_storage_layout.py             # aplicar
> ```
>
> Ver [`docs/mantenimiento/CONSIDERACIONES_MANTENIMIENTO.md`](docs/mantenimiento/CONSIDERACIONES_MANTENIMIENTO.md) para los detalles completos.

```powershell
# Terminal 1 — Backend (⚠️ mantener una sola instancia en el puerto 8000)
cd backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Terminal 2 — Frontend
cd frontend
npm install
npm run dev
```

> **Tip:** Si necesitas SQL Server pero no quieres instalar uno local, levanta solo el contenedor: `docker compose up -d sqlserver`.

### Credenciales de acceso al sistema

#### 1. Usuarios de la aplicación web (`http://localhost:3000`)

Al iniciar el backend por primera vez, se siembran automáticamente **6 usuarios de prueba** en SQLite (`storage/database/epn_informes.db`). La contraseña para todos los perfiles es **`epn2026`**:

| Rol | Correo institucional (Usuario) | Contraseña | Nombre completo | Carrera / Facultad | Cédula vinculada (DGIP) |
|-----|--------------------------------|------------|-----------------|--------------------|-------------------------|
| 👩‍💼 **Secretaría** | `secretaria@epn.edu.ec` | `epn2026` | Secretaría FIS | Ingeniería en Sistemas | `1709876543` |
| 👨‍🏫 **Tutor Académico** | `carlos.andrade@epn.edu.ec` | `epn2026` | Carlos Eduardo Andrade Morales | Ingeniería en Sistemas | `1712345678` |
| 🎓 **Estudiante 1** | `genesis.vasconez@epn.edu.ec` | `epn2026` | Genesis Daena Vasconez Rios | Sistemas (180 créditos) | `1723456789` |
| 🎓 **Estudiante 2** | `miguel.torres@epn.edu.ec` | `epn2026` | Miguel Angel Torres Salazar | Sistemas (165 créditos) | `1734567890` |
| 🎓 **Estudiante 3** | `valeria.mora@epn.edu.ec` | `epn2026` | Valeria Alejandra Mora Cifuentes | Computación (172 créditos) | `1745678901` |
| 🎓 **Estudiante 4** | `diana.mora@epn.edu.ec` | `epn2026` | Diana Estefanía Mora Cifuentes | Electrónica (105 créditos) | `1799999999` |

#### 2. Base de datos externa SQL Server (Simulación DGIP)

| Parámetro | Valor |
|-----------|-------|
| **Servidor (desde host / SSMS)** | `localhost,14333` |
| **Servidor (interno en Docker)** | `sqlserver:1433` |
| **Autenticación** | SQL Server Authentication |
| **Usuario** | `sa` |
| **Contraseña** | `EpnDGIP2026!` |
| **Base de datos** | `DGIP` |

### Configuración de la simulación DGIP (Primera vez)

Después de levantar Docker por primera vez, ejecuta el script de SQL Server para crear la base `DGIP` y sus vistas `vw*` (o consulta la alternativa por terminal en [`docs/mantenimiento/GUIA_DOCKER.md`](docs/mantenimiento/GUIA_DOCKER.md)):

1. Abre **SSMS 20.2** → Conectar a `localhost,14333` → `sa` / `EpnDGIP2026!`
2. Abre el archivo [`backend/scripts/setup_dgip_simulation.sql`](backend/scripts/setup_dgip_simulation.sql)
3. Ejecuta el script (**F5**).

### Actualizar la plantilla Excel oficial

Coloca el archivo institucional actualizado en:

```text
storage/templates/F_AA_119_v4.xlsx
```

Sigue el protocolo paso a paso documentado en [`docs/plantillas/GUIA_CAMBIO_PLANTILLA.md`](docs/plantillas/GUIA_CAMBIO_PLANTILLA.md).

---

## 9. Flujo de trabajo operativo

```mermaid
sequenceDiagram
  actor U as Usuario (Estudiante / Secretaría)
  participant FE as Next.js ExcelGrid
  participant API as FastAPI
  participant DB as SQLite
  participant DGIP as SQL Server

  U->>FE: Login
  FE->>API: POST /auth/login
  API->>DB: Valida credenciales
  API->>DGIP: Enriquece perfil (graceful)
  API-->>FE: Usuario + token

  U->>FE: Abre formulario
  FE->>API: GET /plantillas/activa
  API-->>FE: campos + fases + grid
  FE->>FE: Renderiza grilla A–J / 1–114

  U->>FE: Edita celdas (path JSON)
  FE->>API: PATCH /formularios/{id} (debounce 800ms)
  API->>DB: Persistir JSON crudo

  U->>FE: Exportar Excel / PDF
  FE->>API: POST /formularios/export/excel (o /pdf)
  API-->>U: Descarga .xlsx / .pdf
```

### Interacción tipo Excel

- Encabezados de columna **A–J** y números de fila fijos (sticky, filas 1 a 114 en relación 1:1 con la plantilla oficial).
- Barra de fórmulas (`ƒx`) con dirección de celda activa.
- Celdas tipadas: texto, número, fecha, hora, email, boolean (SÍ/NO), enum (select), textarea y panel embebido en `B53` (`ObservacionesPanel`).
- Asistente paso a paso (*Wizard*) en la pestaña de inicio para el registro guiado de los datos de la empresa receptora.
- Filtro por fase (Fase 1–4 + Trazabilidad) sin abandonar el modelo de hoja.

---

## 10. API REST de referencia

Prefijo: `/api/v1`

| Método | Ruta | Descripción |
|--------|------|-------------|
| `POST` | `/auth/login` | Login (devuelve usuario con perfil enriquecido) |
| `GET` | `/auth/perfil/{uid}` | Perfil del usuario (enriquecido con datos DGIP) |
| `GET` | `/auth/usuarios` | Lista todos los usuarios registrados |
| `GET` | `/plantillas/activa` | Plantilla JSON activa |
| `GET` | `/plantillas/{version}` | Plantilla por versión |
| `GET` | `/formularios/tutor/{email}` | Formularios asignados a un tutor |
| `POST` | `/formularios` | Crea formulario nuevo (SQLite) |
| `GET` | `/formularios/{id}` | Obtiene formulario por ID |
| `PATCH` | `/formularios/{id}` | Auto-save, cambio de estado e historial |
| `DELETE` | `/formularios/{id}` | Elimina formulario |
| `POST` | `/formularios/migrar-historico` | Importa PDF histórico firmado y registra en `FileStorage` |
| `POST` | `/formularios/export/excel` | Genera `.xlsx` oficial desde JSON |
| `POST` | `/formularios/export/pdf` | Genera `.pdf` oficial desde la plantilla `.xlsx` |
| `POST` | `/formularios/extraer-pdf` | Extrae datos estructurados desde un PDF histórico |
| `POST` | `/formularios/matriz-excel/subir` | Importa libro matriz de prácticas |
| `GET` | `/formularios/matriz-excel/exportar` | Exporta matriz (3 hojas con KPIs y gráficos nativos) |
| `GET` | `/secretaria/kpis-comision` | **7 KPIs Comisión** (`semestre`, `modalidad`) + `estadisticas_acta` |
| `POST` | `/acta/generar-borrador` | Narrativa DeepSeek para el informe semestral |
| `POST` | `/acta/guardar` | Persiste `.docx` + historial `ActaDocumento` |

> Detalle del módulo KPI y Actas: [`docs/modulos/MODULO_KPI_COMISION.md`](docs/modulos/MODULO_KPI_COMISION.md).

---

## 11. Buenas prácticas aplicadas

| Práctica | Implementación |
|---|---|
| Type safety | Pydantic v2 (backend) + TypeScript estricto (frontend) |
| Separación de concerns | `domain` / `services` / `infrastructure` / `api` |
| Repository Pattern | Puertos abstractos; Local vs SQLite intercambiables vía DI |
| Env isolation & `_anchor()` | `.env` / `.env.local` gitignored; rutas ancladas a la raíz del monorepo |
| Schema flexibility | `Formulario.Datos` como JSON libre + `VersionPlantilla` |
| Geometría 1:1 | El JSON describe las celdas y merges exactos del `.xlsx` oficial |
| Sin secretos en repo | Credenciales en `.env`, nunca en el código |
| Graceful degradation | Si SQL Server (DGIP) falla, el sistema continúa operando con SQLite |
| Dockerización | Imágenes multi-stage optimizadas (standalone Next.js, slim Python + LibreOffice headless) |

---

## 12. Limitaciones conocidas

| Limitación | Detalle | Workaround / Estado |
|------------|---------|---------------------|
| **Exportación PDF (Docker vs Windows)** | En Docker (Linux) se utiliza `libreoffice-calc-nogui` (`pdf:calc_pdf_Export`), ya que `pywin32` (COM de Excel) es exclusivo de Windows. | Reconstruir imagen backend si se actualiza `Dockerfile`. Detalle en [`docs/mantenimiento/BITACORA_SOLUCIONES.md`](docs/mantenimiento/BITACORA_SOLUCIONES.md). |
| **SQLite en bind mount** | La BD SQLite vive en `./storage/database/epn_informes.db` en el host, montada en `/app/storage/database` dentro del contenedor. | Es visible y editable directamente desde Windows; no requiere `docker cp`. |
| **DGIP requiere setup inicial** | Las vistas `vw*` de SQL Server deben crearse ejecutando el script SQL la primera vez. Sin DGIP, KPI muestra «DGIP: no disponible» y usa fallbacks SQLite. | Ejecutar [`backend/scripts/setup_dgip_simulation.sql`](backend/scripts/setup_dgip_simulation.sql) y activar `DGIP_ENABLED=true`. |
| **Varias instancias Uvicorn** | Dos procesos en `:8000` dejan el login en espera sin error visible. | Mantener **una sola** terminal backend; matar procesos huérfanos del puerto. |
| **Lint frontend** | ~125 errores preexistentes (`no-explicit-any`, `react-hooks/set-state-in-effect`). No usable como gate de CI aún. | Revisar con `npm run lint` desde `frontend/` (ver [`docs/mantenimiento/CONSIDERACIONES_MANTENIMIENTO.md`](docs/mantenimiento/CONSIDERACIONES_MANTENIMIENTO.md)). |
| **Cobertura CPP en 0%** | Formularios `F_AA_119` sin campo `gestion`/CPP; el dato proviene principalmente de la matriz Excel. | Importar matriz o completar origen/gestión. |

---

## 13. Roadmap

- [x] Auth e integración por roles (Estudiante, Tutor, Secretaría)
- [x] Bloqueo de celdas por fase/rol (protección de hoja & Modo Dios del tutor)
- [x] Módulo de consulta de estudiantes e histórico de informes para Secretaría
- [x] Extractor avanzado de datos desde PDFs de informes físicos
- [x] **Dockerización completa** (Frontend, Backend con LibreOffice headless, SQL Server)
- [x] **Migración Firebase → SQLite** (persistencia local air-gapped en `storage/`)
- [x] **Integración DGIP** (SQL Server con vistas maestras `vw*`, degradación controlada)
- [x] **Actualización de plantilla Excel 1:1** (`F_AA_119_v4.xlsx` + mapeo JSON + panel embebido en `B53`)
- [x] **Módulo KPI Comisión** (7 indicadores, modalidades Laborales / Servicio a la Comunidad)
- [x] **Módulo Acta** alineado a las 7 gráficas + DeepSeek
- [x] **Centralización de `storage/` y `testing/`** (suites pytest y Vitest desacopladas)
- [ ] Editor admin de `config_plantillas` (CRUD visual del mapper)
- [ ] Firmas digitales / trazabilidad SAEW
- [ ] CI: GitHub Actions (pytest + `tsc` + lint) y deploy

---

## Documentación adicional

Toda la documentación técnica en [`docs/`](docs/README.md) está organizada en subcarpetas temáticas:

| Categoría | Archivo | Descripción |
|-----------|---------|-------------|
| **Índice** | [`docs/README.md`](docs/README.md) | Índice general navegable de toda la documentación |
| **Arquitectura** | [`docs/arquitectura/CONTEXTO_PROYECTO.md`](docs/arquitectura/CONTEXTO_PROYECTO.md) | Contexto técnico completo, arquitectura y reglas del sistema (fuente de verdad) |
| **Arquitectura** | [`docs/arquitectura/DICCIONARIO_DATOS.md`](docs/arquitectura/DICCIONARIO_DATOS.md) | Esquemas PascalCase de SQLite (`epn_informes.db`), vistas SQL Server (`vw*`) y usuarios seed |
| **Plantillas** | [`docs/plantillas/MAPEO_EXCEL_JSON_PLANTILLA.md`](docs/plantillas/MAPEO_EXCEL_JSON_PLANTILLA.md) | Arquitectura y contrato 1:1 Excel ↔ JSON ↔ UI/PDF (`F_AA_119`) |
| **Plantillas** | [`docs/plantillas/GUIA_CAMBIO_PLANTILLA.md`](docs/plantillas/GUIA_CAMBIO_PLANTILLA.md) | Protocolo operativo paso a paso para migrar la plantilla (`v4` → `v5`) |
| **Módulos** | [`docs/modulos/MODULO_KPI_COMISION.md`](docs/modulos/MODULO_KPI_COMISION.md) | 7 KPIs oficiales de Comisión (Hoja 3), modalidades, DGIP banner e integración con Acta IA |
| **Módulos (Excel)** | [`docs/modulos/informacionHojasExcel/HOJA1_FP002_PRACTICAS.md`](docs/modulos/informacionHojasExcel/HOJA1_FP002_PRACTICAS.md) | Especificación de la Hoja 1 (`FP002 PRACTICAS`: 31 columnas y catálogos) |
| **Módulos (Excel)** | [`docs/modulos/informacionHojasExcel/HOJA2_MONITOREO_PRACTICAS.md`](docs/modulos/informacionHojasExcel/HOJA2_MONITOREO_PRACTICAS.md) | Especificación de la Hoja 2 (`MONITOREO PRÁCTICAS`: 18 columnas y seguimientos) |
| **Módulos (Excel)** | [`docs/modulos/informacionHojasExcel/HOJA3_KPI_HISTORICO.md`](docs/modulos/informacionHojasExcel/HOJA3_KPI_HISTORICO.md) | Referencia estadística de la Hoja 3 del Excel histórico (`2025B`) |
| **Mantenimiento** | [`docs/mantenimiento/GUIA_DOCKER.md`](docs/mantenimiento/GUIA_DOCKER.md) | Guía de Docker, inicialización/reset de BD (SQL Server y SQLite), credenciales y hot-reload |
| **Mantenimiento** | [`docs/mantenimiento/CONSIDERACIONES_MANTENIMIENTO.md`](docs/mantenimiento/CONSIDERACIONES_MANTENIMIENTO.md) | **Obligatorio post-pull:** rutas `.env` (`_anchor`), migración `storage/`, linter y deuda técnica |
| **Mantenimiento** | [`docs/mantenimiento/BITACORA_SOLUCIONES.md`](docs/mantenimiento/BITACORA_SOLUCIONES.md) | Historial cronológico de problemas críticos encontrados y soluciones aplicadas |
| **Almacenamiento** | [`storage/README.md`](storage/README.md) | Estructura del almacenamiento centralizado (`templates/`, `database/`, `datafile/`, `generated/`) |
| **Pruebas** | [`ProjectArtifacts/TestCases/README.md`](ProjectArtifacts/TestCases/README.md) | Casos de prueba, fixtures y guía de pruebas automatizadas |

---

## Licencia y contacto

**Licencia de Uso Institucional EPN** — Todos los derechos reservados.  
Uso autorizado exclusivamente dentro del ámbito académico de la **Escuela Politécnica Nacional**, Facultad de Ingeniería en Sistemas e Informática. Ver [`LICENSE`](LICENSE) para los términos completos.

---

> **Principio de diseño:** si un cambio de formulario requiere editar componentes React o servicios Python con coordenadas fijas, el diseño se está violando. Actualice el mapper JSON en su lugar.
