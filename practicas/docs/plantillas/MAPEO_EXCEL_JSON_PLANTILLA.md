# Mapeo Excel → JSON → Plantilla online (F_AA_119)

> **Estado de referencia:** formulario online **1:1** con el Excel oficial (visualización e impresión exactas).  
> **Plantilla activa:** `F_AA_119_v4`  
> **XLSX oficial:** `storage/templates/F_AA_119_v4.xlsx`  
> **JSON de configuración:** `shared/config/plantilla_F_AA_119_v4.json`

Este documento detalla cómo el formulario Excel institucional se describe en el JSON de plantilla y cómo ese JSON se interpreta en la grilla web y en el exportador PDF/XLSX sin romper el layout oficial. Para el protocolo operativo de migración a una nueva versión (ej. `v4` → `v5`), consulta [`GUIA_CAMBIO_PLANTILLA.md`](./GUIA_CAMBIO_PLANTILLA.md).

---

## 1. Arquitectura en tres capas

```text
┌─────────────────────────────────────────────────────────────────────────┐
│  CAPA A — Plantilla Excel oficial (.xlsx)                               │
│  • Filas 1..114, columnas A..J                                          │
│  • Merges, textos de etiqueta, placeholders (hh:mm, 0, DD/MM/AAAA)      │
│  • Es la referencia visual y de impresión (Excel → PDF)                 │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │  se describe en
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  CAPA B — ConfigPlantilla (JSON)                                        │
│  • merges, etiquetas_estaticas, campos, grid, fases                     │
│  • Cada campo tiene path (datos) + celda (coordenada Excel)             │
│  • NO guarda valores del estudiante; solo el "plano" del formulario     │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │  se consume por
              ┌─────────────────┴─────────────────┐
              ▼                                   ▼
┌──────────────────────────┐        ┌──────────────────────────────────────┐
│ CAPA C1 — UI online      │        │ CAPA C2 — Export Excel/PDF           │
│ ExcelGrid                │        │ openpyxl + LibreOffice / Excel COM   │
│ Lee JSON → pinta celdas  │        │ Lee JSON + datos → escribe XLSX      │
│ Edita datos por `path`   │        │ Convierte XLSX → PDF                 │
└──────────────────────────┘        └──────────────────────────────────────┘
```

### Separación crítica: plantilla vs datos

| Concepto | Dónde vive | Ejemplo |
|----------|------------|---------|
| Etiqueta fija "Razón Social:" | JSON → `etiquetas_estaticas` | celda `A10` |
| Valor editable de la empresa | JSON → `campos[].path` + SQLite `Datos` | `fase_1_registro_estudiante.entidad_receptora.razon_social` en celda `C10` |
| Merge `A20:J20` | JSON → `merges` **y** el `.xlsx` | Título de sección unificado |
| Almuerzo / pasantía remunerada | `campos` con `ui_only: true` + panel en `B53` | Se guardan en `Datos`; en PDF se **componen** dentro de Observaciones (`B53`) |

---

## 2. Archivos clave y flujo de lectura

| Archivo | Responsabilidad |
|---------|-----------------|
| `storage/templates/F_AA_119_v4.xlsx` | Hoja `FORMULARIO`: layout oficial para exportación |
| `shared/config/plantilla_F_AA_119_v4.json` | Mapeo completo UI + exportación |
| `backend/app/infrastructure/repositories.py` (`LocalPlantillaRepository`) | Carga el JSON (`USE_LOCAL_CONFIG=true`), recarga automáticamente si cambia el `mtime` |
| `GET /api/v1/plantillas/activa` | Entrega el JSON validado con Pydantic `ConfigPlantilla` al frontend |
| `frontend/src/components/excel/ExcelGrid.tsx` | Renderiza la grilla junto con `excelGridHelpers.ts` (`buildMergeMaps`, `buildCellMap`) |
| `frontend/src/components/excel/ObservacionesPanel.tsx` | Controles embebidos de almuerzo y remuneración dentro de `B53` |
| `backend/app/services/pdf_generator.py` / `excel_generator.py` | Inyección de datos en el `.xlsx` oficial y conversión a PDF |

### Cadena UI
1. `SpreadsheetWorkspace` solicita la plantilla activa (`GET /api/v1/plantillas/activa`).
2. `ExcelGrid` calcula `buildMergeMaps(config.merges)` y `buildCellMap(config, ...)`.
3. Recorre filas `1 … grid.max_row` (**114**), omitiendo `grid.hidden_rows` (**17 y 18**).
4. Cada celda editable lee y escribe mediante `getByPath(data, campo.path)` / `setByPath(...)`.

### Cadena PDF / Excel
1. El backend abre `storage/templates/F_AA_119_v4.xlsx`.
2. Por cada `campo` con `ui_only !== true`, escribe `get_by_path(datos, campo.path)` en `campo.pdf_celda || campo.celda` (siempre top-left del merge).
3. En `B53`, `_inject_observaciones_compuestas` concatena almuerzo + remuneración + texto libre de observaciones.
4. Ajusta alturas de `textarea`, fija `print_area = "A1:J114"`, márgenes `0.4"` y `print_title_rows = None` (encabezado solo en la primera página), y exporta con LibreOffice (`pdf:calc_pdf_Export`) o Excel COM.

