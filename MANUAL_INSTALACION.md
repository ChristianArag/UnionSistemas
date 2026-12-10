# Manual de Instalación y Puesta en Marcha (desde GitHub)

Guía paso a paso para clonar **UnionSistemas** desde GitHub y levantar los tres servicios Docker independientes (**Base de Datos compartida**, **PoliEmpleo** y **Prácticas Preprofesionales `F_AA_119`**) en **Windows (PowerShell)** o **Linux / macOS / Git Bash**.

---

## 1. Requisitos Previos

Antes de empezar, asegúrate de tener instalado en tu equipo:

1. **Git** (`git --version`) — o descargar el ZIP desde GitHub.
2. **Docker Desktop** (Windows / macOS) o **Docker Engine + Docker Compose v2** (Linux).
   * En **Windows**, abre **Docker Desktop** y espera hasta que el estado indique **Engine running** (ícono verde en la barra inferior) usando contenedores **Linux / WSL 2**.
   * Comprueba en terminal:
     ```bash
     docker --version
     docker compose version
     ```
3. **Puertos disponibles en tu máquina:**
   * `8080` → Monitor y API de estado de la Base de Datos compartida (`union_db`)
   * `3001` → **PoliEmpleo** (`union_poliempleo`)
   * `3002` → **Prácticas Preprofesionales `F_AA_119`** — Frontend (`union_practicas_frontend`)
   * `8000` → **Prácticas Preprofesionales `F_AA_119`** — Backend FastAPI (`union_practicas_backend`)

---

## 2. Descargar el Proyecto de GitHub

### Opción A: Clonar con Git (recomendado)

```bash
git clone https://github.com/ChristianArag/UnionSistemas.git
cd UnionSistemas
```

### Opción B: Descarga en `.zip`

1. En GitHub pulsa **Code → Download ZIP**.
2. Descomprime la carpeta en tu equipo.
3. Abre una terminal dentro de la carpeta `UnionSistemas`.

---

## 3. Configurar Variables de Entorno

Copia la plantilla `.env.example` a `.env` en la raíz de `UnionSistemas`:

* **Windows (PowerShell):**
  ```powershell
  Copy-Item .env.example .env
  ```
* **Linux / macOS / Git Bash:**
  ```bash
  cp .env.example .env
  ```

El archivo `.env` ya funciona con los valores por defecto en local (`localhost`). Si deseas personalizar algo, edita `.env`:

| Variable | Por defecto | Para qué sirve |
| :--- | :--- | :--- |
| `DB_ADMIN_PORT` | `8080` | Puerto del monitor de la base de datos compartida |
| `POLIEMPLEO_PORT` | `3001` | Puerto web de PoliEmpleo |
| `PRACTICAS_PORT` | `3002` | Puerto web de Prácticas `F_AA_119` |
| `PRACTICAS_API_PORT` | `8000` | Puerto de la API FastAPI de Prácticas |
| `SERVER_IP` | `localhost` | Cambia a la IP LAN o dominio del servidor si otros equipos accederán por red (requiere `--build`) |
| `SEED_DEMO` | `true` | `true` carga datos y cuentas demo en el primer arranque; `false` inicia tablas vacías |
| `COOKIE_SECURE` | `false` | Cambia a `true` únicamente si publicas detrás de HTTPS |
| `AI_API_KEY` | vacío | Opcional: clave DeepSeek/OpenAI para lectura inteligente de CVs en PoliEmpleo |
| `DEEPSEEK_API_KEY` | vacío | Opcional: clave DeepSeek para redacción asistida de Actas en Prácticas |

---

## 4. Levantar los Servicios Docker

> **Importante:** la primera vez (y cada vez que limpies los volúmenes), el contenedor de la **Base de Datos (`database/`) debe levantarse primero**, porque es quien crea la red Docker `union_sistemas_net`, el volumen compartido `union_sistemas_db_data` y el archivo `/database/union_sistemas.db` (sembrado desde `database/seed/poliempleo_base.db`).

### Modalidad A: Levantar los 3 Docker por separado (en orden)

#### Paso 1 — Base de datos compartida (`union_db`)

```bash
docker compose -f database/docker-compose.yml up --build -d
```

Espera unos segundos y verifica que aparezca `(healthy)`:

```bash
docker ps --filter "name=union_db"
```

#### Paso 2 — PoliEmpleo (`union_poliempleo`)

```bash
docker compose -f poliempleo/docker-compose.yml up --build -d
```

#### Paso 3 — Sistema de Prácticas `F_AA_119` (`union_practicas_backend` + `union_practicas_frontend`)

```bash
docker compose -f practicas/docker-compose.yml up --build -d
```

> **Atajo automático en Windows PowerShell:** el script `.\up.ps1` ejecuta exactamente esos 3 pasos en orden esperando a que `union_db` esté `healthy`:
> ```powershell
> Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
> .\up.ps1
> ```

