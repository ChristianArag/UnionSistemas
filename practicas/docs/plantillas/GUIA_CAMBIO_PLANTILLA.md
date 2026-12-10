# Guía de Cambio de Plantilla — Sistema EPN Informes de Prácticas

> **Plantilla activa de referencia:** `F_AA_119_v4.xlsx`  
> **Prerrequisito de lectura:** [`MAPEO_EXCEL_JSON_PLANTILLA.md`](./MAPEO_EXCEL_JSON_PLANTILLA.md) (explica la arquitectura de 3 capas, la relación 1:1 y la anatomía del JSON).

Este documento describe el **protocolo operativo paso a paso** para actualizar o migrar la plantilla oficial del formulario `F_AA_119` (por ejemplo, de `v4` a `v5`) sin modificar código en React ni en FastAPI.

---

## 1. Cuándo ejecutar este protocolo

Ejecuta este protocolo cuando:
- ✅ La DGIP emite una nueva versión oficial del formulario `F_AA_119` (`v5`, `v6`, …).
- ✅ Se reordenan secciones o se añaden/eliminan filas en la plantilla institucional `.xlsx`.
- ✅ Se requiere añadir nuevos campos de captura para KPIs (`ui_only: true` + `ui_embed`).

**No ejecutes este protocolo** si solo cambia la lógica de cálculo de KPIs, estilos CSS de la interfaz o reglas del flujo de aprobación.

---

## 2. Protocolo paso a paso

### PASO 1 — Colocar e inspeccionar la nueva plantilla `.xlsx`

1. Copia el archivo oficial limpio en `storage/templates/F_AA_119_v5.xlsx`.
2. Inspecciona sus dimensiones, celdas con contenido y rangos combinados (`merges`) desde Python:

```powershell
cd backend
.\.venv\Scripts\python.exe -c "
from openpyxl import load_workbook
wb = load_workbook('../storage/templates/F_AA_119_v5.xlsx')
ws = wb['FORMULARIO'] if 'FORMULARIO' in wb.sheetnames else wb.active
print('Max row:', ws.max_row, '| Max col:', ws.max_column)
print('Total merges:', len(ws.merged_cells.ranges))
for row in ws.iter_rows():
    vals = [(c.coordinate, c.value) for c in row if c.value is not None]
    if vals:
        print(' ', vals)
"
```

### PASO 2 — Respaldar la versión anterior y crear el nuevo JSON

```powershell
Copy-Item shared/config/plantilla_F_AA_119_v4.json shared/config/plantilla_F_AA_119_v5.json
```

En `shared/config/plantilla_F_AA_119_v5.json`, actualiza la cabecera:
```json
{
  "id": "F_AA_119_v5",
  "version": "F_AA_119_v5",
  "activa": true,
  "plantilla_xlsx_path": "storage/templates/F_AA_119_v5.xlsx",
  "grid": {
    "max_col": "J",
    "max_row": 114,
    "hidden_rows": [17, 18]
  }
}
```
> [!WARNING]
> Cambia `"activa": false` en `plantilla_F_AA_119_v4.json` y actualiza `LOCAL_CONFIG_PATH` / `DEFAULT_PLANTILLA_VERSION` en `backend/.env` si pasa a ser la versión por defecto.

### PASO 3 — Sincronizar `merges`, `etiquetas_estaticas` y `campos` (1:1)

Siguiendo las reglas de [`MAPEO_EXCEL_JSON_PLANTILLA.md`](./MAPEO_EXCEL_JSON_PLANTILLA.md):
1. **Sincronizar `merges`:** Extrae todos los rangos combinados de la hoja `FORMULARIO` (`A–J`) y actualiza el arreglo `merges` del JSON. Asegúrate de que los encabezados de sección tengan merge a ancho completo (`A{n}:J{n}`).
2. **Actualizar coordenadas:** Para cada etiqueta o campo que haya cambiado de posición en el nuevo `.xlsx`, actualiza `celda`, `pdf_celda`, `fila_ui` y `columna_ui` apuntando siempre a la celda **master** (superior-izquierda) del merge. Mantén intacto el `path` para preservar compatibilidad con formularios históricos.
3. **Campos exclusivos de UI (`ui_only`):** No insertes filas físicas que desplacen el resto del documento. Configúralos con `"ui_only": true` y embébelos en la celda oficial correspondiente (como `observaciones_panel` en `B53`).
4. **Guardar siempre en UTF-8 con Python:**
   ```python
   path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
   ```

### PASO 4 — Scripts de apoyo e inspección en `backend/scripts/`

| Script | Propósito |
|--------|-----------|
| `audit_plantilla_vs_xlsx.py` | Compara coordenadas, merges y etiquetas del JSON contra el `.xlsx` oficial. |
| `sync_plantilla_official_merges.py` | Sincroniza los rangos `merges` del archivo `.xlsx` hacia el JSON. |
| `restore_plantilla_1to1_embed_obs.py` | Restaura la alineación 1:1 y el embebido de campos `ui_only` en `B53`. |
| `promote_actualizado_template.py` | Promueve una plantilla actualizada limpiando textos de ayuda en celdas editables. |

> [!NOTE]
> Si el bloque "Registro de Actividades de Seguimiento" cambió de fila inicial en el nuevo `.xlsx`, verifica la constante `_SEGUIMIENTO_START_ROW` en `backend/app/services/pdf_generator.py`.

---

## 3. Verificación y Checklist de Aceptación

1. **Suite automatizada:**
   ```powershell
   cd testing\backend
   ..\..\backend\.venv\Scripts\python.exe -m pytest -q
   ```
2. **Prueba funcional en UI y exportación:**
   - [ ] La grilla web renderiza todas las secciones sin celdas divididas ni desfasadas.
   - [ ] Los campos `ui_only` (almuerzo y remuneración) se muestran en el panel de `B53` y se guardan en SQLite.
   - [ ] El archivo descargado en **Exportar Excel (`.xlsx`)** y **Exportar PDF (`.pdf`)** conserva exactamente la estructura y paginación oficial, con las observaciones compuestas en `B53` y el encabezado institucional solo en la primera página.

---

## 4. Rollback (revertir un cambio)

Si se detecta algún desfase tras activar una nueva versión:
1. Restaura `"activa": true` en la versión anterior del JSON y `"activa": false` en la nueva.
2. Verifica que `LOCAL_CONFIG_PATH` en `backend/.env` apunte al JSON estable.
3. Si trabajas con contenedores, reinicia el backend: `docker compose up -d --build backend`.
