# ============================================================
# Smart E-Waste Recycling System – Local Development Launcher
# ============================================================
# Usage: powershell -ExecutionPolicy Bypass -File .\run_dev.ps1
# Starts the FastAPI backend (port 8000) and Vite frontend (port 5173)
# in separate PowerShell windows.

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  Smart E-Waste Recycling System - Dev Launcher" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

# -- Verify model weights exist ----------------------------------------
$weightsPath = "ml\weights\ewaste_resnet18.pth"
if (-not (Test-Path $weightsPath)) {
    Write-Host "[WARNING] Model weights not found at $weightsPath" -ForegroundColor Yellow
    Write-Host "          Run the following before using the AI assessment feature:" -ForegroundColor Yellow
    Write-Host "            `$env:PYTHONPATH = '.'; python ml/train.py" -ForegroundColor Yellow
    Write-Host ""
}

# -- Verify .env exists ------------------------------------------------
if (-not (Test-Path ".env")) {
    Write-Host "[ERROR] .env file not found. Copy .env.example and fill in values:" -ForegroundColor Red
    Write-Host "          Copy-Item .env.example .env" -ForegroundColor Red
    exit 1
}

# -- Start backend -------------------------------------------------------
Write-Host "[1/2] Starting FastAPI backend on http://127.0.0.1:8000 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$env:PYTHONPATH = '.'; uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload"

Start-Sleep -Seconds 2

# -- Start frontend ------------------------------------------------------
Write-Host "[2/2] Starting Vite frontend on http://localhost:5173 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location frontend; npm run dev"

Write-Host ""
Write-Host "------------------------------------------------------------" -ForegroundColor Cyan
Write-Host "  Backend API : http://127.0.0.1:8000" -ForegroundColor White
Write-Host "  Swagger UI  : http://127.0.0.1:8000/docs" -ForegroundColor White
Write-Host "  Frontend    : http://localhost:5173" -ForegroundColor White
Write-Host "------------------------------------------------------------" -ForegroundColor Cyan
Write-Host ""
Write-Host "Press Ctrl+C in each spawned window to stop the servers." -ForegroundColor DarkGray
Write-Host ""
