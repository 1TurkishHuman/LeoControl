# LeoControlWeb — Docker'da veritabanı geri yükleme
#
# Kullanım:
#   powershell -ExecutionPolicy Bypass -File .\scripts\docker-restore.ps1 -Dump "backups\leocontrol_2026-11-28_0100.dump"
#
# DİKKAT: Mevcut veritabanı SİLİNİR ve dump'taki hâline döner.
# Önce yedek almanız önerilir: .\scripts\docker-backup.ps1

param(
    [Parameter(Mandatory = $true)]
    [string]$Dump
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

if (-not (Test-Path $Dump)) {
    Write-Host "Dump dosyasi bulunamadi: $Dump" -ForegroundColor Red
    exit 1
}

$envFile = Join-Path $root ".env"
$dbUser = "leocontrol"
$dbName = "leocontrol"
if (Test-Path $envFile) {
    $lines = Get-Content $envFile
    $u = $lines | Where-Object { $_ -match '^POSTGRES_USER=' } | Select-Object -First 1
    $d = $lines | Where-Object { $_ -match '^POSTGRES_DB=' } | Select-Object -First 1
    if ($u) { $dbUser = ($u -split '=', 2)[1].Trim() }
    if ($d) { $dbName = ($d -split '=', 2)[1].Trim() }
}

Write-Host "Bu islem mevcut veritabani verilerini SILER." -ForegroundColor Yellow
$answer = Read-Host "Devam etmek icin 'EVET' yazin"
if ($answer -ne "EVET") {
    Write-Host "Iptal edildi." -ForegroundColor Gray
    exit 0
}

Push-Location $root
try {
    $running = docker compose ps --status running --services 2>$null
    if ($running -notcontains "db") {
        Write-Host "Veritabani container'i calismiyor. Once: docker compose up -d" -ForegroundColor Red
        exit 1
    }

    # Yükleme sırasında uygulama yazmasın
    Write-Host "Uygulama durduruluyor..." -ForegroundColor Cyan
    docker compose stop app | Out-Null

    Write-Host "Geri yukleniyor: $Dump" -ForegroundColor Cyan
    Get-Content $Dump -AsByteStream -ReadCount 0 | docker compose exec -T db pg_restore -U $dbUser -d $dbName --clean --if-exists --no-owner --no-privileges

    if ($LASTEXITCODE -ne 0) {
        Write-Host "Geri yukleme hata verdi (bazi uyarilar normaldir, kontrol edin)." -ForegroundColor Yellow
    }

    Write-Host "Uygulama baslatiliyor..." -ForegroundColor Cyan
    docker compose start app | Out-Null
    Write-Host "Tamamlandi." -ForegroundColor Green
} finally {
    Pop-Location
}
