-- =====================================================================
--  Simulación DGIP — SQL Server (Azure SQL Edge)
--  Estándar: RediseñoBD.md
--    - Vistas: prefijo vw + Singular PascalCase (vwAlumno, vwTutor, …)
--    - Columnas: PascalCase, sin guion bajo
--    - Transversal: Estado ('Activo'|'Inactivo'), Observacion
--
--  Ejecutar desde SSMS: localhost,14333  (sa / EpnDGIP2026!)
-- =====================================================================

USE master;
GO

IF DB_ID('DGIP') IS NOT NULL
BEGIN
    ALTER DATABASE DGIP SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE DGIP;
END
GO

CREATE DATABASE DGIP;
GO

USE DGIP;
GO

-- =====================================================================
-- 1. TABLAS FUENTE (simulación origen institucional)
-- =====================================================================

CREATE TABLE TBL_TUTORES (
    Id              INT IDENTITY(1,1) PRIMARY KEY,
    Cedula          NVARCHAR(20)  NULL,
    CorreoInstitucional NVARCHAR(128) NOT NULL,
    NombresTutor    NVARCHAR(128) NOT NULL,
    ApellidosTutor  NVARCHAR(128) NOT NULL,
    Departamento    NVARCHAR(128) NULL,
    Activo          BIT NOT NULL CONSTRAINT DF_TBL_TUTORES_Activo DEFAULT (1),
    Observacion     NVARCHAR(500) NULL
);
GO

CREATE TABLE TBL_ALUMNOS (
    Id                      INT IDENTITY(1,1) PRIMARY KEY,
    Identificacion          NVARCHAR(20)  NOT NULL,
    NombresAlumno           NVARCHAR(128) NOT NULL,
    ApellidosAlumno         NVARCHAR(128) NOT NULL,
    ProgramaEstudio         NVARCHAR(128) NOT NULL,
    TotalCreditosAprobados  DECIMAL(5,2)  NOT NULL CONSTRAINT DF_TBL_ALUMNOS_Cred DEFAULT (0),
    CorreoTutorAsignado     NVARCHAR(128) NULL,
    Activo                  BIT NOT NULL CONSTRAINT DF_TBL_ALUMNOS_Activo DEFAULT (1),
    Observacion             NVARCHAR(500) NULL
);
GO

CREATE TABLE TBL_CATALOGO_CARRERAS (
    Id              INT IDENTITY(1,1) PRIMARY KEY,
    CodigoCarrera   NVARCHAR(20)  NULL,
    NombreCarrera   NVARCHAR(128) NOT NULL,
    Facultad        NVARCHAR(128) NULL,
    Activo          BIT NOT NULL CONSTRAINT DF_TBL_CARRERAS_Activo DEFAULT (1),
    Observacion     NVARCHAR(500) NULL
);
GO

CREATE TABLE TBL_ASIGNATURAS (
    Id                  INT IDENTITY(1,1) PRIMARY KEY,
    CodigoAsignatura     NVARCHAR(20)  NULL,
    NombreAsignatura     NVARCHAR(128) NOT NULL,
    Activo              BIT NOT NULL CONSTRAINT DF_TBL_ASIG_Activo DEFAULT (1),
    Observacion         NVARCHAR(500) NULL
);
GO

CREATE TABLE TBL_CARRERA_ASIGNATURA (
    Id              INT IDENTITY(1,1) PRIMARY KEY,
    IdCarrera       INT NOT NULL,
    IdAsignatura     INT NOT NULL,
    Activo          BIT NOT NULL CONSTRAINT DF_TBL_CA_Activo DEFAULT (1),
    Observacion     NVARCHAR(500) NULL,
    CONSTRAINT FK_CA_Carrera FOREIGN KEY (IdCarrera) REFERENCES TBL_CATALOGO_CARRERAS(Id),
    CONSTRAINT FK_CA_Asignatura FOREIGN KEY (IdAsignatura) REFERENCES TBL_ASIGNATURAS(Id)
);
GO

