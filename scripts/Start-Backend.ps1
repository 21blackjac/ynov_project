param(
  [switch]$Install
)

$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$backendPath = Join-Path $projectRoot "backend"

if (-not (Test-Path $backendPath)) {
  throw "Backend folder not found at: $backendPath"
}

Set-Location $backendPath

if ($Install) {
  Write-Host "Installing backend dependencies..." -ForegroundColor Cyan
  npm install
}

Write-Host "Starting backend on port 4000..." -ForegroundColor Green
npm run dev

