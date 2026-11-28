# LeoControlWeb — ilk kurulum
# Kullanım (yönetici PowerShell):
#   powershell -ExecutionPolicy Bypass -File .\scripts\setup.ps1

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root "backend"
$frontend = Join-Path $root "frontend"

Write-Host "== 1/5 Python sanal ortamı ==" -ForegroundColor Cyan
if (-not (Test-Path (Join-Path $backend ".venv"))) {
    python -m venv (Join-Path $backend ".venv")
}
$python = Join-Path $backend ".venv\Scripts\python.exe"

Write-Host "== 2/5 Python bağımlılıkları ==" -ForegroundColor Cyan
& $python -m pip install --upgrade pip --quiet
& $python -m pip install -r (Join-Path $backend "requirements.txt")

Write-Host "== 3/5 .env kontrolü ==" -ForegroundColor Cyan
$envFile = Join-Path $backend ".env"
if (-not (Test-Path $envFile)) {
    Copy-Item (Join-Path $backend ".env.example") $envFile
    Write-Host "backend\.env oluşturuldu. DATABASE_URL ve SECRET_KEY değerlerini DOLDURUN." -ForegroundColor Yellow
    Write-Host "SECRET_KEY üretmek için:" -ForegroundColor Yellow
    Write-Host "  $python -c `"import secrets; print(secrets.token_urlsafe(48))`"" -ForegroundColor Yellow
    exit 1
}

Write-Host "== 4/5 Veritabanı migration ==" -ForegroundColor Cyan
Push-Location $backend
& $python -m alembic upgrade head
Pop-Location

Write-Host "== 5/5 Frontend bağımlılıkları ==" -ForegroundColor Cyan
Push-Location $frontend
if (-not (Test-Path "node_modules")) {
    npm install
}
npm run build
Pop-Location

Write-Host ""
Write-Host "Kurulum tamam. Başlatmak için: .\scripts\start.ps1" -ForegroundColor Green
