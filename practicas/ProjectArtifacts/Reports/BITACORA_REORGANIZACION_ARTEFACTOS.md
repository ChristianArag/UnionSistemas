# Bitácora de Reorganización de Artefactos del Proyecto

> **Fecha original:** 27 de Julio, 2026  
> **Actualización:** Octubre, 2026 (Consolidación con la estructura de `storage/`, depuración de artefactos obsoletos y reorganización de `docs/`).  
> **Proyecto:** EPN Informes de Prácticas Preprofesionales (`practicas_preprofesionales_sistema`).

---

## 📌 Resumen Ejecutivo

Este documento registra la reestructuración inicial del repositorio orientada a ordenar la raíz, crear el directorio central de artefactos [`ProjectArtifacts/`](../README.md) y clasificar los archivos históricos de desarrollo.

> [!NOTE]
> Con la evolución posterior del proyecto, el almacenamiento persistente se consolidó en [`storage/`](../../storage/README.md) y la documentación técnica oficial se estructuró en subcarpetas temáticas en [`docs/`](../../docs/README.md). Los artefactos auxiliares de trabajo fueron depurados y renombrados para alinearse con el estándar de nomenclatura del repositorio.

---

## 🛠️ Organización de Artefactos del Proyecto (`ProjectArtifacts/`)

La carpeta `ProjectArtifacts/` organiza los recursos auxiliares del ciclo de vida del software en 5 áreas (estado post-depuración Octubre 2026):

- **`Requirements/`**:
  - `REQUERIMIENTOS_SISTEMA.md`: Especificación canónica de requisitos funcionales (RF-01 a RF-14) y no funcionales (RNF-01 a RNF-07).
- **`Design/`**:
  - `ESPECIFICACION_CARGA_PDF_HISTORICOS.md`: Especificación funcional del módulo de ingestión de PDFs históricos (renombrado desde `funcionalidad.md`).
  - `README.md`: Resumen de patrones de diseño UI/UX (Wizard, Grilla 1:1, Observaciones B53, etc.).
- **`Diagrams/`**:
  - `arquitectura_sistema.dio`: Diagramas multi-página en Draw.io (Infraestructura, Arquitectura y Modelo Relacional).
  - `README.md`: Diagramas renderizables en Mermaid (Infraestructura, Ciclo de Vida, Pipeline 1:1).
- **`Reports/`**:
  - `BITACORA_REORGANIZACION_ARTEFACTOS.md`: Este documento (renombrado desde `REPORTE_LIMPIEZA_Y_CAMBIOS.md`).
- **`TestCases/`**:
  - `samples/`: Formularios F_AA_119 reales (PDFs firmados y plantillas XLSX vacía/completa).
  - `fixtures/esquema_formulario.json`: Esquema estructural JSON del formulario F_AA_119_v4.

---

## 📂 Organización de Scripts de Backend (`backend/scripts/`)

Se clasificaron los scripts de mantenimiento y soporte:
- **Scripts principales (`backend/scripts/`):**
  - `setup_dgip_simulation.sql`: Script DDL para recrear la BD DGIP y vistas `vw*` en SQL Server.
  - `setup_sqlite_schema.sql`: Script DDL para el esquema SQLite local.
  - `seed_usuarios.py`: Población de usuarios semilla iniciales con contraseña `epn2026`.
  - `migrate_storage_layout.py`: Script idempotente de migración hacia `storage/`.
- **Scripts de auditoría y diagnóstico (`backend/scripts/` y `backend/scratch/`):**
  - Scripts para auditar plantillas, merges y normalizar catálogos institucionales.
