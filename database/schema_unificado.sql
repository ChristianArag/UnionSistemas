-- =====================================================================
-- UnionSistemas — Esquema Unificado SQLite (WAL)
-- Conviven en una sola base de datos:
--   1) PoliEmpleo (17 tablas snake_case)
--   2) Prácticas Preprofesionales F_AA_119 (5 tablas PascalCase)
--   3) DGIP Simulación / Vistas Institucionales (8 tablas TBL_* + 8 vistas vw*)
--   4) Triggers bidireccionales de sincronización de usuarios
-- =====================================================================

PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------------
-- 1. TABLAS DE POLIEMPLEO
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student','company','admin')),
  name TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_login TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sso_tokens (
  token TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  target TEXT NOT NULL DEFAULT 'any',
  expires_at TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sso_tokens_expires ON sso_tokens(expires_at);

CREATE TABLE IF NOT EXISTS student_profiles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  origin TEXT NOT NULL DEFAULT 'EPN' CHECK (origin IN ('EPN','EXTERNO')),
  condicion TEXT NOT NULL DEFAULT '',
  institution TEXT NOT NULL DEFAULT 'Escuela Politécnica Nacional',
  career TEXT DEFAULT '',
  semester TEXT DEFAULT '',
  student_code TEXT DEFAULT '',
  gpa TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  city TEXT DEFAULT 'Quito',
  linkedin TEXT DEFAULT '',
  portfolio TEXT DEFAULT '',
  headline TEXT DEFAULT '',
  bio TEXT DEFAULT '',
  modality_pref TEXT DEFAULT 'Híbrido',
  cv_json TEXT DEFAULT '{}',
  cv_file TEXT DEFAULT '',
  cv_updated_at TEXT,
  foto TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS company_profiles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  ruc TEXT DEFAULT '',
  sector TEXT DEFAULT '',
  size TEXT DEFAULT 'Mediana (51-250)',
  city TEXT DEFAULT 'Quito',
  website TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  description TEXT DEFAULT '',
  verified INTEGER NOT NULL DEFAULT 0,
  tipo_actor TEXT NOT NULL DEFAULT '',
  lineas TEXT NOT NULL DEFAULT '',
  convenio_estado TEXT NOT NULL DEFAULT 'Sin contacto',
  calificacion REAL NOT NULL DEFAULT 0,
  logo TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL COLLATE NOCASE,
  category TEXT NOT NULL DEFAULT 'Personalizada'
);

CREATE TABLE IF NOT EXISTS user_tags (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, tag_id)
);

CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  requirements TEXT DEFAULT '',
  responsibilities TEXT DEFAULT '',
  city TEXT DEFAULT 'Quito',
  modality TEXT NOT NULL DEFAULT 'Híbrido',
  job_type TEXT NOT NULL DEFAULT 'Tiempo completo',
  vacancies INTEGER NOT NULL DEFAULT 1,
  salary TEXT DEFAULT 'A convenir',
  careers TEXT NOT NULL DEFAULT '[]',
  deadline TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','closed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  linea_tecnica TEXT NOT NULL DEFAULT '',
  prioridad TEXT NOT NULL DEFAULT 'Media',
  acepta_discapacidad INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS job_tags (
  job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (job_id, tag_id)
);

CREATE TABLE IF NOT EXISTS applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'En revisión' CHECK (status IN ('En revisión','Entrevista','Seleccionado','Rechazado')),
  match_score INTEGER NOT NULL DEFAULT 50,
  rating INTEGER,
  note TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  linea_tecnica TEXT NOT NULL DEFAULT '',
  tipo_vinculacion TEXT NOT NULL DEFAULT 'Práctica preprofesional',
  rol_asignado TEXT NOT NULL DEFAULT '',
  horas INTEGER NOT NULL DEFAULT 0,
  UNIQUE (job_id, student_id)
);

