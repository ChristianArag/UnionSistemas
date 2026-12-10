# CONTEXTO DEL PROYECTO — EPN Informes de Prácticas Preprofesionales

> **Documento de referencia canónica para IAs y desarrolladores**. Lee este archivo ANTES de modificar el repositorio.
>
> **Última actualización:** 2026-10-21 — Documentación reorganizada por subcarpetas en `docs/`, rutas `storage/` consolidadas y exportación PDF en Docker mediante LibreOffice (`calc_pdf_Export`).

---

## 1. ¿Qué es este proyecto?

Sistema web **data-driven** para gestionar el **Formulario Institucional F_AA_119** de Prácticas Preprofesionales y Comunitarias de la **Escuela Politécnica Nacional (EPN)**.

La UI imita una **hoja de cálculo Excel interactiva** en el navegador. Tanto la interfaz como la exportación al `.xlsx` y `.pdf` oficiales se generan desde un documento de configuración JSON (`config_plantillas`) — **no hay coordenadas de celdas hardcodeadas en el código**.

Además incluye:

- **Módulo KPI & Matriz** (Secretaría): Hojas 1–2 operativas + **Hoja 3 con 7 KPIs oficiales de la Comisión** y **7 gráficos openpyxl nativos en la exportación Excel**, filtrables por modalidad (**Laborales** vs **Servicio Comunitario / a la Comunidad**). Detalle en [`../modulos/MODULO_KPI_COMISION.md`](../modulos/MODULO_KPI_COMISION.md).
- **Módulo Acta / Informe Semestral (.docx con IA)**: redacción con DeepSeek sobre las **mismas 7 gráficas** (`shared/acta_plantilla.json`) con detección y sincronización automática de semestres.

### Visión clave
> Si el formulario institucional cambia de versión (v4 → v5), **solo se actualiza el JSON de configuración y la plantilla `.xlsx`**. Cero cambios de código en React ni en FastAPI.

---

## 2. Stack tecnológico

### 2.1 Topología de desarrollo activa (hot-reload)

| Componente | Motor / Tecnología | Host / Puerto | Comportamiento |
| :--- | :--- | :--- | :--- |
| **SQL Server (DGIP)** | Docker (`azure-sql-edge`) | `localhost:14333` | Opcional. Vistas `vw*`. Si está apagado → KPI muestra «DGIP: no disponible». |
| **SQLite (Transaccional)** | `aiosqlite` + SQLAlchemy | `storage/database/epn_informes.db` | Usuarios, formularios, matriz importada, `FileStorage`, `ActaDocumento`. |
| **Backend API** | FastAPI / Python 3.11+ | `localhost:8000` | **Una sola** instancia Uvicorn `--reload`. |
| **Frontend UI** | Next.js 16 (TypeScript / React) | `localhost:3000` | `npm run dev` (Turbopack). Auth 100% REST. |

### 2.2 Stack completo

| Capa | Tecnología | Propósito |
|------|-----------|-----------|
| **Infraestructura** | Docker & Docker Compose | Contenedores para Frontend, Backend y BD |
| **Frontend** | Next.js 16 + React + TypeScript + Tailwind | UI tipo Excel interactivo + asistente Wizard en inicio de proceso |
| **Backend** | FastAPI (Python 3.11+) | API REST + generación Excel/PDF + validaciones |
| **Generación Excel / PDF** | openpyxl + LibreOffice / Excel COM | Inyecta valores en la plantilla oficial `.xlsx` y convierte a PDF |
| **Generación Word / IA** | python-docx, matplotlib, httpx | Generación de Actas `.docx` e integración LLM DeepSeek |
| **Extracción PDF** | pdfplumber + pypdf | Extracción de datos desde PDFs históricos |
| **Base de Datos (Principal)** | SQLite + SQLAlchemy (Async) | Persistencia de formularios, usuarios, archivos y actas |
| **Base de Datos (Externa)** | SQL Server (Azure SQL Edge) | Integración DGIP (Datos Maestros autoritativos) |
| **Auth** | FastAPI Auth + Seed SQLite | Login local sin dependencias externas (Firebase eliminado) |

---

## 3. Roles de usuario (ACTIVOS)

