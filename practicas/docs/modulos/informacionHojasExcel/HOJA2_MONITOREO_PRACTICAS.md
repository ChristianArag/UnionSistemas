# Estructura de datos — Hoja 2: MONITOREO PRÁCTICAS

> **Nota:** Las entidades base (`Estudiante`, `TutorAcademico`) y los catálogos compartidos (`PeriodoAcademico`, `TipoConvalidacion`, `Alerta`, `Estado`, `Documentos`) están definidos en [`HOJA1_FP002_PRACTICAS.md`](./HOJA1_FP002_PRACTICAS.md). Este documento describe únicamente las columnas y particularidades propias del seguimiento en la **Hoja 2**.

## 1. Información general

| Elemento | Información |
| --- | --- |
| Archivo fuente de referencia | `PRÁCTICAS BASE DE DATOS 2025B.xlsx` |
| Hoja analizada | `MONITOREO PRÁCTICAS` |
| Tabla formal de Excel | `Tabla4` (`A1:R308`, listas auxiliares en `Y2:AB53`) |
| Número de campos principales | 18 |
| Propósito | Monitorear el avance, seguimientos (1.º y 2.º), documentación, memorandos y cumplimiento |

---

## 2. Tabla principal: `MonitoreoPractica` (18 columnas)

| # | Campo original en Excel | Campo BD sugerido | Descripción |
| --: | --- | --- | --- |
| 1 | NOMBRE DEL ESTUDIANTE | `estudiante_id` | Estudiante monitoreado (FK a `Estudiante`) |
| 2 | PERIODO | `periodo_academico_id` | Período académico (`2025A`, `2025B`) |
| 3 | CONVALIDACIÓN | `convalidacion` | Booleano (`SI` / `NO`) |
| 4 | TIPO DE CONVALIDACIÓN | `tipo_convalidacion_id` | FK al catálogo `TipoConvalidacion` (ver [`HOJA1_FP002_PRACTICAS.md`](./HOJA1_FP002_PRACTICAS.md)) |
| 5 | Tutor | `tutor_academico_id` | FK a `TutorAcademico` (~52 tutores en lista `Y2:Y53`) |
| 6 | FECHA DE INICIO | `fecha_inicio` | Fecha de inicio de la práctica |
| 7 | 1er SEGUIMIENTO | `primer_seguimiento` | Estado del 1.er seguimiento (`Pendiente`, `Realizada`, `Regularización`) |
| 8 | ALERTA | `alerta_primer_seguimiento` | Alerta asociada al 1.er seguimiento |
| 9 | 2do SEGUIMIENTO | `segundo_seguimiento` | Estado del 2.º seguimiento (`Pendiente`, `Realizada`, `Regularización`) |
| 10 | ALERTA2 | `alerta_segundo_seguimiento` | Alerta asociada al 2.º seguimiento |
| 11 | FECHA DE FIN | `fecha_fin` | Fecha de finalización de la práctica |
| 12 | ESTADO4 | `estado` | Estado general (`En curso`, `Finalizada`, `Pendiente`) |
| 13 | FECHA ESPERADO DE DOCUMENTOS | `fecha_esperada_documentos` | Fecha o condición esperada (`No aplica`, `en curso` o fecha) |
| 14 | DOCUMENTOS | `estado_documentos` | Estado documental (`Entregado`, `En curso`, `Pendiente`) |
| 15 | ALERTA | `alerta_documentos` | Alerta relacionada con documentación |
| 16 | Memorando | `memorando` | Código de memorando (ej. `EPN-FISSD-2025-0178-O`, `Regularización`, `no aplica`) |
| 17 | CUMPLIMIENTO | `cumplimiento` | Booleano (`Sí` / vacío) |
| 18 | Columna1 | `observacion_seguimiento` | Notas textuales de comunicaciones y correos de seguimiento |

---

## 3. Normalización específica de la Hoja 2

### 3.1 Desacoplamiento de `Seguimiento` (1:N)
En lugar de columnas fijas (`1er SEGUIMIENTO`, `2do SEGUIMIENTO`), en un modelo relacional se representa mediante una entidad `Seguimiento`:
- Campos: `id`, `monitoreo_id`, `numero_seguimiento` (`1`, `2`, …), `estado_id` (`Pendiente` | `Realizada` | `Regularización`), `alerta_id`, `fecha_seguimiento`.

### 3.2 Limpieza e inconsistencias detectadas en el Excel fuente
- **`FECHA ESPERADO DE DOCUMENTOS`:** En el Excel mezcla textos (`"No aplica"`, `"en curso"`) con fechas; debe tratarse como texto libre o separarse de `estado_documentos`.
- **Variaciones ortográficas y de capitalización:** Valores como `entregado`/`Entregado`, `finalizado`/`Finalizada` o variantes sin tilde en `TIPO DE CONVALIDACIÓN` se normalizan al importar la matriz.
- **`Columna1`:** Carece de encabezado semántico en `Tabla4`; corresponde a `observacion_seguimiento`.

---

## 4. Diferencia conceptual entre Hoja 1 y Hoja 2

| Aspecto | Hoja 1 (`FP002 PRACTICAS`) | Hoja 2 (`MONITOREO PRÁCTICAS`) |
| --- | --- | --- |
| **Objetivo** | Registro administrativo inicial de la práctica | Seguimiento continuo y cierre documental |
| **Datos exclusivos** | Entidad receptora, representante, área, jefe inmediato, horas, actividades, convenio/proyecto, gestión CPP, remuneración, fechas de validación/aprobación CPP | 1.er y 2.º seguimiento, alertas por etapa, fecha esperada de documentos, número de memorando, bandera de cumplimiento y bitácora de correos (`Columna1`) |
| **Vínculo** | Una práctica registrada en la Hoja 1 corresponde al registro monitoreado en la Hoja 2 para el mismo estudiante y período. |
