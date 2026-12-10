# Documentación Técnica — EPN Informes de Prácticas Preprofesionales

Esta carpeta contiene toda la documentación técnica, arquitectónica y operativa del sistema, organizada en **4 subcarpetas temáticas**:

```text
docs/
├── README.md                                  # Índice general (este archivo)
├── arquitectura/
│   ├── CONTEXTO_PROYECTO.md                   # Contexto técnico integral, arquitectura y reglas del proyecto
│   └── DICCIONARIO_DATOS.md                   # Esquemas SQLite (epn_informes.db) y vistas SQL Server (DGIP)
├── plantillas/
│   ├── MAPEO_EXCEL_JSON_PLANTILLA.md          # Arquitectura 1:1 Excel ↔ JSON ↔ UI/PDF (F_AA_119)
│   └── GUIA_CAMBIO_PLANTILLA.md               # Protocolo operativo para cambiar versión (v4 → v5)
├── modulos/
│   ├── MODULO_KPI_COMISION.md                 # Módulo KPI (Hoja 3: 7 indicadores de Comisión) y Acta IA
│   └── informacionHojasExcel/                 # Referencia de estructura del Excel Matriz (2025B)
│       ├── HOJA1_FP002_PRACTICAS.md           # Hoja 1: FP002 Prácticas (31 columnas y catálogos)
│       ├── HOJA2_MONITOREO_PRACTICAS.md       # Hoja 2: Monitoreo Prácticas (18 columnas y seguimientos)
│       └── HOJA3_KPI_HISTORICO.md             # Hoja 3: Estadísticas históricas del Excel fuente
└── mantenimiento/
    ├── GUIA_DOCKER.md                         # Entorno Docker, reset de BD (SQL Server/SQLite), credenciales y hot-reload
    ├── CONSIDERACIONES_MANTENIMIENTO.md       # Pasos obligatorios post-pull, rutas _anchor(), testing/ y deuda técnica
    └── BITACORA_SOLUCIONES.md                 # Historial cronológico de problemas críticos y soluciones aplicadas
```

---

## Guía rápida por necesidad

| Si necesitas... | Lee este documento |
|---|---|
| Entender la arquitectura general, roles y flujo de datos | [`arquitectura/CONTEXTO_PROYECTO.md`](./arquitectura/CONTEXTO_PROYECTO.md) |
| Consultar tablas SQLite, vistas SQL Server (`vw*`) o usuarios semilla | [`arquitectura/DICCIONARIO_DATOS.md`](./arquitectura/DICCIONARIO_DATOS.md) |
| Entender cómo funciona la grilla Excel 1:1 y el panel de `B53` | [`plantillas/MAPEO_EXCEL_JSON_PLANTILLA.md`](./plantillas/MAPEO_EXCEL_JSON_PLANTILLA.md) |
| Actualizar el formulario oficial `.xlsx` a una nueva versión (`v5`) | [`plantillas/GUIA_CAMBIO_PLANTILLA.md`](./plantillas/GUIA_CAMBIO_PLANTILLA.md) |
| Modificar los 7 KPIs de Comisión o la generación de Actas con DeepSeek | [`modulos/MODULO_KPI_COMISION.md`](./modulos/MODULO_KPI_COMISION.md) |
| Levantar Docker, resetear bases de datos o arrancar en hot-reload | [`mantenimiento/GUIA_DOCKER.md`](./mantenimiento/GUIA_DOCKER.md) |
| Configurar `.env` tras un `git pull`, migrar `storage/` o correr tests | [`mantenimiento/CONSIDERACIONES_MANTENIMIENTO.md`](./mantenimiento/CONSIDERACIONES_MANTENIMIENTO.md) |
| Revisar cómo se resolvieron bugs críticos históricos | [`mantenimiento/BITACORA_SOLUCIONES.md`](./mantenimiento/BITACORA_SOLUCIONES.md) |
