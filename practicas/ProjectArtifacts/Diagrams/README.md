# Diagrams — Diagramas de Arquitectura y Flujos

Esta carpeta centraliza los diagramas visuales y modelos técnicos del sistema.

---

## Archivos de Diagrama Disponibles

| Archivo | Formato | Contenido |
|---------|---------|-----------|
| [`arquitectura_sistema.dio`](./arquitectura_sistema.dio) | Draw.io (XML) | **Página 1:** Infraestructura, Docker y Almacenamiento `storage/`.<br>**Página 2:** Arquitectura general y comunicación REST.<br>**Página 3:** Rediseño Relacional de Base de Datos (entidades SQLite y vistas DGIP). |

---

## Diagramas Renderizables (Mermaid)

### 1. Diagrama de Contenedores e Infraestructura

```mermaid
flowchart TB
    subgraph Host["Máquina Host (Windows / Linux)"]
        subgraph Docker["Entorno Docker Compose"]
            FE["epn_frontend<br/>Node.js 20-alpine<br/>Next.js 16 (Puerto 3000)"]
            BE["epn_backend<br/>Python 3.11-slim + LibreOffice<br/>FastAPI / Uvicorn (Puerto 8000)"]
            SQL["epn_sqlserver<br/>Azure SQL Edge<br/>Puerto interno 1433 / externo 14333"]
        end

        subgraph Storage["Almacenamiento Persistente (storage/)"]
            DB[("epn_informes.db<br/>(Bind mount: storage/database)")]
            PDFs[("PDFs firmados<br/>(Bind mount: storage/datafile)")]
            GEN[("Exportables XLSX/PDF/DOCX<br/>(Bind mount: storage/generated)")]
            TPL["Plantillas F_AA_119_v4.xlsx<br/>(storage/templates)"]
        end
    end

    FE -->|"HTTP REST /api/v1 (fetch)"| BE
    BE -->|"SQLAlchemy Async (aiosqlite)"| DB
    BE -->|"Lectura / Escritura"| PDFs
    BE -->|"Generación con openpyxl/python-docx"| GEN
    BE -->|"Plantilla base"| TPL
    BE -->|"pymssql (asyncio.to_thread)"| SQL
```

---

### 2. Diagrama de Ciclo de Vida del Formulario F_AA_119

```mermaid
stateDiagram-v2
    [*] --> borrador: Estudiante crea formulario
    borrador --> en_revision: Estudiante envía a revisión
    borrador --> borrador: Auto-guardado (PATCH 800ms)

    en_revision --> devuelto_por_tutor: Tutor devuelve con observaciones
    devuelto_por_tutor --> en_revision: Estudiante subsana y reenvía
    en_revision --> en_revision_secretaria: Estudiante envía a Secretaría

    en_revision_secretaria --> devuelto_por_secretaria: Secretaría devuelve
    devuelto_por_secretaria --> en_revision_secretaria: Estudiante corrige y reenvía
    en_revision_secretaria --> aprobado: Secretaría aprueba informe

    [*] --> aprobado: Ingestión Histórica PDF (vía Secretaría)
    aprobado --> [*]: Registro archivado en expediente
```

---

### 3. Pipeline de Generación e Inyección 1:1

```mermaid
flowchart LR
    CFG["shared/config/plantilla_F_AA_119_v4.json"]
    XLS["storage/templates/F_AA_119_v4.xlsx"]
    DATA["Datos JSON (Formulario.Datos)"]

    CFG -->|"merges, labels, coords 1:1"| UI["Next.js ExcelGrid (React)"]
    DATA -->|"Valores por path"| UI
    UI -->|"Edición y Auto-save"| DATA

    CFG -->|"Coordenadas de celda"| GEN["Generador openpyxl"]
    XLS -->|"Plantilla oficial limpia"| GEN
    DATA -->|"Inyección en celdas"| GEN
    GEN -->|"Exportación final"| OUT_XLS[".xlsx Descargable"]
    GEN -->|"LibreOffice headless"| OUT_PDF[".pdf Oficial"]
```
