$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "[1/4] Levantando stack de Base de Datos (union-db)..." -ForegroundColor Cyan
docker compose -f "$root\database\docker-compose.yml" up --build -d
if ($LASTEXITCODE -ne 0) { throw "Error levantando database/docker-compose.yml" }

Write-Host "Esperando a que union_db pase el healthcheck..." -ForegroundColor Yellow
$healthy = $false
for ($i = 0; $i -lt 30; $i++) {
    $status = (docker inspect --format='{{.State.Health.Status}}' union_db 2>$null)
    if ($status -eq "healthy") {
        $healthy = $true
        break
    }
    Start-Sleep -Seconds 2
}
if (-not $healthy) { throw "union_db no alcanzo estado healthy a tiempo." }

Write-Host "[2/4] Levantando PoliEmpleo (puerto 3001)..." -ForegroundColor Cyan
docker compose -f "$root\poliempleo\docker-compose.yml" up --build -d
if ($LASTEXITCODE -ne 0) { throw "Error levantando poliempleo/docker-compose.yml" }

Write-Host "[3/4] Levantando Practicas Preprofesionales (puertos 8000 y 3002)..." -ForegroundColor Cyan
docker compose -f "$root\practicas\docker-compose.yml" up --build -d
if ($LASTEXITCODE -ne 0) { throw "Error levantando practicas/docker-compose.yml" }

Write-Host "[4/4] Levantando Portal Unificado (puerto 3000)..." -ForegroundColor Cyan
docker compose -f "$root\portal\docker-compose.yml" up -d
if ($LASTEXITCODE -ne 0) { throw "Error levantando portal/docker-compose.yml" }

Write-Host ""
Write-Host "UnionSistemas levantado correctamente:" -ForegroundColor Green
Write-Host "  - Portal Unificado      : http://localhost:3000"
Write-Host "  - Monitor BD Compartida : http://localhost:8080"
Write-Host "  - PoliEmpleo            : http://localhost:3001"
Write-Host "  - Practicas F_AA_119    : http://localhost:3002"
Write-Host "  - Practicas API (Docs)  : http://localhost:8000/docs"