---

## 3. Anatomía del JSON de plantilla

### 3.1 Metadatos y `grid`
```json
{
  "id": "F_AA_119_v4",
  "version": "F_AA_119_v4",
  "plantilla_xlsx_path": "storage/templates/F_AA_119_v4.xlsx",
  "grid": {
    "max_col": "J",
    "max_row": 114,
    "hidden_rows": [17, 18],
    "column_widths": { "A": 13.85, "B": 12.57 }
  }
}
```
- `hidden_rows`: Filas que existen en el `.xlsx`/PDF pero se ocultan en la web (ej. 17–18: "Tutor General / Específico") **sin desplazar** las coordenadas posteriores.

### 3.2 `merges`
Lista de rangos combinados idénticos a Excel (`A20:J20`, `B53:J53`, `A54:G54`, `H54:J54`, `A55:J55`, `A96:J96`). `buildMergeMaps` marca la celda superior-izquierda como **master** (`colSpan`, `rowSpan`) y oculta las celdas cubiertas (`covered`).

### 3.3 `etiquetas_estaticas`
Textos no editables (`titulo_institucion`, `titulo`, `seccion`, `subtitulo`, `aviso`, `label`) que se pintan en la coordenada master sin guardarse en `Datos`.

### 3.4 `campos` (bindings editables)
```json
{
  "path": "fase_1_registro_estudiante.entidad_receptora.razon_social",
  "celda": "C10",
  "pdf_celda": "C10",
  "label": "Razón Social",
  "tipo": "string",
  "fase": "fase_1_registro_estudiante",
  "requerido": true,
  "columna_ui": "C",
  "fila_ui": 10,
  "ui_only": false
}
```

| Propiedad | Rol |
|-----------|-----|
| `path` | Ruta invariable en el JSON `Datos` del informe |
| `celda` | Coordenada en la grilla web y en el `.xlsx` (relación 1:1) |
| `pdf_celda` | Coordenada explícita en el `.xlsx` oficial si difiere de `celda` (`null` = usa `celda`) |
| `tipo` | `string`, `textarea`, `time`, `number`, `enum`, `boolean`, `date`, `mark` |
| `ui_only` | `true` = solo existe para captura web/KPIs; **nunca** se inyecta como celda independiente en Excel/PDF |
| `ui_embed` | Renderizado embebido especial (ej. `"observaciones_panel"` en `B53`) |

---

## 4. Principio 1:1 y patrón de extensión en `B53`

- **Geometría idéntica:** Excel oficial, grilla web y área de impresión PDF comparten exactamente las filas `1..114` y columnas `A..J`.
- **Prohibido insertar filas físicas para campos extra:** Insertar filas desplaza `B53` (Observaciones), `A54` (Total horas) y `A96` (Firmas), rompiendo los merges.
- **Embebido en `B53` (`ObservacionesPanel`):** Los campos adicionales para KPIs (`considera_hora_almuerzo`, `horas_almuerzo`, `practica_remunerada`, `valor_mensual_cancelado`) tienen `ui_only: true` y `ui_embed: "observaciones_panel"` apuntando a `B53`. En la web se muestran como controles integrados dentro de `B53`, y en el PDF se concatenan automáticamente al texto de Observaciones en la misma celda `B53`.

### Coordenadas ancla de referencia (`F_AA_119_v4`)

| Significado | Celda | Merge esperado | Notas |
|-------------|-------|----------------|-------|
| Institución | `A3` | `A3:J3` | Etiqueta `titulo_institucion` |
| Observaciones (valor + panel) | `B53` | `B53:J53` | Embed UI + texto compuesto en PDF |
| Nº total horas (label / valor) | `A54` / `H54` | `A54:G54` / `H54:J54` | Etiqueta + Campo calculado |
| Principales actividades (label / texto) | `A55` / `A56` | `A55:J55` / `A56:J56` | Etiqueta + Campo `textarea` |
| Habilidades (label / texto) | `A57` / `A58` | `A57:J57` / `A58:J58` | Etiqueta + Campo `textarea` |
| Aviso comisión / Firmas | `A91` / `A96` | `A91:J91` / `A96:J96` | Secciones a ancho completo |

---

## 5. Errores históricos y cómo evitarlos

| Síntoma | Causa | Solución aplicada |
|---------|-------|-------------------|
| Formulario desfasado / firmas partidas | Filas `ui_only` insertadas desplazando fila 53+ | Mantener relación 1:1 y embeber campos extra en `B53` |
| Filas 54–55 o 96 "divididas" en blanco | Faltaban merges `A54:G54`, `H54:J54`, `A55:J55`, `A96:J96` | Sincronizar `merges` entre el `.xlsx` y el JSON |
| Caracteres corruptos (`POLIT├ëCNICA`) | JSON guardado con codificación Windows en PowerShell | Escribir el JSON exclusivamente en UTF-8 con Python (`ensure_ascii=False`) |
| Encabezado EPN repetido en todas las páginas PDF | `print_title_rows = "1:8"` | Fijar `print_title_rows = None` en `pdf_generator.py` |
| Filas 17–18 vacías en la web | Filas oficiales sin uso en flujo digital | Ocultar con `hidden_rows: [17, 18]` sin borrarlas del `.xlsx` |