CREATE TABLE TBL_CONVENIOS_ACTIVOS (
    Id                  INT IDENTITY(1,1) PRIMARY KEY,
    NumeroConvenio      NVARCHAR(50)  NOT NULL,
    EntidadReceptora    NVARCHAR(256) NOT NULL,
    FechaInicio         DATE NULL,
    FechaFin            DATE NULL,
    Activo              BIT NOT NULL CONSTRAINT DF_TBL_CONV_Activo DEFAULT (1),
    Observacion         NVARCHAR(500) NULL
);
GO

CREATE TABLE TBL_PROYECTOS_INVESTIGACION_ACTIVOS (
    Id                  INT IDENTITY(1,1) PRIMARY KEY,
    CodigoProyecto      NVARCHAR(50)  NULL,
    TituloProyecto      NVARCHAR(256) NOT NULL,
    Director            NVARCHAR(128) NULL,
    FechaInicio         DATE NULL,
    FechaFin            DATE NULL,
    Activo              BIT NOT NULL CONSTRAINT DF_TBL_PI_Activo DEFAULT (1),
    Observacion         NVARCHAR(500) NULL
);
GO

CREATE TABLE TBL_PROYECTOS_VINCULACION_ACTIVOS (
    Id                  INT IDENTITY(1,1) PRIMARY KEY,
    CodigoProyecto      NVARCHAR(50)  NULL,
    TituloProyecto      NVARCHAR(256) NOT NULL,
    Coordinador         NVARCHAR(128) NULL,
    FechaInicio         DATE NULL,
    FechaFin            DATE NULL,
    Activo              BIT NOT NULL CONSTRAINT DF_TBL_PV_Activo DEFAULT (1),
    Observacion         NVARCHAR(500) NULL
);
GO

-- =====================================================================
-- 2. DATOS DE PRUEBA
-- =====================================================================

INSERT INTO TBL_TUTORES (Cedula, CorreoInstitucional, NombresTutor, ApellidosTutor, Departamento, Activo, Observacion)
VALUES
('1712345678', 'carlos.andrade@epn.edu.ec', 'Carlos Eduardo', 'Andrade Morales',
 'Informática y Ciencias de la Computación', 1, N'');

INSERT INTO TBL_ALUMNOS (Identificacion, NombresAlumno, ApellidosAlumno, ProgramaEstudio, TotalCreditosAprobados, CorreoTutorAsignado, Activo, Observacion)
VALUES
('1723456789', 'Genesis Daena', 'Vasconez Rios', 'Ingeniería en Sistemas', 180.0, 'carlos.andrade@epn.edu.ec', 1, N''),
('1734567890', 'Miguel Angel', 'Torres Salazar', 'Ingeniería en Sistemas', 165.0, 'carlos.andrade@epn.edu.ec', 1, N''),
('1745678901', 'Valeria Alejandra', 'Mora Cifuentes', 'Ingeniería en Computación', 172.0, 'carlos.andrade@epn.edu.ec', 1, N''),
('1799999999', 'Diana Estefanía', 'Mora Cifuentes', 'Ingeniería Electrónica', 105.0, 'carlos.andrade@epn.edu.ec', 1, N'');

INSERT INTO TBL_CATALOGO_CARRERAS (CodigoCarrera, NombreCarrera, Facultad, Activo, Observacion)
VALUES
('ISIS', N'Ingeniería en Sistemas', N'Facultad de Ingeniería de Sistemas', 1, N''),
('ICOM', N'Ingeniería en Computación', N'Facultad de Ingeniería de Sistemas', 1, N''),
('TSDW', N'Tecnología Superior en Desarrollo de Software', N'ESFOT', 1, N'');