| Rol | Código | Descripción |
|-----|--------|-------------|
| **Estudiante** | `estudiante` | Rellena su informe de prácticas en la grilla Excel (y wizard de empresa). Tiene autonomía para enviarlo al tutor y a secretaría. |
| **Tutor Académico** | `tutor` | Revisa el informe, puede editar **todo** el documento (Modo Dios), y deja comentarios. Devuelve con observaciones al estudiante. |
| **Secretaría** | `secretaria` | Revisión administrativa final (aprueba o devuelve). Gestiona histórico de PDFs, Módulo KPI (7 indicadores) y Módulo Acta con IA. |

```typescript
// frontend/src/components/dashboard/SecretariaDashboard.tsx
const SECRETARIA_TABS = ["approvals", "consult", "kpi", "acta", "template", "holidays"]
```

---

## 4. Arquitectura de Datos

El detalle completo de tablas, columnas, vistas y usuarios semilla se encuentra en [`DICCIONARIO_DATOS.md`](./DICCIONARIO_DATOS.md).

- **SQLite (`storage/database/epn_informes.db`):** Tablas `Usuario`, `Formulario`, `FormularioDetalle`, `FileStorage` y `ActaDocumento` (con 6 columnas de auditoría transversal). Expuesto mediante bind mounts en Docker (`./storage/database`, `./storage/datafile`, `./storage/generated`).
- **SQL Server (Simulación DGIP):** Vistas `vwAlumno`, `vwTutor`, `vwCarrera`, `vwAsignatura`, `vwCarreraAsignatura`, `vwConvenio`, `vwProyectoInvestigacion`, `vwProyectoVinculacion`. Consultadas vía `pymssql` dentro de `asyncio.to_thread` con *graceful degradation* si `DGIP_ENABLED=false` o el contenedor no responde.
- **Firebase (ELIMINADO):** Autenticación mediante `sessionStorage` + `/api/v1/auth/login` y sincronización mediante HTTP REST (`fetch` + polling).

---

## 5. Ciclo de vida de un formulario y Auto-save

```text
[borrador]               → Estudiante edita libremente (auto-save vía PATCH con debounce 800ms)
    ↓ Estudiante envía
[en_revision]            → Tutor puede ver y editar TODO (Modo Dios).
    ↓ Tutor devuelve con comentario
[devuelto_por_tutor]     → Estudiante ve banner VERDE con comentario ("👁 Ver informe") y sigue editando.
    ↓ Estudiante (re)envía cuando está listo
[en_revision_secretaria] → Secretaría revisa en FormPreviewView. Puede aprobar o devolver.
    ↓ Secretaría devuelve
[devuelto_por_secretaria]→ Banner NARANJA ("✏️ Corregir y reenviar").
    ↓ Secretaría aprueba
[aprobado]               → Banner verde. Proceso finalizado.
```

---

## 6. Módulos de Secretaría: KPI Comisión y Acta Semestral (IA)

- **Módulo KPI — Comisión (Hoja 3):** Documentado en [`../modulos/MODULO_KPI_COMISION.md`](../modulos/MODULO_KPI_COMISION.md).
  - Backend: `kpi_service.py` + `GET /api/v1/secretaria/kpis-comision?semestre=&modalidad=laborales|comunitario|todos`.
  - Frontend: `KpiTab.tsx` (Hojas 1 y 2) + `KpiHoja3Comision.tsx` (7 paneles KPI).
  - Equivalencia de modalidad: «Servicio a la Comunidad» (matriz) ≡ «SERVICIO_COMUNITARIO» (F_AA_119).
- **Módulo Acta (.docx + DeepSeek):** Integrado en `ActaTab.tsx`.
  - Usa las mismas **7 gráficas** oficiales definidas en `shared/acta_plantilla.json`.
  - Genera análisis narrativo formal con DeepSeek a partir de `estadisticas_acta` (sin inventar cifras), previsualiza en editor A4 y guarda el `.docx` registrándolo en `ActaDocumento`.

---

## 7. API REST del Backend FastAPI (`/api/v1`)

