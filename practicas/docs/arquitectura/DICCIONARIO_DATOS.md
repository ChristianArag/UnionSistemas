# Diccionario de Datos: EPN Informes de Prácticas

Este documento es la referencia canónica de tablas, vistas, campos, tipos de datos y registros semilla existentes en las bases de datos del sistema, siguiendo el estándar **PascalCase en singular**.

---

## 1. Base de Datos Externa (SQL Server — DGIP)

SQL Server actúa como la fuente oficial de información maestra (solo lectura para el backend). La comunicación se realiza consumiendo **vistas** (`vw*`) definidas en [`backend/scripts/setup_dgip_simulation.sql`](../../backend/scripts/setup_dgip_simulation.sql).

### 1.1 Vistas y Campos

| Vista | Campo | Tipo de Dato | Descripción |
| :--- | :--- | :--- | :--- |
| **vwAlumno** | `idAlumno` | INT | PK original de la tabla. |
| | `Cedula` | NVARCHAR(20) | Identificación del estudiante. |
| | `Nombres` | NVARCHAR(128) | Nombres completos. |
| | `Apellidos` | NVARCHAR(128) | Apellidos completos. |
| | `Carrera` | NVARCHAR(128) | Programa de estudio. |
| | `CreditosAprobados` | INT | Total de créditos aprobados. |
| | `TutorEmail` | NVARCHAR(128) | Correo del tutor académico asignado. |
| | `Estado` | NVARCHAR(20) | `'Activo'` o `'Inactivo'`. |
| | `Observacion` | NVARCHAR(500) | Observación complementaria. |
| **vwTutor** | `idTutor` | INT | PK original de la tabla. |
| | `Cedula` | NVARCHAR(20) | Identificación del tutor. |
| | `Email` | NVARCHAR(128) | Correo institucional. |
| | `Nombres` | NVARCHAR(128) | Nombres completos. |
| | `Apellidos` | NVARCHAR(128) | Apellidos completos. |
| | `Estado` | NVARCHAR(20) | `'Activo'` o `'Inactivo'`. |
| | `Observacion` | NVARCHAR(500) | Observación complementaria. |
| **vwCarrera** | `idCarrera` | INT | PK original. |
| | `NombreCarrera` | NVARCHAR(128) | Nombre de la carrera. |
| | `Facultad` | NVARCHAR(128) | Facultad a la que pertenece. |
| | `Estado` | NVARCHAR(20) | `'Activo'` o `'Inactivo'`. |
| | `Observacion` | NVARCHAR(500) | Observación complementaria. |
| **vwAsignatura** | `idAsignatura` | INT | PK original. |
| | `CodigoAsignatura` | NVARCHAR(20) | Código de la materia (ej. `ISIS-001`). |
| | `NombreAsignatura` | NVARCHAR(128) | Nombre de la asignatura. |
| | `Estado` | NVARCHAR(20) | `'Activo'` o `'Inactivo'`. |
| | `Observacion` | NVARCHAR(500) | Observación complementaria. |
| **vwCarreraAsignatura** | `idCarreraAsignatura` | INT | PK de relación carrera–asignatura. |
| | `idCarrera` | INT | FK hacia `vwCarrera`. |
| | `idAsignatura` | INT | FK hacia `vwAsignatura`. |
| | `Estado` | NVARCHAR(20) | `'Activo'` o `'Inactivo'`. |
| | `Observacion` | NVARCHAR(500) | Observación complementaria. |
| **vwConvenio** | `idConvenio` | INT | PK original. |
| | `NumeroConvenio` | NVARCHAR(50) | Código del convenio. |
| | `Empresa` | NVARCHAR(256) | Entidad receptora. |
| | `FechaInicio` | DATE | Inicio de vigencia. |
| | `FechaFin` | DATE | Fin de vigencia. |
| | `Estado` | NVARCHAR(20) | `'Activo'` o `'Inactivo'`. |
| | `Observacion` | NVARCHAR(500) | Observación complementaria. |
| **vwProyectoInvestigacion** | `idProyectoInvestigacion` | INT | PK original. |
| | `CodigoProyecto` | NVARCHAR(50) | Código del proyecto (ej. `PI-2025-001`). |
| | `NombreProyecto` | NVARCHAR(256) | Título del proyecto de investigación. |
| | `FechaInicio` / `FechaFin` | DATE | Vigencia del proyecto. |
| | `Estado` | NVARCHAR(20) | `'Activo'` o `'Inactivo'`. |
| | `Observacion` | NVARCHAR(500) | Observación complementaria. |
| **vwProyectoVinculacion** | `idProyectoVinculacion` | INT | PK original. |
| | `CodigoProyecto` | NVARCHAR(50) | Código del proyecto (ej. `PV-2025-001`). |
| | `NombreProyecto` | NVARCHAR(256) | Título del proyecto de vinculación. |
| | `FechaInicio` / `FechaFin` | DATE | Vigencia del proyecto. |
| | `Estado` | NVARCHAR(20) | `'Activo'` o `'Inactivo'`. |
| | `Observacion` | NVARCHAR(500) | Observación complementaria. |

