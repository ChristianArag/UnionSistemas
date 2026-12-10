# Estructura de datos — Hoja 1: FP002 PRACTICAS

## 1. Información general

| Elemento | Información |
| --- | --- |
| Archivo fuente de referencia | `PRÁCTICAS BASE DE DATOS 2025B.xlsx` |
| Hoja analizada | `FP002 PRACTICAS` (Formulario `FP-002`: Plan de Prácticas Preprofesionales) |
| Tabla formal de Excel | `Tabla1` (`A6:AE314`, listas auxiliares en `AI:AQ`) |
| Número de campos principales | 31 |
| Tipo de información | Registro administrativo y seguimiento inicial de prácticas preprofesionales |

---

## 2. Tabla principal: `Practica` (31 columnas)

| # | Campo original en Excel | Campo BD sugerido | Descripción |
| --: | --- | --- | --- |
| 1 | ID Nº | `id` | Identificador único de la práctica |
| 2 | Nombre del estudiante | `estudiante_id` | Estudiante asociado a la práctica |
| 3 | % de créditos aprobados | `porcentaje_creditos_aprobados` | Porcentaje de créditos aprobados |
| 4 | Horas realizadas | `horas_realizadas` | Número de horas realizadas |
| 5 | Tipo de Práctica | `tipo_practica_id` | `Laboral` o `Servicio a la Comunidad` |
| 6 | Entidad receptora | `entidad_receptora_id` | Empresa o institución receptora |
| 7 | Representante Legal / Director del Proyecto | `representante_legal` | Representante legal o director del proyecto |
| 8 | Tutor Académico | `tutor_academico_id` | Tutor académico responsable |
| 9 | Contacto | `contacto` | Teléfono u otros datos de contacto |
| 10 | Área / departamento | `area_departamento` | Área donde se desarrolla la práctica |
| 11 | Jefe inmediato | `jefe_inmediato` | Responsable directo del estudiante |
| 12 | Actividades sugeridas a realizar | `actividades_sugeridas` | Actividades previstas |
| 13 | Fecha de Inicio | `fecha_inicio` | Fecha de inicio de la práctica |
| 14 | Fecha estimada de Fin | `fecha_fin_estimada` | Fecha prevista para finalizar |
| 15 | Periodo académico | `periodo_academico_id` | Período académico (`2025A`, `2025B`, …) |
| 16 | Convalidación | `convalidacion` | Indica si la práctica es convalidada (`Sí`/`No`) |
| 17 | Tipo de Convalidación | `tipo_convalidacion_id` | Modalidad o motivo de convalidación |
| 18 | Nombre del Convenio / Proyecto | `nombre_convenio_proyecto` | Convenio o proyecto relacionado |
| 19 | Gestión | `gestion_id` | Forma de gestión (`Autogestión` / `Gestión CPP`) |
| 20 | Pagadas | `pagada` | Indica si la práctica es remunerada (`Sí`/`No`) |
| 21 | Remuneración | `remuneracion` | Valor económico de la remuneración |
| 22 | Carrera | `carrera_id` | Carrera académica del estudiante |
| 23 | Estado | `estado_id` | Estado actual (`En curso` / `Finalizada`) |
| 24 | Documentos | `documentos_id` | Estado documental (`Entregado`, `Pendiente`, `Corregir`) |
| 25 | Alerta | `alerta_id` | Alerta activa (`Enviar correo al Tutor` / `Ninguna`) |
| 26 | Físicos / Electrónicos | `tipo_documento_id` | Tipo de documentación (`Físico` / `Electrónico`) |
| 27 | Fecha Ingreso documentos | `fecha_ingreso_documentos` | Fecha de recepción de documentos |
| 28 | Fecha de Validación por la CPP | `fecha_validacion_cpp` | Fecha de validación por la comisión |
| 29 | Fecha de aprobación sesión CPP | `fecha_aprobacion_cpp` | Fecha de aprobación en sesión CPP |
| 30 | Fecha Registro en el Sistema | `fecha_registro_sistema` | Fecha de registro en el sistema |
| 31 | Observación | `observacion` | Información adicional |

---

## 3. Entidades principales relacionadas

| Entidad | Campos clave | Relación con `Practica` |
| --- | --- | --- |
| **`Estudiante`** | `id`, `nombre`, `correo_institucional`, `carrera_id`, `porcentaje_creditos_aprobados` | `1:N` (fuente de autocompletado en login) |
| **`EntidadReceptora`** | `id`, `nombre`, `representante_legal`, `contacto` | `1:N` |
| **`TutorAcademico`** | `id`, `nombre`, `correo`, `grado_academico`, `contacto` | `1:N` |

---

## 4. Catálogos de valores controlados (compartidos con Hoja 2)

| Catálogo | Valores oficiales en plantilla |
| --- | --- |
| **`TipoPractica`** | `1`: Laboral · `2`: Servicio a la Comunidad |
| **`PeriodoAcademico`** | `2025A`, `2025B` |
| **`Carrera`** | `(RRA20) Software`, `(RRA20) Computación`, `(RRA20) Ciencia de Datos e Inteligencia Artificial`, `(RRA20) Sistemas de Información` |
| **`Gestion`** | `Autogestión`, `Gestión CPP` |
| **`Estado`** | `En curso`, `Finalizada` (y `Pendiente` en Hoja 2) |
| **`Documentos`** | `Entregado`, `Pendiente`, `Corregir` (y `En curso` en Hoja 2) |
| **`Alerta`** | `Enviar correo al Tutor`, `Ninguna` |
| **`TipoDocumento`** | `Físico`, `Electrónico` |
| **Booleanos (`Sí`/`No`)** | `Convalidacion`, `Pagada` |

### Catálogo `TipoConvalidacion` (16 modalidades)
1. Cursos y Seminarios Profesionales
2. Participación estudiantil en actividades académicas, de gestión, de colaboración en eventos académicos, y colaboración en actividades de investigación
3. Dirección de ramas de organizaciones estudiantiles académicas
4. Representación de la Institución en competencias académicas
5. Dirección de ramas de organizaciones estudiantiles
6. Estudiantes mentores
7. Experiencia Laboral
8. Clubes académicos
9. No aplica
10. Participación estudiantil en actividades de vinculación
11. Representación Estudiantil
12. Clubes no académicos
13. Coro, grupo de cámara; y selecciones deportivas y culturales
14. Actividades solidarias y de cooperación
15. Participación en la dirección de asociaciones de estudiantes
16. Participación en juntas receptoras del voto

---

## 5. Modelo relacional conceptual unificado (Hojas 1 y 2)

```text
BD_PRACTICAS
├── estudiante (id, nombre, correo_institucional, porcentaje_creditos_aprobados, carrera_id)
├── entidad_receptora (id, nombre, representante_legal, contacto)
├── tutor_academico (id, nombre, correo, contacto)
├── practica (Hoja 1: datos administrativos, convenio/proyecto, gestión, horas, fechas CPP)
├── monitoreo_practica (Hoja 2: estado general, estado documentos, memorando, cumplimiento, observación)
│   └── seguimiento (1..N seguimientos: numero_seguimiento, estado_id, alerta_id, fecha)
└── catalogos (carrera, tipo_practica, periodo_academico, tipo_convalidacion, gestion, estado, documentos, alerta, tipo_documento)
```