CREATE TABLE IF NOT EXISTS application_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  note TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link TEXT DEFAULT '',
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS senales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fuente TEXT NOT NULL DEFAULT '',
  cargo TEXT NOT NULL,
  empresa TEXT NOT NULL DEFAULT '',
  ciudad TEXT NOT NULL DEFAULT '',
  linea_tecnica TEXT NOT NULL DEFAULT '',
  necesidad_inferida TEXT NOT NULL DEFAULT '',
  solucion_asociada TEXT NOT NULL DEFAULT '',
  prioridad TEXT NOT NULL DEFAULT 'Media',
  enlace TEXT NOT NULL DEFAULT '',
  fecha_corte TEXT NOT NULL DEFAULT (date('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tic_proyectos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  periodo TEXT NOT NULL DEFAULT '2026-A',
  docente TEXT NOT NULL DEFAULT '',
  titulo TEXT NOT NULL,
  linea_tecnica TEXT NOT NULL DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'PENDIENTE',
  fecha_aprobacion TEXT NOT NULL DEFAULT '',
  observaciones TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS tic_componentes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  proyecto_id INTEGER NOT NULL REFERENCES tic_proyectos(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  estudiante TEXT NOT NULL DEFAULT '',
  carrera TEXT NOT NULL DEFAULT '',
  linea_tecnica TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS retos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  titulo TEXT NOT NULL,
  origen TEXT NOT NULL DEFAULT '',
  linea_tecnica TEXT NOT NULL DEFAULT '',
  actividad TEXT NOT NULL DEFAULT '',
  entregable TEXT NOT NULL DEFAULT '',
  complejidad TEXT NOT NULL DEFAULT 'Media',
  impacto TEXT NOT NULL DEFAULT 'Medio',
  prioridad TEXT NOT NULL DEFAULT 'Media',
  tiempo_estimado TEXT NOT NULL DEFAULT '',
  docente_focal TEXT NOT NULL DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'Idea',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS aliados (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  tipo_actor TEXT NOT NULL DEFAULT 'Otro',
  linea_tecnica TEXT NOT NULL DEFAULT '',
  oportunidad TEXT NOT NULL DEFAULT '',
  prioridad TEXT NOT NULL DEFAULT 'Media',
  estado TEXT NOT NULL DEFAULT 'Prospecto',
  proximo_paso TEXT NOT NULL DEFAULT '',
  fuente_url TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS atenciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reto_id INTEGER REFERENCES retos(id) ON DELETE SET NULL,
  solicitante TEXT NOT NULL,
  linea_tecnica TEXT NOT NULL DEFAULT '',
  tipo TEXT NOT NULL DEFAULT 'Diagnóstico',
  estado TEXT NOT NULL DEFAULT 'Recibida',
  estudiantes INTEGER NOT NULL DEFAULT 0,
  horas INTEGER NOT NULL DEFAULT 0,
  evidencia_url TEXT NOT NULL DEFAULT '',
  escalable INTEGER NOT NULL DEFAULT 0,
  resultado TEXT NOT NULL DEFAULT '',
  fecha_recepcion TEXT NOT NULL DEFAULT (date('now')),
  fecha_cierre TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_jobs_company ON jobs(company_id, status);
CREATE INDEX IF NOT EXISTS idx_app_job ON applications(job_id);
CREATE INDEX IF NOT EXISTS idx_app_student ON applications(student_id);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, is_read);

-- ---------------------------------------------------------------------
-- 2. TABLAS DE PRÁCTICAS PREPROFESIONALES (F_AA_119)
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS Usuario (
  idUsuario           VARCHAR(50)  PRIMARY KEY,
  Email               VARCHAR(100) NOT NULL UNIQUE,
  PasswordHash        VARCHAR(255) NOT NULL,
  Nombres             VARCHAR(100) NOT NULL,
  Apellidos           VARCHAR(100) NOT NULL,
  Rol                 VARCHAR(20)  NOT NULL DEFAULT 'estudiante',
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
  Estado                  VARCHAR(50) NOT NULL DEFAULT 'borrador',
  idEstudiante            VARCHAR(50) NOT NULL REFERENCES Usuario(idUsuario),
  TutorAcademicoEpn       VARCHAR(100),
  Datos                   TEXT,
  HistorialComentarios    TEXT,
  DatosEstudiante         TEXT,
  ComentariosEncargado    TEXT,
  FechaCreacion           DATETIME DEFAULT CURRENT_TIMESTAMP,
  FechaModificacion       DATETIME DEFAULT CURRENT_TIMESTAMP,
  idUsuarioCrea           VARCHAR(50),
  idUsuarioModifica       VARCHAR(50),
  EsEliminado             INT NOT NULL DEFAULT 0,
  IpModificacion          VARCHAR(45),
  Migrado                 INT NOT NULL DEFAULT 0,
  MigradoDetalle          VARCHAR(100) NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS FormularioDetalle (
  idFormularioDetalle INTEGER PRIMARY KEY AUTOINCREMENT,
  idFormulario        VARCHAR(50) NOT NULL REFERENCES Formulario(idFormulario),
  idUsuario           VARCHAR(50) NOT NULL REFERENCES Usuario(idUsuario),
  Tipo                VARCHAR(50) NOT NULL,
  PalabrasClaves      TEXT,
  Empresa             VARCHAR(150),
  TotalHoras          INT NOT NULL DEFAULT 0,
  Estado              VARCHAR(20) NOT NULL DEFAULT 'Activo',
  FechaCreacion       DATETIME DEFAULT CURRENT_TIMESTAMP,
  FechaModificacion   DATETIME DEFAULT CURRENT_TIMESTAMP,
  idUsuarioCrea       VARCHAR(50),
  idUsuarioModifica   VARCHAR(50),
  EsEliminado         INT NOT NULL DEFAULT 0,
  IpModificacion      VARCHAR(45),
  Migrado             INT NOT NULL DEFAULT 0,
  MigradoDetalle      VARCHAR(100) NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS FileStorage (
  idFileStorage       INTEGER PRIMARY KEY AUTOINCREMENT,
  idFormulario        VARCHAR(50) NOT NULL REFERENCES Formulario(idFormulario),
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
  IpModificacion      VARCHAR(45)
);

CREATE TABLE IF NOT EXISTS ActaDocumento (
  idActa                  VARCHAR(50) PRIMARY KEY,
  Periodo                 VARCHAR(20) NOT NULL,
  NombreArchivo           VARCHAR(255) NOT NULL,
  PathArchivo             VARCHAR(500) NOT NULL,
  Coordinadora            VARCHAR(100),
  Secretaria              VARCHAR(100),
  GraficasSeleccionadas   TEXT,
  TotalGraficas           INT NOT NULL DEFAULT 0,
  CreadoPor               VARCHAR(100),
  FechaCreacion           DATETIME DEFAULT CURRENT_TIMESTAMP,
  FechaModificacion       DATETIME DEFAULT CURRENT_TIMESTAMP,
  EsEliminado             INT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS IXUsuarioEmail ON Usuario(Email);
CREATE INDEX IF NOT EXISTS IXFormularioEstado ON Formulario(Estado);
CREATE INDEX IF NOT EXISTS IXFormularioEstudiante ON Formulario(idEstudiante);
CREATE INDEX IF NOT EXISTS IXFormularioTutor ON Formulario(TutorAcademicoEpn);
CREATE INDEX IF NOT EXISTS IXFormularioDetalleFormulario ON FormularioDetalle(idFormulario);
CREATE INDEX IF NOT EXISTS IXFileStorageFormulario ON FileStorage(idFormulario);
CREATE INDEX IF NOT EXISTS IXActaPeriodo ON ActaDocumento(Periodo);

-- ---------------------------------------------------------------------
-- 3. TABLAS MAESTRAS DGIP Y VISTAS (vw*)
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS TBL_TUTORES (
  Id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  Cedula              TEXT NULL,
  CorreoInstitucional TEXT NOT NULL UNIQUE COLLATE NOCASE,
  NombresTutor        TEXT NOT NULL,
  ApellidosTutor      TEXT NOT NULL,
  Departamento        TEXT NULL,
  Activo              INTEGER NOT NULL DEFAULT 1,
  Observacion         TEXT NULL
);

CREATE TABLE IF NOT EXISTS TBL_ALUMNOS (
  Id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  Identificacion          TEXT NOT NULL UNIQUE,
  NombresAlumno           TEXT NOT NULL,
  ApellidosAlumno         TEXT NOT NULL,
  ProgramaEstudio         TEXT NOT NULL,
  TotalCreditosAprobados  REAL NOT NULL DEFAULT 0,
  CorreoTutorAsignado     TEXT NULL,
  Activo                  INTEGER NOT NULL DEFAULT 1,
  Observacion             TEXT NULL
);

CREATE TABLE IF NOT EXISTS TBL_CATALOGO_CARRERAS (
  Id              INTEGER PRIMARY KEY AUTOINCREMENT,
  CodigoCarrera   TEXT NOT NULL UNIQUE,
  NombreCarrera   TEXT NOT NULL,
  Facultad        TEXT NULL,
  Activo          INTEGER NOT NULL DEFAULT 1,
  Observacion     TEXT NULL
);

CREATE TABLE IF NOT EXISTS TBL_ASIGNATURAS (
  Id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  CodigoAsignatura    TEXT NOT NULL UNIQUE,
  NombreAsignatura    TEXT NOT NULL,
  Activo              INTEGER NOT NULL DEFAULT 1,
  Observacion         TEXT NULL
);

CREATE TABLE IF NOT EXISTS TBL_CARRERA_ASIGNATURA (
  Id              INTEGER PRIMARY KEY AUTOINCREMENT,
  IdCarrera       INTEGER NOT NULL REFERENCES TBL_CATALOGO_CARRERAS(Id),
  IdAsignatura    INTEGER NOT NULL REFERENCES TBL_ASIGNATURAS(Id),
  Activo          INTEGER NOT NULL DEFAULT 1,
  Observacion     TEXT NULL,
  UNIQUE(IdCarrera, IdAsignatura)
);

CREATE TABLE IF NOT EXISTS TBL_CONVENIOS_ACTIVOS (
  Id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  NumeroConvenio      TEXT NOT NULL UNIQUE,
  EntidadReceptora    TEXT NOT NULL,
  FechaInicio         TEXT NULL,
  FechaFin            TEXT NULL,
  Activo              INTEGER NOT NULL DEFAULT 1,
  Observacion         TEXT NULL
);

CREATE TABLE IF NOT EXISTS TBL_PROYECTOS_INVESTIGACION_ACTIVOS (
  Id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  CodigoProyecto      TEXT NOT NULL UNIQUE,
  TituloProyecto      TEXT NOT NULL,
  Director            TEXT NULL,
  FechaInicio         TEXT NULL,
  FechaFin            TEXT NULL,
  Activo              INTEGER NOT NULL DEFAULT 1,
  Observacion         TEXT NULL
);

CREATE TABLE IF NOT EXISTS TBL_PROYECTOS_VINCULACION_ACTIVOS (
  Id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  CodigoProyecto      TEXT NOT NULL UNIQUE,
  TituloProyecto      TEXT NOT NULL,
  Coordinador         TEXT NULL,
  FechaInicio         TEXT NULL,
  FechaFin            TEXT NULL,
  Activo              INTEGER NOT NULL DEFAULT 1,
  Observacion         TEXT NULL
);

CREATE VIEW IF NOT EXISTS vwAlumno AS
SELECT
  a.Id AS idAlumno,
  a.Identificacion AS Cedula,
  a.NombresAlumno AS Nombres,
  a.ApellidosAlumno AS Apellidos,
  a.ProgramaEstudio AS Carrera,
  CAST(a.TotalCreditosAprobados AS INTEGER) AS CreditosAprobados,
  a.CorreoTutorAsignado AS TutorEmail,
  CASE WHEN a.Activo = 1 THEN 'Activo' ELSE 'Inactivo' END AS Estado,
  COALESCE(a.Observacion, '') AS Observacion
FROM TBL_ALUMNOS a;

CREATE VIEW IF NOT EXISTS vwTutor AS
SELECT
  t.Id AS idTutor,
  t.Cedula AS Cedula,
  t.CorreoInstitucional AS Email,
  t.NombresTutor AS Nombres,
  t.ApellidosTutor AS Apellidos,
  CASE WHEN t.Activo = 1 THEN 'Activo' ELSE 'Inactivo' END AS Estado,
  COALESCE(t.Observacion, '') AS Observacion
FROM TBL_TUTORES t;

CREATE VIEW IF NOT EXISTS vwCarrera AS
SELECT
  c.Id AS idCarrera,
  c.NombreCarrera AS NombreCarrera,
  c.Facultad AS Facultad,
  CASE WHEN c.Activo = 1 THEN 'Activo' ELSE 'Inactivo' END AS Estado,
  COALESCE(c.Observacion, '') AS Observacion
FROM TBL_CATALOGO_CARRERAS c;

CREATE VIEW IF NOT EXISTS vwAsignatura AS
SELECT
  a.Id AS idAsignatura,
  a.CodigoAsignatura AS CodigoAsignatura,
  a.NombreAsignatura AS NombreAsignatura,
  CASE WHEN a.Activo = 1 THEN 'Activo' ELSE 'Inactivo' END AS Estado,
  COALESCE(a.Observacion, '') AS Observacion
FROM TBL_ASIGNATURAS a;

CREATE VIEW IF NOT EXISTS vwCarreraAsignatura AS
SELECT
  ca.Id AS idCarreraAsignatura,
  ca.IdCarrera AS idCarrera,
  ca.IdAsignatura AS idAsignatura,
  CASE WHEN ca.Activo = 1 THEN 'Activo' ELSE 'Inactivo' END AS Estado,
  COALESCE(ca.Observacion, '') AS Observacion
FROM TBL_CARRERA_ASIGNATURA ca;

CREATE VIEW IF NOT EXISTS vwConvenio AS
SELECT
  c.Id AS idConvenio,
  c.NumeroConvenio AS NumeroConvenio,
  c.EntidadReceptora AS Empresa,
  c.FechaInicio AS FechaInicio,
  c.FechaFin AS FechaFin,
  CASE WHEN c.Activo = 1 THEN 'Activo' ELSE 'Inactivo' END AS Estado,
  COALESCE(c.Observacion, '') AS Observacion
FROM TBL_CONVENIOS_ACTIVOS c
UNION ALL
SELECT
  10000 + cp.user_id AS idConvenio,
  'CONV-PE-' || printf('%03d', cp.user_id) AS NumeroConvenio,
  u.name AS Empresa,
  date('now') AS FechaInicio,
  date('now', '+3 years') AS FechaFin,
  'Activo' AS Estado,
  'Convenio registrado desde PoliEmpleo' AS Observacion
FROM company_profiles cp
JOIN users u ON u.id = cp.user_id
WHERE cp.convenio_estado = 'Vigente'
  AND u.active = 1
  AND NOT EXISTS (
    SELECT 1 FROM TBL_CONVENIOS_ACTIVOS c2
    WHERE lower(c2.EntidadReceptora) LIKE '%' || lower(u.name) || '%'
  );

CREATE VIEW IF NOT EXISTS vwProyectoInvestigacion AS
SELECT
  p.Id AS idProyectoInvestigacion,
  p.CodigoProyecto AS CodigoProyecto,
  p.TituloProyecto AS NombreProyecto,
  p.FechaInicio AS FechaInicio,
  p.FechaFin AS FechaFin,
  CASE WHEN p.Activo = 1 THEN 'Activo' ELSE 'Inactivo' END AS Estado,
  COALESCE(p.Observacion, '') AS Observacion
FROM TBL_PROYECTOS_INVESTIGACION_ACTIVOS p;

CREATE VIEW IF NOT EXISTS vwProyectoVinculacion AS
SELECT
  p.Id AS idProyectoVinculacion,
  p.CodigoProyecto AS CodigoProyecto,
  p.TituloProyecto AS NombreProyecto,
  p.FechaInicio AS FechaInicio,
  p.FechaFin AS FechaFin,
  CASE WHEN p.Activo = 1 THEN 'Activo' ELSE 'Inactivo' END AS Estado,
  COALESCE(p.Observacion, '') AS Observacion
FROM TBL_PROYECTOS_VINCULACION_ACTIVOS p;

-- ---------------------------------------------------------------------
-- 4. TRIGGERS BIDIRECCIONALES DE SINCRONIZACIÓN DE USUARIOS
-- ---------------------------------------------------------------------

-- PoliEmpleo -> Prácticas (alta de estudiante o admin)
CREATE TRIGGER IF NOT EXISTS trg_users_to_usuario_insert
AFTER INSERT ON users
WHEN NEW.role IN ('student', 'admin')
  AND NOT EXISTS (SELECT 1 FROM Usuario WHERE lower(Email) = lower(NEW.email))
BEGIN
  INSERT INTO Usuario (
    idUsuario, Email, PasswordHash, Nombres, Apellidos, Rol,
    TutorAcademico, Facultad, Estado, FechaCreacion, FechaModificacion,
    idUsuarioCrea, EsEliminado
  ) VALUES (
    'pe-' || NEW.id,
    lower(NEW.email),
    NEW.password_hash,
    CASE
      WHEN instr(trim(NEW.name), ' ') > 0
        THEN substr(trim(NEW.name), 1, instr(trim(NEW.name), ' ') - 1)
      ELSE trim(NEW.name)
    END,
    CASE
      WHEN instr(trim(NEW.name), ' ') > 0
        THEN trim(substr(trim(NEW.name), instr(trim(NEW.name), ' ') + 1))
      ELSE ''
    END,
    CASE WHEN NEW.role = 'admin' THEN 'secretaria' ELSE 'estudiante' END,
    CASE WHEN NEW.role = 'student' THEN 'carlos.andrade@epn.edu.ec' ELSE NULL END,
    'Facultad de Ingeniería de Sistemas',
    CASE WHEN NEW.active = 1 THEN 'Activo' ELSE 'Inactivo' END,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP,
    'sync-trigger',
    0
  );
END;

-- PoliEmpleo student_profiles -> Usuario (carrera y cédula/código) + TBL_ALUMNOS
CREATE TRIGGER IF NOT EXISTS trg_student_profiles_insert_sync
AFTER INSERT ON student_profiles
BEGIN
  UPDATE Usuario
  SET
    Carrera = CASE WHEN trim(NEW.career) <> '' THEN NEW.career ELSE Carrera END,
    Cedula = CASE WHEN trim(NEW.student_code) <> '' THEN NEW.student_code ELSE Cedula END,
    FechaModificacion = CURRENT_TIMESTAMP
  WHERE lower(Email) = (SELECT lower(email) FROM users WHERE id = NEW.user_id);

  INSERT OR IGNORE INTO TBL_ALUMNOS (
    Identificacion, NombresAlumno, ApellidosAlumno, ProgramaEstudio,
    TotalCreditosAprobados, CorreoTutorAsignado, Activo, Observacion
  )
  SELECT
    trim(NEW.student_code),
    CASE
      WHEN instr(trim(u.name), ' ') > 0
        THEN substr(trim(u.name), 1, instr(trim(u.name), ' ') - 1)
      ELSE trim(u.name)
    END,
    CASE
      WHEN instr(trim(u.name), ' ') > 0
        THEN trim(substr(trim(u.name), instr(trim(u.name), ' ') + 1))
      ELSE ''
    END,
    CASE WHEN trim(NEW.career) <> '' THEN NEW.career ELSE 'Ingeniería en Sistemas' END,
    160.0,
    'carlos.andrade@epn.edu.ec',
    1,
    'Sincronizado desde PoliEmpleo'
  FROM users u
  WHERE u.id = NEW.user_id
    AND NEW.origin = 'EPN'
    AND trim(NEW.student_code) <> '';
END;

CREATE TRIGGER IF NOT EXISTS trg_student_profiles_update_sync
AFTER UPDATE OF career, student_code, origin ON student_profiles
BEGIN
  UPDATE Usuario
  SET
    Carrera = CASE WHEN trim(NEW.career) <> '' THEN NEW.career ELSE Carrera END,
    Cedula = CASE WHEN trim(NEW.student_code) <> '' THEN NEW.student_code ELSE Cedula END,
    FechaModificacion = CURRENT_TIMESTAMP
  WHERE lower(Email) = (SELECT lower(email) FROM users WHERE id = NEW.user_id);

  INSERT OR IGNORE INTO TBL_ALUMNOS (
    Identificacion, NombresAlumno, ApellidosAlumno, ProgramaEstudio,
    TotalCreditosAprobados, CorreoTutorAsignado, Activo, Observacion
  )
  SELECT
    trim(NEW.student_code),
    CASE
      WHEN instr(trim(u.name), ' ') > 0
        THEN substr(trim(u.name), 1, instr(trim(u.name), ' ') - 1)
      ELSE trim(u.name)
    END,
    CASE
      WHEN instr(trim(u.name), ' ') > 0
        THEN trim(substr(trim(u.name), instr(trim(u.name), ' ') + 1))
      ELSE ''
    END,
    CASE WHEN trim(NEW.career) <> '' THEN NEW.career ELSE 'Ingeniería en Sistemas' END,
    160.0,
    'carlos.andrade@epn.edu.ec',
    1,
    'Sincronizado desde PoliEmpleo'
  FROM users u
  WHERE u.id = NEW.user_id
    AND NEW.origin = 'EPN'
    AND trim(NEW.student_code) <> '';
END;

-- Prácticas -> PoliEmpleo (alta de estudiante o secretaría)
CREATE TRIGGER IF NOT EXISTS trg_usuario_to_users_insert
AFTER INSERT ON Usuario
WHEN NEW.Rol IN ('estudiante', 'secretaria')
  AND NOT EXISTS (SELECT 1 FROM users WHERE lower(email) = lower(NEW.Email))
BEGIN
  INSERT INTO users (email, password_hash, role, name, active)
  VALUES (
    lower(NEW.Email),
    NEW.PasswordHash,
    CASE WHEN NEW.Rol = 'secretaria' THEN 'admin' ELSE 'student' END,
    trim(COALESCE(NEW.Nombres, '') || ' ' || COALESCE(NEW.Apellidos, '')),
    CASE WHEN NEW.Estado = 'Activo' AND NEW.EsEliminado = 0 THEN 1 ELSE 0 END
  );

  INSERT OR IGNORE INTO student_profiles (
    user_id, origin, condicion, institution, career, student_code
  )
  SELECT
    u.id,
    'EPN',
    'Estudiante EPN',
    'Escuela Politécnica Nacional',
    CASE
      WHEN lower(COALESCE(NEW.Carrera, '')) LIKE '%software%' THEN 'Ingeniería de Software'
      WHEN lower(COALESCE(NEW.Carrera, '')) LIKE '%sistemas%' THEN 'Ingeniería de Software'
      WHEN lower(COALESCE(NEW.Carrera, '')) LIKE '%computaci%' THEN 'Computación'
      WHEN lower(COALESCE(NEW.Carrera, '')) LIKE '%electricidad%' THEN 'Electricidad'
      WHEN lower(COALESCE(NEW.Carrera, '')) LIKE '%electr%' THEN 'Electrónica y Automatización'
      WHEN lower(COALESCE(NEW.Carrera, '')) LIKE '%telecom%' THEN 'Telecomunicaciones'
      WHEN lower(COALESCE(NEW.Carrera, '')) LIKE '%datos%' THEN 'Ciencia de Datos e Inteligencia Artificial'
      ELSE COALESCE(NEW.Carrera, '')
    END,
    COALESCE(NEW.Cedula, '')
  FROM users u
  WHERE lower(u.email) = lower(NEW.Email)
    AND NEW.Rol = 'estudiante';
END;

-- Sincronización de cambios de contraseña / estado (con guarda anti-recursión)
CREATE TRIGGER IF NOT EXISTS trg_users_to_usuario_update
AFTER UPDATE OF password_hash, active ON users
WHEN NEW.role IN ('student', 'admin')
BEGIN
  UPDATE Usuario
  SET
    PasswordHash = NEW.password_hash,
    Estado = CASE WHEN NEW.active = 1 THEN 'Activo' ELSE 'Inactivo' END,
    EsEliminado = CASE WHEN NEW.active = 1 THEN 0 ELSE 1 END,
    FechaModificacion = CURRENT_TIMESTAMP
  WHERE lower(Email) = lower(NEW.email)
    AND (
      PasswordHash != NEW.password_hash
      OR Estado != CASE WHEN NEW.active = 1 THEN 'Activo' ELSE 'Inactivo' END
      OR EsEliminado != CASE WHEN NEW.active = 1 THEN 0 ELSE 1 END
    );
END;

CREATE TRIGGER IF NOT EXISTS trg_usuario_to_users_update
AFTER UPDATE OF PasswordHash, Estado, EsEliminado ON Usuario
WHEN NEW.Rol IN ('estudiante', 'secretaria')
BEGIN
  UPDATE users
  SET
    password_hash = NEW.PasswordHash,
    active = CASE WHEN NEW.Estado = 'Activo' AND NEW.EsEliminado = 0 THEN 1 ELSE 0 END
  WHERE lower(email) = lower(NEW.Email)
    AND (
      password_hash != NEW.PasswordHash
      OR active != CASE WHEN NEW.Estado = 'Activo' AND NEW.EsEliminado = 0 THEN 1 ELSE 0 END
    );
END;
