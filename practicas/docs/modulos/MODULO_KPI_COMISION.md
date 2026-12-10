# Módulo KPI — Comisión de Prácticas (Hoja 3)

> **Última actualización:** 2026-10-21  
> Complementa [`../arquitectura/CONTEXTO_PROYECTO.md`](../arquitectura/CONTEXTO_PROYECTO.md) y el [`README.md`](../../README.md) raíz.

---

## 1. Visión

El **Módulo KPI & Matriz de Prácticas** (rol Secretaría) presenta un libro tipo Excel con **3 hojas**:

| Hoja | Contenido | Fuente principal |
|------|-----------|------------------|
| **1 — FP002 Prácticas** | Tabla operativa (hasta 31 columnas) | Formularios SQLite + matriz Excel importada (`fp002`). Ref: [`informacionHojasExcel/HOJA1_FP002_PRACTICAS.md`](./informacionHojasExcel/HOJA1_FP002_PRACTICAS.md) |
| **2 — Monitoreo** | Seguimiento / columnas de monitoreo | `monitoreo` / matriz. Ref: [`informacionHojasExcel/HOJA2_MONITOREO_PRACTICAS.md`](./informacionHojasExcel/HOJA2_MONITOREO_PRACTICAS.md) |
| **3 — KPIs Comisión** | **7 indicadores oficiales** de la Comisión | `GET /api/v1/secretaria/kpis-comision` |

La Hoja 3 **ya no** replica las 10–11 tablas dinámicas del Excel histórico ([`informacionHojasExcel/HOJA3_KPI_HISTORICO.md`](./informacionHojasExcel/HOJA3_KPI_HISTORICO.md)), sino que implementa los **7 KPIs oficiales de Comisión** alineados a `shared/acta_plantilla.json` → `graficas_kpi_disponibles`.

---

## 2. Los 7 KPIs oficiales

| # | ID Acta | Título | Qué mide |
|---|---------|--------|----------|
| 1 | `listFormalizacion` | Formalización y Relacionamiento Estratégico | Convenio/proyecto vs autogestión |
| 2 | `listCobertura` | Cobertura Institucional (CPP vs Autogestión) | Gestión = Convocatoria CPP vs resto |
| 3 | `listSostenibilidad` | Sostenibilidad de la Red | Proyectos/convenios multiuso (varios estudiantes) |
| 4 | `listTechStack` | Calidad y Pertinencia Académica (Tech Stack) | Tecnologías detectadas en habilidades/actividades |
| 5 | `listEficacia` | Eficacia de Culminación del Trámite | Estudiantes `finalizado` / matrícula (DGIP o fallback) |
| 6 | `listEficiencia` | Eficiencia Operativa del Proceso | Días comisión vs días proceso |
| 7 | `listPartners` | Ranking de Partners Estratégicos | Score = 3×remuneradas + 1×no remuneradas |

---

## 3. Filtros de vista

### 3.1 Modalidad (obligatoria en UI)
Dos botones independientes en Hoja 3:
- **Prácticas Laborales** → `modalidad=laborales`
- **Servicio Comunitario / a la Comunidad** → `modalidad=comunitario`

Son **equivalentes** como comunitarias:
- `SERVICIO_COMUNITARIO` / `SERVICIO COMUNITARIO` (formulario F_AA_119)
- `Servicio a la Comunidad` (columna Tipo de la **matriz Excel**)
- Variantes con *comunitario(a/s)* / *comunidad*

Clasificación en `backend/app/services/kpi_service.py` → `_is_tipo_comunitario()` / `_filter_by_modalidad()`.

### 3.2 Semestre
Filtro del encabezado del módulo KPI (`TODOS` o periodo derivado). Si el formulario no trae `periodo_academico`, se **deriva** de fechas de práctica o `creado_en` (EPN: ene–jul → `YYYYA`, ago–dic → `YYYYB`).

---

## 4. Fuentes de datos y DGIP

| Origen | Uso en KPI |
|--------|------------|
| **SQLite** `Formulario.Datos` (F_AA_119) | Relación institucional, entidad, habilidades, estados, fechas |
| **Matriz Excel** (`origen_carga=migracion_excel_matriz`, bloque `fp002`) | `tipo_practica`, `gestion` (CPP), periodo, empresa, etc. |
| **PDF histórico** | Formularios migrados; mismos extractores |
| **DGIP (SQL Server)** | Opcional: códigos estratégicos + conteo matriculados |

### Banner “DGIP: no disponible”
Significa que `DGIP_ENABLED=false` o que SQL Server no responde al *ping*. **No es un error de Hoja 3**: los 7 KPIs se calculan igual con SQLite:
- Formalización acepta cualquier código de convenio/proyecto registrado en el formulario.
- Eficacia usa como denominador los **estudiantes únicos** de la vista (fallback).

---

## 5. Piezas Técnicas (Backend y Frontend)

| Capa | Archivo | Rol |
|------|---------|-----|
| **Backend** | `backend/app/services/kpi_service.py` (`KpiComisionService`) | Cálculo de los 7 KPIs y `estadisticas_acta` (con consultas DGIP en `asyncio.to_thread`) |
| **Backend** | `backend/app/api/routes/kpis.py` | `GET /api/v1/secretaria/kpis-comision?semestre=&modalidad=` |
| **Tests** | `testing/backend/test_kpi_comision.py` | Pruebas unitarias de los 7 KPIs y normalización de modalidades |
| **Config** | `shared/acta_plantilla.json` | Definición de `graficas_kpi_disponibles` (7 gráficas) |
| **Frontend** | `frontend/src/components/tabs/KpiTab.tsx` | Contenedor del libro de 3 hojas y exportación de matriz |
| **Frontend** | `frontend/src/components/tabs/KpiHoja3Comision.tsx` | Renderizado de los 7 paneles KPI y selector de modalidad |
| **Frontend** | `frontend/src/components/ui/KpiCharts.tsx` | Componentes de gráficas (`PieChart`, `HorizontalBarChart`) |
| **Frontend** | `frontend/src/components/tabs/ActaTab.tsx` | Generador de Acta Semestral `.docx` + narrativa DeepSeek |