### 1.2 Datos Maestros de Prueba (Seed DGIP)

- **Alumnos** (tutor asignado: `carlos.andrade@epn.edu.ec`):
  - Genesis Daena Vasconez Rios (`1723456789`, Sistemas, 180 créditos)
  - Miguel Angel Torres Salazar (`1734567890`, Sistemas, 165 créditos)
  - Valeria Alejandra Mora Cifuentes (`1745678901`, Computación, 172 créditos)
  - Diana Estefanía Mora Cifuentes (`1799999999`, Electrónica, 105 créditos)
- **Tutores:** Carlos Eduardo Andrade Morales (`carlos.andrade@epn.edu.ec`, `1712345678`)
- **Convenios Activos:** `CONV-2026-001` (Tech Solutions S.A.), `CONV-2026-002` (Banco Pichincha C.A.), `CONV-2026-003` (Corporación Favorita C.A.), `CONV-2026-004` (EPMAPS), `CONV-2026-005` (Kruger Corp).
- **Proyectos (PI / PV):** `PI-2025-001` (IA y ML Aplicado a la Salud), `PI-2025-002` (Modelos de Ciberseguridad), `PV-2025-001` (Transformación Digital para Comunidades), `PV-2025-002` (Desarrollo Web para PyMEs).

---

## 2. Base de Datos Local (SQLite — `storage/database/epn_informes.db`)

SQLite gestiona la persistencia transaccional. Toda tabla incluye los 6 campos transversales de auditoría: `FechaCreacion`, `FechaModificacion`, `idUsuarioCrea`, `idUsuarioModifica`, `EsEliminado`, `IpModificacion`. El DDL completo se encuentra en [`backend/scripts/setup_sqlite_schema.sql`](../../backend/scripts/setup_sqlite_schema.sql).

### 2.1 Tablas y Campos

