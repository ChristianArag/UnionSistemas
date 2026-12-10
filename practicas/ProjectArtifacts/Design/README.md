# Design — Artefactos de Diseño y Especificaciones UI/UX

Esta carpeta contiene las especificaciones funcionales, decisiones de experiencia de usuario (UX) y diseño de componentes de la plataforma.

---

## Contenido de la Carpeta

| Documento | Descripción | Estado |
|-----------|-------------|--------|
| [`ESPECIFICACION_CARGA_PDF_HISTORICOS.md`](./ESPECIFICACION_CARGA_PDF_HISTORICOS.md) | Especificación funcional del flujo de carga de informes históricos en PDF (extracción, deduplicación SHA-256, modal de revisión y persistencia en `FileStorage`). | ✅ Implementado |

---

## Patrones y Componentes de Diseño Principales

1. **Grilla Interactiva 1:1 (`ExcelGrid`):**
   - Diseñada para emular el entorno mental de una hoja de cálculo institucional (filas 1..114, columnas A..J, barra de fórmulas `ƒx`, celdas tipadas).
   - Panel embebido en celda `B53` (`ObservacionesPanel`) para capturar datos adicionales (almuerzo, práctica remunerada) sin quebrar la geometría oficial.

2. **Asistente Wizard para Registro de Empresa:**
   - Ubicado en la pestaña del estudiante ("Notificación de Inicio de Prácticas").
   - Transforma un bloque denso de 9 campos en un asistente secuencial paso a paso con barra de progreso para evitar sobrecarga cognitiva y errores de digitación.

3. **Modal de Revisión de Históricos (`HistoricoPdfModal`):**
   - Interfaz de previsualización que permite a Secretaría cotejar y corregir los datos extraídos del PDF firmado antes de persistir el registro en la base de datos.

4. **Visor de Expediente y Consulta de Estudiantes (`ConsultarEstudiantesTab`):**
   - Tarjetas minimalistas con navegación hacia expediente individual, contadores independientes de horas aprobadas (Servicio Comunitario vs. Laborales) y apertura directa en el visor `FormPreviewView`.

5. **Módulo KPI y Editor de Actas A4 (`KpiHoja3Comision`, `ActaTab`):**
   - Tablero con 7 paneles visuales con gráficos interactivos (`Recharts`) y editor en pantalla que replica una hoja formato A4 con integración a IA DeepSeek.

---

> Para los diagramas de arquitectura, modelos relacionales y archivos `.dio` (Draw.io), consultar la carpeta hermana [`../Diagrams/`](../Diagrams/README.md).
