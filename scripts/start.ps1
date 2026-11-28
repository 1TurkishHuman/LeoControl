# LeoControlWeb — sunucuyu başlat (yerel ağa açık)
# Kullanım:  powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1
#            powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1 -Port 8013

param(
    [int]$Port = 0,
    # Test veritabanini (leocontrol_test) kullan — demo veriyle denemek icin
    [switch]$TestDb
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root "backend"
$python = Join-Path $backend ".venv\Scripts\python.exe"

if (-not (Test-Path $python)) {
    Write-Host "Sanal ortam bulunamadi. Once scripts\setup.ps1 calistirin." -ForegroundColor Red
    exit 1
}

# --- Port: parametre > .env PORT > 8000 ---
if ($Port -eq 0) {
    $envFile = Join-Path $backend ".env"
    if (Test-Path $envFile) {
        $line = Get-Content $envFile | Where-Object { $_ -match '^\s*PORT\s*=' } | Select-Object -First 1
        if ($line) {
            $parsed = 0
            if ([int]::TryParse(($line -split '=', 2)[1].Trim(), [ref]$parsed)) { $Port = $parsed }
        }
    }
    if ($Port -eq 0) { $Port = 8000 }
}

# --- Port dolu mu? ---
$busy = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($busy) {
    $owner = Get-Process -Id $busy[0].OwningProcess -ErrorAction SilentlyContinue
    Write-Host "HATA: $Port portu zaten kullaniliyor ($($owner.ProcessName))." -ForegroundColor Red
    Write-Host "Baska bir port secin, ornek:" -ForegroundColor Yellow
    Write-Host "  .\scripts\start.ps1 -Port 8013" -ForegroundColor Gray
    Write-Host "veya backend\.env icinde PORT=8013 yapin." -ForegroundColor Gray
    exit 1
}

Push-Location $backend

# --- Test veritabani modu ---
if ($TestDb) {
    $envFile = Join-Path $backend ".env"
    $testUrl = $null
    if (Test-Path $envFile) {
        $line = Get-Content $envFile | Where-Object { $_ -match '^\s*TEST_DATABASE_URL\s*=' } | Select-Object -First 1
        if ($line) { $testUrl = ($line -split '=', 2)[1].Trim() }
    }
    if (-not $testUrl) {
        Write-Host "HATA: TEST_DATABASE_URL tanimli degil (backend\.env)." -ForegroundColor Red
        Pop-Location
        exit 1
    }
    $env:DATABASE_URL = $testUrl
    Write-Host "TEST MODU: leocontrol_test veritabani kullanilacak (demo veri)." -ForegroundColor Yellow
}

Write-Host "Veritabani migration kontrolu..." -ForegroundColor Cyan
& $python -m alembic upgrade head

# --- Yerel ag IP'si: sanal adaptorleri (WSL/Hyper-V/VPN) atla ---
$candidates = Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object {
        $_.IPAddress -notlike "127.*" -and
        $_.IPAddress -notlike "169.254.*" -and
        $_.InterfaceAlias -notmatch 'WSL|vEthernet|Loopback|VirtualBox|VMware|Tailscale|ZeroTier'
    } |
    Sort-Object -Property InterfaceMetric

Write-Host ""
Write-Host "Sunucu baslatiliyor (port $Port). Bu pencereyi KAPATMAYIN." -ForegroundColor Green
Write-Host ""
Write-Host "Bu bilgisayardan:" -ForegroundColor Cyan
Write-Host ("  http://localhost:{0}" -f $Port) -ForegroundColor Green
Write-Host ""
if ($candidates.Count -gt 0) {
    Write-Host "Diger cihazlardan (ayni Wi-Fi/ag):" -ForegroundColor Cyan
    foreach ($ip in $candidates) {
        Write-Host ("  http://{0}:{1}   ({2})" -f $ip.IPAddress, $Port, $ip.InterfaceAlias) -ForegroundColor Green
    }
} else {
    Write-Host "Uygun yerel ag adaptoru bulunamadi." -ForegroundColor Yellow
}
Write-Host ""
Write-Host "Diger cihazlar baglanamiyorsa guvenlik duvari kuralini ekleyin:" -ForegroundColor Yellow
Write-Host ("  (yonetici) New-NetFirewallRule -DisplayName `"LeoControl $Port`" -Direction Inbound -Protocol TCP -LocalPort {0} -Action Allow -Profile Any -RemoteAddress LocalSubnet" -f $Port) -ForegroundColor Gray
Write-Host ""

& $python -m uvicorn app.main:app --host 0.0.0.0 --port $Port

Pop-Location
