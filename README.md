# UnionSistemas · PoliEmpleo + Prácticas Preprofesionales (`F_AA_119`)

Integración de ambos sistemas de la **Facultad de Ingeniería de Sistemas (EPN)** con **contenedores Docker independientes** y **una única base de datos SQLite compartida** (`union_sistemas.db` en modo WAL).

> **¿Acabas de clonar el proyecto desde GitHub?** Sigue la guía paso a paso en **[MANUAL_INSTALACION.md](./MANUAL_INSTALACION.md)**.

---

## 1. Arquitectura de Contenedores y Servicios

| Stack Docker | Archivo Compose | Contenedores | Puerto Host | Rol |
| :--- | :--- | :--- | :---: | :--- |
| **Base de Datos** | `database/docker-compose.yml` | `union_db` | `8080` | Inicializa `union_sistemas.db` (30 tablas + 8 vistas `vw*` + triggers), activa modo WAL y expone `/health`, `/api/stats` y panel web. |
| **PoliEmpleo** | `poliempleo/docker-compose.yml` | `union_poliempleo` | `3001` | Bolsa de empleo, CV Harvard, afinidad y Observatorio FIS (Next.js 14 + `node:sqlite`). |
| **Prácticas F_AA_119** | `practicas/docker-compose.yml` | `union_practicas_backend`, `union_practicas_frontend` | `8000`, `3002` | Gestión de informes `F_AA_119`, Excel/PDF, KPIs de Comisión y Actas (FastAPI + Next.js). |

* **Volumen compartido:** `union_sistemas_db_data` montado en `/database` en los tres stacks (`DB_FILE=/database/union_sistemas.db` y `SQLITE_URL=sqlite+aiosqlite:////database/union_sistemas.db`).
* **Red Docker compartida:** `union_sistemas_net`.
* **Volumen de archivos PoliEmpleo:** `union_poliempleo_uploads` montado en `/data` (PDFs y fotos de perfil).

---

## 2. Cómo levantar los Docker

### Opción A: Levantar los 3 stacks por separado (en orden)

> La primera vez debe levantarse `database/` primero para crear la red `union_sistemas_net`, el volumen `union_sistemas_db_data` y el archivo `/database/union_sistemas.db`.

```powershell
# 1. Base de datos compartida (esperar a que esté healthy)
docker compose -f database/docker-compose.yml up --build -d

# 2. PoliEmpleo
docker compose -f poliempleo/docker-compose.yml up --build -d

# 3. Sistema de Prácticas Preprofesionales
docker compose -f practicas/docker-compose.yml up --build -d
```

O con los scripts auxiliares en PowerShell:

```powershell
.\up.ps1       # Levanta los 3 stacks en orden esperando el healthcheck de union_db
.\down.ps1     # Detiene los 3 stacks conservando la base de datos
.\down.ps1 -Purge  # Detiene y elimina volúmenes
```

### Opción B: Levantar todo con el `docker-compose.yml` raíz

```powershell
docker compose up --build -d
```

---

## 3. Accesos y Credenciales

Una vez arriba, accede en tu navegador:
* **Panel BD Compartida:** http://localhost:8080
* **PoliEmpleo:** http://localhost:3001
* **Prácticas Preprofesionales (`F_AA_119`):** http://localhost:3002 (API Swagger: http://localhost:8000/docs)

### Cuentas sincronizadas en ambos sistemas

Las contraseñas utilizan formato `scrypt$<salt>$<hash>` verificable tanto en Node.js como en Python, y los triggers SQLite sincronizan altas, bajas y cambios de clave entre `users`/`student_profiles` (PoliEmpleo) y `Usuario` (Prácticas).

| Rol | Correo | Contraseña | PoliEmpleo (`:3001`) | Prácticas (`:3002`) |
| :--- | :--- | :---: | :---: | :---: |
| **Estudiante EPN (Demo)** | `estudiante@demo.com` | `123456` | Postulante | Estudiante |
| **Estudiante EPN 1** | `genesis.vasconez@epn.edu.ec` | `epn2026` | Postulante | Estudiante |
| **Estudiante EPN 2** | `miguel.torres@epn.edu.ec` | `epn2026` | Postulante | Estudiante |
| **Estudiante EPN 3** | `valeria.mora@epn.edu.ec` | `epn2026` | Postulante | Estudiante |
| **Estudiante EPN 4** | `diana.mora@epn.edu.ec` | `epn2026` | Postulante | Estudiante |
| **Administración / Secretaría** | `admin@demo.com` | `123456` | Admin | Secretaría |
| **Secretaría EPN** | `secretaria@epn.edu.ec` | `epn2026` | Admin | Secretaría |
| **Tutor Académico** | `carlos.andrade@epn.edu.ec` | `epn2026` | — | Tutor |
| **Empresa Demo** | `empresa@demo.com` | `123456` | Empresa | — |

---

## 4. Estructura de la Base de Datos Única (`union_sistemas.db`)

* **17 tablas de PoliEmpleo:** `users`, `sessions`, `student_profiles`, `company_profiles`, `tags`, `user_tags`, `jobs`, `job_tags`, `applications`, `application_events`, `notifications`, `senales`, `tic_proyectos`, `tic_componentes`, `retos`, `aliados`, `atenciones`.
* **5 tablas de Prácticas:** `Usuario`, `Formulario`, `FormularioDetalle`, `FileStorage`, `ActaDocumento`.
* **8 tablas DGIP + 8 vistas `vw*`:** `TBL_TUTORES` (`vwTutor`), `TBL_ALUMNOS` (`vwAlumno`), `TBL_CATALOGO_CARRERAS` (`vwCarrera`), `TBL_ASIGNATURAS` (`vwAsignatura`), `TBL_CARRERA_ASIGNATURA` (`vwCarreraAsignatura`), `TBL_CONVENIOS_ACTIVOS` (`vwConvenio`, que incluye también empresas de PoliEmpleo con `convenio_estado = 'Vigente'`), `TBL_PROYECTOS_INVESTIGACION_ACTIVOS` (`vwProyectoInvestigacion`) y `TBL_PROYECTOS_VINCULACION_ACTIVOS` (`vwProyectoVinculacion`).