---

### Modalidad B: Levantar todo en un solo comando (compose raíz)

Si prefieres orquestar los 4 contenedores desde la raíz de `UnionSistemas`:

```bash
docker compose up --build -d
```

*(El primer build descarga las imágenes base de Node, Python y LibreOffice y compila Next.js; puede tardar varios minutos dependiendo de tu conexión).*

---

## 5. Verificación y Enlaces de Acceso

Comprueba que los **4 contenedores** están corriendo:

```bash
docker ps
```

Deberías ver:
* `union_db` (`0.0.0.0:8080->8080/tcp`, estado `healthy`)
* `union_poliempleo` (`0.0.0.0:3001->3001/tcp`, estado `healthy`)
* `union_practicas_backend` (`0.0.0.0:8000->8000/tcp`)
* `union_practicas_frontend` (`0.0.0.0:3002->3002/tcp`)

Abre en tu navegador:

* **Monitor BD Compartida:** http://localhost:8080 (JSON salud: http://localhost:8080/health · estadísticas: http://localhost:8080/api/stats)
* **PoliEmpleo:** http://localhost:3001
* **Prácticas Preprofesionales (`F_AA_119`):** http://localhost:3002
* **API FastAPI (Swagger / Health):** http://localhost:8000/docs y http://localhost:8000/health

---

## 6. Cuentas Listas para Probar

Ambos sistemas comparten la misma tabla/sincronización de usuarios y verifican contraseñas con `scrypt` compatible entre Node.js y Python:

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

## 7. Operación Diaria, Actualización y Respaldos

### Ver logs en tiempo real

```bash
docker logs -f union_db
docker logs -f union_poliempleo
docker logs -f union_practicas_backend
docker logs -f union_practicas_frontend
```

### Detener los servicios conservando la base de datos

* **En Windows PowerShell:**
  ```powershell
  .\down.ps1
  ```
* **Manualmente (en orden inverso, para liberar la red compartida):**
  ```bash
  docker compose -f practicas/docker-compose.yml down
  docker compose -f poliempleo/docker-compose.yml down
  docker compose -f database/docker-compose.yml down
  ```
* **Si usaste el compose raíz:**
  ```bash
  docker compose down
  ```

### Reiniciar la base de datos desde cero (¡borra datos guardados!)

* **En Windows PowerShell:**
  ```powershell
  .\down.ps1 -Purge
  ```
* **Manualmente:**
  ```bash
  docker compose -f practicas/docker-compose.yml down -v
  docker compose -f poliempleo/docker-compose.yml down -v
  docker compose -f database/docker-compose.yml down -v
  ```
  *(O si levantaste con el compose raíz: `docker compose down -v`).*

### Actualizar luego de hacer `git pull`

```bash
git pull
docker compose -f database/docker-compose.yml up --build -d
docker compose -f poliempleo/docker-compose.yml up --build -d
docker compose -f practicas/docker-compose.yml up --build -d
```

### Sacar un respaldo de la base de datos compartida

```bash
docker cp union_db:/database/union_sistemas.db ./backup_union_sistemas.db
```

*(Si necesitas consolidar cambios recientes en WAL antes de copiar, detén primero `poliempleo` y `practicas` o usa `sqlite3` dentro del contenedor).*

---

## 8. Solución de Problemas Comunes

1. **`failed to connect to the docker API` / `Cannot connect to the Docker daemon`**
   * Docker Desktop no está encendido. Ábrelo, espera a que el motor Linux termine de iniciar y vuelve a ejecutar el comando.

2. **`network union_sistemas_net declared as external, but could not be found` o `volume union_sistemas_db_data declared as external, but could not be found`**
   * Intentaste levantar `poliempleo/` o `practicas/` antes de levantar `database/`. Ejecuta primero:
     ```bash
     docker compose -f database/docker-compose.yml up --build -d
     ```

3. **`Bind for 0.0.0.0:3001 failed: port is already allocated` (o `3002`, `8000`, `8080`)**
   * Hay otra aplicación ocupando ese puerto. Detén el otro servicio o cambia el puerto en tu archivo `.env` (por ejemplo `POLIEMPLEO_PORT=3011`) y vuelve a ejecutar `up --build -d`.

4. **En Windows PowerShell aparece `cannot be loaded because running scripts is disabled`**
   * Habilita la ejecución solo para la ventana actual de PowerShell antes de correr `.\up.ps1` o `.\down.ps1`:
     ```powershell
     Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
     ```

5. **Accedes desde otra PC de la red y el frontend de Prácticas no alcanza la API**
   * En `.env`, cambia `SERVER_IP=localhost` por la IP del servidor (ej. `SERVER_IP=192.168.1.50`) y reconstruye el frontend de Prácticas y PoliEmpleo (`--build`) porque las variables `NEXT_PUBLIC_*` se compilan en tiempo de build.