-- Asignaturas (subset representativo; se pueden ampliar)
INSERT INTO TBL_ASIGNATURAS (CodigoAsignatura, NombreAsignatura, Activo, Observacion)
VALUES
('ISIS-001', N'Álgebra Lineal', 1, N''),
('ISIS-002', N'Cálculo en una Variable', 1, N''),
('ISIS-003', N'Programación I', 1, N''),
('ISIS-004', N'Programación II', 1, N''),
('ISIS-005', N'Estructura de Datos y Algoritmos I', 1, N''),
('ISIS-006', N'Fundamentos de Bases de Datos', 1, N''),
('ISIS-007', N'Ingeniería de Software y Requerimientos', 1, N''),
('ISIS-008', N'Aplicaciones Web', 1, N''),
('ISIS-009', N'Prácticas de Servicio Comunitario', 1, N''),
('ISIS-010', N'Prácticas Laborales', 1, N'');

INSERT INTO TBL_CARRERA_ASIGNATURA (IdCarrera, IdAsignatura, Activo, Observacion)
SELECT c.Id, a.Id, 1, N''
FROM TBL_CATALOGO_CARRERAS c
CROSS JOIN TBL_ASIGNATURAS a
WHERE c.CodigoCarrera = 'ISIS';

INSERT INTO TBL_CONVENIOS_ACTIVOS (NumeroConvenio, EntidadReceptora, FechaInicio, FechaFin, Activo, Observacion)
VALUES
('CONV-2026-001', N'Tech Solutions S.A. - Convenio Marco de Cooperación', '2025-01-01', '2030-12-31', 1, N''),
('CONV-2026-002', N'Banco Pichincha C.A. - Convenio de Prácticas Preprofesionales', '2024-06-01', '2029-06-01', 1, N''),
('CONV-2026-003', N'Corporación Favorita C.A. - Convenio Interinstitucional', '2025-03-01', '2030-03-01', 1, N''),
('CONV-2026-004', N'EPMAPS - Empresa Pública Metropolitana de Agua Potable', '2024-01-15', '2029-01-15', 1, N''),
('CONV-2026-005', N'Kruger Corp - Convenio de Innovación y Desarrollo Tecnológico', '2025-02-01', '2030-02-01', 1, N'');

INSERT INTO TBL_PROYECTOS_INVESTIGACION_ACTIVOS (CodigoProyecto, TituloProyecto, Director, FechaInicio, FechaFin, Activo, Observacion)
VALUES
('PI-2025-001', N'Investigación en Inteligencia Artificial y Machine Learning Aplicado a la Salud', N'Dra. Myriam Peñafiel', '2025-01-01', '2026-12-31', 1, N''),
('PI-2025-002', N'Modelos de Ciberseguridad y Criptografía para Infraestructuras Críticas', N'Dr. Marco Santórum', '2025-03-01', '2027-02-28', 1, N''),
('PI-2025-003', N'Optimización Energética mediante Internet de las Cosas (IoT)', N'Ing. Carlos Andrade', '2024-09-01', '2026-08-31', 1, N'');

INSERT INTO TBL_PROYECTOS_VINCULACION_ACTIVOS (CodigoProyecto, TituloProyecto, Coordinador, FechaInicio, FechaFin, Activo, Observacion)
VALUES
('PV-2025-001', N'Transformación Digital y Alfabetización Tecnológica para Comunidades Rurales', N'Dra. Rosa Navarrete', '2025-01-15', '2026-12-15', 1, N''),
('PV-2025-002', N'Desarrollo de Sistemas Web para PyMEs de la Provincia de Pichincha', N'Ing. Gabriel Baquero', '2025-02-01', '2026-11-30', 1, N''),
('PV-2025-003', N'Plataforma de Gestión de Riesgos Ambientales en Sectores Vulnerables', N'Dra. Myriam Peñafiel', '2024-10-01', '2026-09-30', 1, N'');
GO

-- =====================================================================
-- 3. VISTAS ESTÁNDAR (prefijo vw, Singular, PascalCase, Estado/Observacion)
-- =====================================================================

CREATE VIEW dbo.vwAlumno AS
SELECT
    a.Id AS idAlumno,
    a.Identificacion AS Cedula,
    a.NombresAlumno AS Nombres,
    a.ApellidosAlumno AS Apellidos,
    a.ProgramaEstudio AS Carrera,
    CAST(a.TotalCreditosAprobados AS INT) AS CreditosAprobados,
    a.CorreoTutorAsignado AS TutorEmail,
    CASE WHEN a.Activo = 1 THEN N'Activo' ELSE N'Inactivo' END AS Estado,
    ISNULL(a.Observacion, N'') AS Observacion