| Método | Ruta | Descripción |
|--------|------|-------------|
| `POST` | `/auth/login` | Login local (SQLite; no bloquea por DGIP) |
| `GET` | `/auth/perfil/{uid}` | Perfil enriquecido con DGIP en hilo aparte + timeout |
| `GET` | `/auth/usuarios` | Lista usuarios registrados |
| `GET` | `/plantillas/activa` | Plantilla JSON activa (`plantilla_F_AA_119_v4.json`) |
| `GET` | `/formularios/tutor/{email}` | Formularios asignados al tutor |
| `POST` / `GET` / `PATCH` / `DELETE` | `/formularios/...` | CRUD, auto-save, cambio de estado e historial |
| `POST` | `/formularios/migrar-historico` | Importa PDF histórico firmado + registro en `FileStorage` |
| `POST` | `/formularios/export/excel` | Genera `.xlsx` oficial (`openpyxl`) |
| `POST` | `/formularios/export/pdf` | Genera `.pdf` oficial (LibreOffice / Excel COM) |
| `POST` | `/formularios/extraer-pdf` | Extracción estructurada desde PDF (`pdfplumber`) |
| `POST` / `GET` | `/formularios/matriz-excel/...` | Importar (`subir`) / Exportar (`exportar`) matriz de 3 hojas |
| `GET` | `/secretaria/kpis-comision` | **7 KPIs Comisión** (+ `estadisticas_acta`) |
| `POST` | `/acta/generar-borrador` | Narrativa IA (DeepSeek) |
| `POST` | `/acta/guardar` | Guarda `.docx` + historial en `ActaDocumento` |

---

## 8. Estructura del Proyecto

```text
practicas_preprofesionales_sistema/
├── docker-compose.yml
├── README.md
├── docs/
│   ├── README.md                              # Índice general de documentación
│   ├── arquitectura/
│   │   ├── CONTEXTO_PROYECTO.md               # Este archivo
│   │   └── DICCIONARIO_DATOS.md               # Esquemas SQLite y vistas DGIP
│   ├── plantillas/
│   │   ├── MAPEO_EXCEL_JSON_PLANTILLA.md      # Mapeo 1:1 Excel ↔ JSON ↔ UI/PDF
│   │   └── GUIA_CAMBIO_PLANTILLA.md           # Protocolo de cambio v4 → v5
│   ├── modulos/
│   │   ├── MODULO_KPI_COMISION.md             # 7 KPIs Comisión y Acta
│   │   └── informacionHojasExcel/             # Referencia del Excel Matriz 2025B
│   └── mantenimiento/
│       ├── GUIA_DOCKER.md                     # Docker, reset BD, credenciales y hot-reload
│       ├── CONSIDERACIONES_MANTENIMIENTO.md   # Pasos post-pull, rutas _anchor y deuda técnica
│       └── BITACORA_SOLUCIONES.md             # Historial de problemas críticos y soluciones
├── backend/                                   # FastAPI (solo código de aplicación y scripts)
├── frontend/                                  # Next.js 16 (solo código de aplicación)
├── storage/                                   # database/, templates/, datafile/, generated/
├── testing/                                   # backend/ (pytest) y frontend/ (Vitest)
└── shared/                                    # config/plantilla_F_AA_119_v4.json, acta_plantilla.json
```

---

## 9. Gotchas importantes para IAs

1. **Rutas `.env` ancladas al monorepo:** Relativas a la raíz sin `./` ni `../` (resueltas por `_anchor()` en `backend/app/core/config.py`). Usar `sqlite_url_resolved`. Ver [`../mantenimiento/CONSIDERACIONES_MANTENIMIENTO.md`](../mantenimiento/CONSIDERACIONES_MANTENIMIENTO.md).
2. **Pruebas fuera de código fuente:** Toda prueba vive en `testing/backend/` y `testing/frontend/`. Nunca crear `tests/` o `__tests__/` dentro de `backend/` o `frontend/`.
3. **Geometría 1:1 de Plantilla:** No insertar filas físicas para campos `ui_only`. Los campos extra (almuerzo/remuneración) se embeben en `B53` (`observaciones_panel`). Ver [`../plantillas/MAPEO_EXCEL_JSON_PLANTILLA.md`](../plantillas/MAPEO_EXCEL_JSON_PLANTILLA.md).
4. **DGIP no bloqueante:** Nunca llamar `pymssql` síncrono en el event loop sin `asyncio.to_thread`.
5. **Una sola instancia Uvicorn en `:8000`:** Múltiples procesos huérfanos en el puerto 8000 dejan el login en espera infinita.
6. **Timeout de API en Frontend:** El cliente HTTP (`frontend/src/lib/api.ts`) usa 60s de timeout general para soportar cálculos pesados de KPIs y actas.
7. **Modalidad comunitaria:** Incluir *Comunidad* / *Servicio a la Comunidad*, no solo el substring `COMUNIT`.
8. **Encoding JSON:** Al modificar `plantilla_F_AA_119_v4.json` con scripts, escribir siempre en UTF-8 con Python (`ensure_ascii=False`), nunca con `Set-Content` de PowerShell.
