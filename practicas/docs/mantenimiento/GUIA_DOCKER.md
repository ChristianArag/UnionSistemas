# Guía de Docker, Bases de Datos y Entorno Local

Esta guía consolida la configuración de contenedores Docker, la inicialización o reseteo de las bases de datos (**SQL Server DGIP** y **SQLite**), las credenciales de prueba y el arranque en modo desarrollo (*hot-reload*).

---

## 1. Arquitectura Dockerizada

El archivo [`docker-compose.yml`](../../docker-compose.yml) orquesta **3 contenedores** principales:

| Contenedor | Imagen | Puerto Host | Función |
|------------|--------|-------------|---------|
| `epn_sqlserver` | `mcr.microsoft.com/azure-sql-edge` | `14333` → `1433` | Simula la BD maestra DGIP (alumnos, tutores, carreras, convenios, proyectos) |
| `epn_backend` | `python:3.11-slim` (custom + LibreOffice) | `8000` | API REST FastAPI + SQLite + generación XLSX/PDF/DOCX |
| `epn_frontend` | `node:20-alpine` (custom) | `3000` | UI Next.js (standalone) |

### Persistencia (Bind Mounts y Volúmenes)

| Recurso | Tipo | Ruta en Host | Propósito |
|---------|------|--------------|-----------|
| Base de datos SQLite | Bind mount | `./storage/database` | `epn_informes.db` (visible y editable desde el host) |
| Archivos subidos | Bind mount | `./storage/datafile` | PDFs históricos firmados (`pdf_firmados/`) |
| Archivos generados | Bind mount | `./storage/generated` | Exportaciones `.xlsx`, `.pdf` y actas `.docx` |
| Datos de SQL Server | Volumen Docker | `sqlserver_data` | Persistencia de la BD `DGIP` entre reinicios |

---

## 2. Comandos Esenciales de Docker

```powershell
# Levantar todo el sistema (primera vez o tras cambios de código/Dockerfile)
docker compose up -d --build

# Levantar sin reconstruir (solo reiniciar contenedores)
docker compose up -d

# Ver logs en tiempo real (todos o un servicio específico)
docker compose logs -f
docker compose logs -f backend

# Detener contenedores conservando los datos
docker compose down

# Reiniciar desde cero (⚠️ ELIMINA el volumen sqlserver_data)
docker compose down -v

# Reconstruir un único servicio
docker compose up -d --build backend
```

---

## 3. Configuración y Reset de Bases de Datos

> Para consultar el detalle de todas las tablas y vistas (`vw*`), revisa [`../arquitectura/DICCIONARIO_DATOS.md`](../arquitectura/DICCIONARIO_DATOS.md).

### 3.1 SQL Server — Simulación DGIP (`setup_dgip_simulation.sql`)

El script [`backend/scripts/setup_dgip_simulation.sql`](../../backend/scripts/setup_dgip_simulation.sql) crea o recrea la base de datos `DGIP`, sus tablas base y las vistas estandarizadas (`vwAlumno`, `vwTutor`, `vwCarrera`, `vwAsignatura`, `vwCarreraAsignatura`, `vwConvenio`, `vwProyectoInvestigacion`, `vwProyectoVinculacion`).

**Opción A: Desde SSMS (SQL Server Management Studio)**
1. Conéctate a **Servidor:** `localhost,14333` · **Autenticación:** SQL Server Authentication · **Usuario:** `sa` · **Contraseña:** `EpnDGIP2026!`.
2. Abre `backend/scripts/setup_dgip_simulation.sql` y presiona **F5** (*Ejecutar*).
3. *(Opcional)* Si SSMS marca subrayados rojos en vistas nuevas, presiona `Ctrl + Shift + R` para refrescar el caché de IntelliSense.

**Opción B: Desde Terminal / PowerShell (sin SSMS)**
```powershell
docker cp "backend/scripts/setup_dgip_simulation.sql" epn_sqlserver:/tmp/setup_dgip.sql
docker exec -it epn_sqlserver /opt/mssql-tools/bin/sqlcmd -S localhost -U SA -P "EpnDGIP2026!" -i /tmp/setup_dgip.sql
```

### 3.2 SQLite — Reset limpio de `epn_informes.db` (Desarrollo Local)

Si necesitas recrear desde cero el esquema relacional local ([`backend/scripts/setup_sqlite_schema.sql`](../../backend/scripts/setup_sqlite_schema.sql)) y volver a sembrar los usuarios de prueba:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1

# 1. Eliminar la BD SQLite anterior
Remove-Item "..\storage\database\epn_informes.db" -Force -ErrorAction SilentlyContinue

# 2. Aplicar el esquema DDL
python -c "import sqlite3; conn = sqlite3.connect('../storage/database/epn_informes.db'); conn.executescript(open('scripts/setup_sqlite_schema.sql', encoding='utf-8').read()); conn.close(); print('✅ Base de datos SQLite creada')"

# 3. Sembrar usuarios iniciales
python scripts/seed_usuarios.py
```

---

## 4. Arranque en Desarrollo Nativo (Hot-Reload)

Si vas a programar activamente, se recomienda levantar **solo SQL Server en Docker** (`docker compose up -d sqlserver`) y ejecutar Backend y Frontend de forma nativa:

```powershell
# Terminal 1 — Backend (⚠️ mantener UNA SOLA instancia en el puerto 8000)
cd backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Terminal 2 — Frontend (Next.js + Turbopack)
cd frontend
npm install
npm run dev
```

| Servicio | URL |
|----------|-----|
| **Frontend** | [http://localhost:3000](http://localhost:3000) |
| **Backend Swagger** | [http://localhost:8000/docs](http://localhost:8000/docs) |

---

## 5. Credenciales de Prueba

Al iniciar por primera vez, el backend siembra 6 usuarios en SQLite con la contraseña **`epn2026`**:

| Rol | Email | Contraseña | Cédula vinculada (DGIP) |
|-----|-------|------------|-------------------------|
| 👩‍💼 **Secretaría** | `secretaria@epn.edu.ec` | `epn2026` | `1709876543` |
| 👨‍🏫 **Tutor** | `carlos.andrade@epn.edu.ec` | `epn2026` | `1712345678` |
| 🎓 **Estudiante 1** | `genesis.vasconez@epn.edu.ec` | `epn2026` | `1723456789` |
| 🎓 **Estudiante 2** | `miguel.torres@epn.edu.ec` | `epn2026` | `1734567890` |
| 🎓 **Estudiante 3** | `valeria.mora@epn.edu.ec` | `epn2026` | `1745678901` |
| 🎓 **Estudiante 4** | `diana.mora@epn.edu.ec` | `epn2026` | `1799999999` |

---

## 6. Solución de Problemas Comunes

- **Error 18456 (`Login failed for user 'sa'` en SQL Server):** Ocurre si el volumen quedó corrupto en una creación previa. Ejecuta `docker compose down -v` y luego `docker compose up -d --build`.
- **Login se queda "colgado" indefinidamente:** Verifica que no haya más de un proceso `uvicorn` escuchando en el puerto `8000`. Mata los procesos huérfanos y deja una única terminal backend activa.
- **Rutas incorrectas tras hacer `git pull`:** Revisa los pasos obligatorios de [`CONSIDERACIONES_MANTENIMIENTO.md`](./CONSIDERACIONES_MANTENIMIENTO.md) para actualizar tu `backend/.env`.
