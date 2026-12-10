-- =====================================================================
--  SQLite — esquema local epn_informes.db (RediseñoBD.md)
--  - Tablas: Singular PascalCase
--  - PK: id + NombreTabla
--  - Sin guion bajo (_)
--  - Auditoría completa en todas las tablas
--  - Estado registro: 'Activo' | 'Inactivo' (salvo flujo Formulario.Estado)
--
--  Nota: FastAPI/SQLAlchemy también crea estas tablas vía init_db().
--  Este script es la fuente de verdad DDL para revisión DBA / migración manual.
-- =====================================================================

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS Usuario (
    idUsuario           VARCHAR(50)  PRIMARY KEY,
    Email               VARCHAR(100) NOT NULL UNIQUE,
    PasswordHash        VARCHAR(255) NOT NULL,
    Nombres             VARCHAR(100) NOT NULL,
    Apellidos           VARCHAR(100) NOT NULL,
    Rol                 VARCHAR(20)  NOT NULL,
    Cedula              VARCHAR(15),
    Carrera             VARCHAR(100),
    CreditosAprobados   INT,
    TutorAcademico      VARCHAR(100),
    Facultad            VARCHAR(100),
    Estado              VARCHAR(20)  NOT NULL DEFAULT 'Activo',

    FechaCreacion       DATETIME DEFAULT CURRENT_TIMESTAMP,
    FechaModificacion   DATETIME DEFAULT CURRENT_TIMESTAMP,
    idUsuarioCrea       VARCHAR(50),
    idUsuarioModifica   VARCHAR(50),
    EsEliminado         INT NOT NULL DEFAULT 0,
    IpModificacion      VARCHAR(45)
);

CREATE TABLE IF NOT EXISTS Formulario (
    idFormulario            VARCHAR(50) PRIMARY KEY,
    VersionPlantilla        VARCHAR(20) NOT NULL,
    Estado                  VARCHAR(50) NOT NULL,
    idEstudiante            VARCHAR(50) NOT NULL,
    TutorAcademicoEpn       VARCHAR(100),
    Datos                   TEXT,
    HistorialComentarios    TEXT,
    DatosEstudiante         TEXT,

    FechaCreacion           DATETIME DEFAULT CURRENT_TIMESTAMP,
    FechaModificacion       DATETIME DEFAULT CURRENT_TIMESTAMP,
    idUsuarioCrea           VARCHAR(50),
    idUsuarioModifica       VARCHAR(50),
    EsEliminado             INT NOT NULL DEFAULT 0,
    IpModificacion          VARCHAR(45),

    FOREIGN KEY (idEstudiante) REFERENCES Usuario(idUsuario)
);

CREATE TABLE IF NOT EXISTS FormularioDetalle (
    idFormularioDetalle INTEGER PRIMARY KEY AUTOINCREMENT,
    idFormulario        VARCHAR(50) NOT NULL,
    idUsuario           VARCHAR(50) NOT NULL,
    Tipo                VARCHAR(50) NOT NULL,
    PalabrasClaves      TEXT,
    Empresa             VARCHAR(150),
    TotalHoras          INT DEFAULT 0,
    Estado              VARCHAR(20) NOT NULL DEFAULT 'Activo',

    FechaCreacion       DATETIME DEFAULT CURRENT_TIMESTAMP,
    FechaModificacion   DATETIME DEFAULT CURRENT_TIMESTAMP,
    idUsuarioCrea       VARCHAR(50),
    idUsuarioModifica   VARCHAR(50),
    EsEliminado         INT NOT NULL DEFAULT 0,
    IpModificacion      VARCHAR(45),

    FOREIGN KEY (idFormulario) REFERENCES Formulario(idFormulario),
    FOREIGN KEY (idUsuario) REFERENCES Usuario(idUsuario)
);

CREATE TABLE IF NOT EXISTS FileStorage (
    idFileStorage       INTEGER PRIMARY KEY AUTOINCREMENT,
    idFormulario        VARCHAR(50) NOT NULL,
    CodEstudiante       VARCHAR(15) NOT NULL,
    Tipo                VARCHAR(20) NOT NULL,
    NombreFormulario    VARCHAR(255) NOT NULL,
    Path                VARCHAR(500) NOT NULL,
    Estado              VARCHAR(20) NOT NULL DEFAULT 'Activo',

    FechaCreacion       DATETIME DEFAULT CURRENT_TIMESTAMP,
    FechaModificacion   DATETIME DEFAULT CURRENT_TIMESTAMP,
    idUsuarioCrea       VARCHAR(50),
    idUsuarioModifica   VARCHAR(50),
    EsEliminado         INT NOT NULL DEFAULT 0,
    IpModificacion      VARCHAR(45),

    FOREIGN KEY (idFormulario) REFERENCES Formulario(idFormulario)
);

CREATE INDEX IF NOT EXISTS IXFormularioEstado ON Formulario(Estado);
CREATE INDEX IF NOT EXISTS IXFormularioEstudiante ON Formulario(idEstudiante);
CREATE INDEX IF NOT EXISTS IXFormularioTutor ON Formulario(TutorAcademicoEpn);
CREATE INDEX IF NOT EXISTS IXFormularioDetalleFormulario ON FormularioDetalle(idFormulario);
CREATE INDEX IF NOT EXISTS IXFileStorageFormulario ON FileStorage(idFormulario);