| Tabla | Campo | Tipo de Dato | Descripción |
| :--- | :--- | :--- | :--- |
| **Usuario** | `idUsuario` | VARCHAR(50) | UUID del usuario (PK). |
| | `Email` | VARCHAR(100) | Correo institucional (Único). |
| | `PasswordHash` | VARCHAR(255) | Hash de contraseña para login local. |
| | `Nombres` / `Apellidos` | VARCHAR(100) | Nombres y apellidos del usuario. |
| | `Rol` | VARCHAR(20) | `'estudiante'`, `'tutor'`, `'secretaria'`. |
| | `Cedula` | VARCHAR(15) | Identificación. |
| | `Carrera` / `Facultad` | VARCHAR(100) | Información académica (enriquecida desde DGIP). |
| | `CreditosAprobados` | INT | Créditos aprobados. |
| | `TutorAcademico` | VARCHAR(100) | Correo del tutor asignado. |
| | `Estado` | VARCHAR(20) | `'Activo'` o `'Inactivo'`. |
| **Formulario** | `idFormulario` | VARCHAR(50) | UUID del informe (PK). |
| | `VersionPlantilla`| VARCHAR(20) | Versión del formato (ej. `F_AA_119_v4`). |
| | `Estado` | VARCHAR(50) | Flujo: `'borrador'`, `'en_revision'`, `'devuelto_por_tutor'`, `'en_revision_secretaria'`, `'devuelto_por_secretaria'`, `'aprobado'`. |
| | `idEstudiante` | VARCHAR(50) | FK hacia `Usuario`. |
| | `TutorAcademicoEpn`| VARCHAR(100) | Correo del tutor revisor. |
| | `Datos` | TEXT (JSON) | Contenido completo del informe (schema-less por `path`). |
| | `HistorialComentarios`| TEXT (JSON) | Registro de observaciones del flujo de revisión. |
| | `DatosEstudiante` | TEXT (JSON) | Snapshot del perfil del estudiante. |
| **FormularioDetalle** | `idFormularioDetalle`| INTEGER | Auto-incremental (PK). |
| | `idFormulario` | VARCHAR(50) | FK hacia `Formulario`. |
| | `idUsuario` | VARCHAR(50) | FK hacia `Usuario`. |
| | `Tipo` | VARCHAR(50) | Modalidad de práctica (Laboral / Servicio Comunitario). |
| | `PalabrasClaves` | TEXT | Términos clave del informe. |
| | `Empresa` | VARCHAR(150) | Nombre de la entidad receptora. |
| | `TotalHoras` | INT | Total de horas declaradas. |
| | `Estado` | VARCHAR(20) | `'Activo'` o `'Inactivo'`. |
| **FileStorage** | `idFileStorage` | INTEGER | Auto-incremental (PK). |
| | `idFormulario` | VARCHAR(50) | FK hacia `Formulario`. |
| | `CodEstudiante` | VARCHAR(15) | Cédula del estudiante. |
| | `Tipo` | VARCHAR(20) | `'PDF'`, `'XLSX'`, `'HISTORICO_PDF'`. |
| | `NombreFormulario`| VARCHAR(255) | Nombre lógico del archivo. |
| | `Path` | VARCHAR(500) | Ruta persistente en `storage/`. |
| | `Estado` | VARCHAR(20) | `'Activo'` o `'Inactivo'`. |
| **ActaDocumento** | `idActa` | INTEGER | Auto-incremental (PK). |
| | `Periodo` | VARCHAR(20) | Semestre del informe (ej. `2025B`, `TODOS`). |
| | `NombreArchivo` | VARCHAR(255) | Nombre del archivo `.docx` generado. |
| | `PathArchivo` | VARCHAR(500) | Ruta en `storage/generated/actas/`. |
| | `GraficasSeleccionadas` | TEXT (JSON) | IDs de las gráficas KPI incluidas en el acta. |
| | `TotalGraficas` | INT | Cantidad de gráficas renderizadas. |

### 2.2 Usuarios Semilla (SQLite)

Durante el arranque (`init_db`), SQLite inicializa 6 usuarios de prueba con contraseña `epn2026`:

| Rol | Email | Cédula vinculada (DGIP) |
|---|---|---|
| 👩‍💼 **Secretaría** | `secretaria@epn.edu.ec` | `1709876543` |
| 👨‍🏫 **Tutor** | `carlos.andrade@epn.edu.ec` | `1712345678` |
| 🎓 **Estudiante 1** | `genesis.vasconez@epn.edu.ec` | `1723456789` |
| 🎓 **Estudiante 2** | `miguel.torres@epn.edu.ec` | `1734567890` |
| 🎓 **Estudiante 3** | `valeria.mora@epn.edu.ec` | `1745678901` |
| 🎓 **Estudiante 4** | `diana.mora@epn.edu.ec` | `1799999999` |
