# Run With PowerShell

This project can be run entirely with Windows PowerShell.

## 1) First run (install + start)

From the project root:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\Start-Dev.ps1 -Install -ExposeHost
```

This opens two terminals:
- Backend (`npm run dev`)
- Frontend (`npm run dev -- --host`)

## 2) Next runs (start only)

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\Start-Dev.ps1 -ExposeHost
```

## 3) Run each service separately

Backend:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\Start-Backend.ps1
```

Frontend:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\Start-Frontend.ps1 -ExposeHost
```

