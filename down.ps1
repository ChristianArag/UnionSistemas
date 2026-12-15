param(
    [switch]$Purge
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

$downArgs = @("down")
if ($Purge) {
    $downArgs += "-v"
}

Write-Host "[1/4] Deteniendo Portal Unificado..." -ForegroundColor Cyan
docker compose -f "$root\portal\docker-compose.yml" @downArgs

Write-Host "[2/4] Deteniendo Practicas Preprofesionales..." -ForegroundColor Cyan
docker compose -f "$root\practicas\docker-compose.yml" @downArgs

Write-Host "[3/4] Deteniendo PoliEmpleo..." -ForegroundColor Cyan
docker compose -f "$root\poliempleo\docker-compose.yml" @downArgs

Write-Host "[4/4] Deteniendo Base de Datos compartida..." -ForegroundColor Cyan
docker compose -f "$root\database\docker-compose.yml" @downArgs

if ($Purge) {
    Write-Host "Volumenes eliminados (-Purge)." -ForegroundColor Yellow
} else {
    Write-Host "Contenedores detenidos. Los datos en union_sistemas_db_data se conservan." -ForegroundColor Green
}
