param(
  [switch]$Install,
  [switch]$ExposeHost
)

$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$frontendPath = Join-Path $projectRoot "frontend"

if (-not (Test-Path $frontendPath)) {
  throw "Frontend folder not found at: $frontendPath"
}

Set-Location $frontendPath

if ($Install) {
  Write-Host "Installing frontend dependencies..." -ForegroundColor Cyan
  npm install
}

if ($ExposeHost) {
  Write-Host "Starting frontend with --host..." -ForegroundColor Green
  npm run dev -- --host
} else {
  Write-Host "Starting frontend..." -ForegroundColor Green
  npm run dev
}

