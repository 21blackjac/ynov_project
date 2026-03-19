param(
  [switch]$Install,
  [switch]$ExposeHost
)

$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$backendScript = Join-Path $PSScriptRoot "Start-Backend.ps1"
$frontendScript = Join-Path $PSScriptRoot "Start-Frontend.ps1"

$backendArgs = @("-NoExit", "-ExecutionPolicy", "Bypass", "-File", "`"$backendScript`"")
$frontendArgs = @("-NoExit", "-ExecutionPolicy", "Bypass", "-File", "`"$frontendScript`"")

if ($Install) {
  $backendArgs += "-Install"
  $frontendArgs += "-Install"
}

if ($ExposeHost) {
  $frontendArgs += "-ExposeHost"
}

Write-Host "Opening backend and frontend terminals..." -ForegroundColor Cyan

Start-Process powershell -WorkingDirectory $projectRoot -ArgumentList $backendArgs
Start-Process powershell -WorkingDirectory $projectRoot -ArgumentList $frontendArgs

Write-Host "Done. Two PowerShell windows were opened." -ForegroundColor Green