FROM dbo.TBL_ALUMNOS a;
GO

CREATE VIEW dbo.vwTutor AS
SELECT
    t.Id AS idTutor,
    t.Cedula AS Cedula,
    t.CorreoInstitucional AS Email,
    t.NombresTutor AS Nombres,
    t.ApellidosTutor AS Apellidos,
    CASE WHEN t.Activo = 1 THEN N'Activo' ELSE N'Inactivo' END AS Estado,
    ISNULL(t.Observacion, N'') AS Observacion
FROM dbo.TBL_TUTORES t;
GO

CREATE VIEW dbo.vwCarrera AS
SELECT
    c.Id AS idCarrera,
    c.NombreCarrera AS NombreCarrera,
    c.Facultad AS Facultad,
    CASE WHEN c.Activo = 1 THEN N'Activo' ELSE N'Inactivo' END AS Estado,
    ISNULL(c.Observacion, N'') AS Observacion
FROM dbo.TBL_CATALOGO_CARRERAS c;
GO

CREATE VIEW dbo.vwAsignatura AS
SELECT
    a.Id AS idAsignatura,
    a.CodigoAsignatura AS CodigoAsignatura,
    a.NombreAsignatura AS NombreAsignatura,
    CASE WHEN a.Activo = 1 THEN N'Activo' ELSE N'Inactivo' END AS Estado,
    ISNULL(a.Observacion, N'') AS Observacion
FROM dbo.TBL_ASIGNATURAS a;
GO

CREATE VIEW dbo.vwCarreraAsignatura AS
SELECT
    ca.Id AS idCarreraAsignatura,
    ca.IdCarrera AS idCarrera,
    ca.IdAsignatura AS idAsignatura,
    CASE WHEN ca.Activo = 1 THEN N'Activo' ELSE N'Inactivo' END AS Estado,
    ISNULL(ca.Observacion, N'') AS Observacion
FROM dbo.TBL_CARRERA_ASIGNATURA ca;
GO

CREATE VIEW dbo.vwConvenio AS
SELECT
    c.Id AS idConvenio,
    c.NumeroConvenio AS NumeroConvenio,
    c.EntidadReceptora AS Empresa,
    c.FechaInicio AS FechaInicio,
    c.FechaFin AS FechaFin,
    CASE WHEN c.Activo = 1 THEN N'Activo' ELSE N'Inactivo' END AS Estado,
    ISNULL(c.Observacion, N'') AS Observacion
FROM dbo.TBL_CONVENIOS_ACTIVOS c;
GO

CREATE VIEW dbo.vwProyectoInvestigacion AS
SELECT
    p.Id AS idProyectoInvestigacion,
    p.CodigoProyecto AS CodigoProyecto,
    p.TituloProyecto AS NombreProyecto,
    p.FechaInicio AS FechaInicio,
    p.FechaFin AS FechaFin,
    CASE WHEN p.Activo = 1 THEN N'Activo' ELSE N'Inactivo' END AS Estado,
    ISNULL(p.Observacion, N'') AS Observacion
FROM dbo.TBL_PROYECTOS_INVESTIGACION_ACTIVOS p;
GO

CREATE VIEW dbo.vwProyectoVinculacion AS
SELECT
    p.Id AS idProyectoVinculacion,
    p.CodigoProyecto AS CodigoProyecto,
    p.TituloProyecto AS NombreProyecto,
    p.FechaInicio AS FechaInicio,
    p.FechaFin AS FechaFin,
    CASE WHEN p.Activo = 1 THEN N'Activo' ELSE N'Inactivo' END AS Estado,
    ISNULL(p.Observacion, N'') AS Observacion
FROM dbo.TBL_PROYECTOS_VINCULACION_ACTIVOS p;
GO

PRINT N'Simulación DGIP (RediseñoBD) completada. Vistas vw* listas.';
GO
