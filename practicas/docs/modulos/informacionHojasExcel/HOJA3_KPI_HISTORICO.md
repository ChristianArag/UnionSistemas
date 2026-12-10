# Estructura de datos — Hoja 3: Estadísticas (Excel Histórico 2025B)

> **Nota arquitectónica:** Este archivo documenta la **Hoja 3 del Excel histórico** (`PRÁCTICAS BASE DE DATOS 2025B.xlsx`), que contenía 10 bloques estadísticos y gráficos dinámicos sobre los 308 registros del período `2025B`.
>
> En el **sistema web actual**, la Hoja 3 del Módulo KPI implementa los **7 KPIs oficiales de la Comisión** documentados en [`../MODULO_KPI_COMISION.md`](../MODULO_KPI_COMISION.md) y definidos en `shared/acta_plantilla.json`.

---

## 1. Información general del Excel histórico

| Elemento | Información |
| --- | --- |
| Archivo | `PRÁCTICAS BASE DE DATOS 2025B.xlsx` (Hoja `Estadísticas`) |
| Rango utilizado | 299 filas × 3 columnas (sin tabla formal de Excel) |
| Bloques estadísticos y gráficos | 10 bloques (7 gráficos de barras, 2 circulares, 1 circular 3D) |
| Total general de prácticas (2025B) | **308 registros** |

---

## 2. Resumen de los 10 bloques estadísticos (Período 2025B)

| # | Bloque en Hoja 3 | Distribución registrada en 2025B (Base = 308) | Observaciones de normalización |
| --: | --- | --- | --- |
| 1 | **Entidad receptora** | EPN (177), Banco Solidario (6), NTT-DATA (6), Banco Pichincha (5), Schlumberger (5), BIESS (4), otros | Se calcula por `GROUP BY entidad_receptora_id` sobre Hoja 1. |
| 2 | **Tutor académico** | Ordoñez H. (16), Carrera I. (15), Loachamín M. (15), Larco E. (14), Anchundia C. (14), otros | El Excel tenía duplicados por tildes/títulos (`PhD.`, `MSc.`); requiere normalizar por ID/email. |
| 3 | **Tipo de práctica** | **Laboral:** 157 (51,0 %) · **Servicio a la Comunidad:** 151 (49,0 %) | Equivalente al filtro de modalidad en el Módulo KPI actual. |
| 4 | **Convalidación** | **No:** 263 (85,4 %) · **Sí:** 45 (14,6 %) | Derivado de `Practica.convalidacion`. |
| 5 | **Tipo de convalidación** | No aplica (263), Dirección de asociaciones estudiantiles (35), Experiencia Laboral (6), Juntas receptoras del voto (2), Representación estudiantil (1), Coro/selecciones (1) | Suma 45 convalidaciones activas + 263 "No aplica". |
| 6 | **Convenio / Proyecto** | **89 estudiantes** vinculados a **17 proyectos/convenios** (ej. *PVIF-24-03 Inclusión Digital*: 43, *PVI-DICC-2025-01 Programadores del Futuro*: 20, *Schlumberger*: 5, *BIESS*: 3) | No suma 308 porque solo contabiliza prácticas asociadas a un convenio o proyecto específico. |
| 7 | **Gestión** | **Autogestión:** 274 (89,0 %) · **Gestión CPP:** 34 (11,0 %) | Base del KPI 2 (Cobertura Institucional CPP vs Autogestión). |
| 8 | **Pagadas (Remuneración)** | **No:** 246 (79,9 %) · **Sí:** 62 (20,1 %) | Insumo para el KPI 7 (Ranking de Partners Estratégicos). |
| 9 | **Estado** | **Finalizada:** 231 (75,0 %) · **En curso:** 77 (25,0 %) | Insumo para el KPI 5 (Eficacia de Culminación). |
| 10 | **Carrera** | **Software:** 207 (67,2 %) · **Computación:** 100 (32,5 %) · **Ciencia de Datos e IA:** 1 (0,3 %) | Derivado del perfil del estudiante. |

---

## 3. Conclusión de diseño para la plataforma web

La Hoja 3 **no requiere tablas propias en la base de datos**: es una capa de agregación y visualización en tiempo real calculada por el backend (`KpiComisionService` en `backend/app/services/kpi_service.py`) a partir de los datos de las Hojas 1 y 2 almacenados en SQLite y enriquecidos opcionalmente con DGIP.
