# LeoControlWeb — Docker ile veritabanı yedeği
#
# Kullanım:
#   powershell -ExecutionPolicy Bypass -File .\scripts\docker-backup.ps1
#
# Çıktı: backups\leocontrol_YYYY-MM-DD_HHmm.dump  (pg_dump -Fc, sıkıştırılmış)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$backupDir = Join-Path $root "backups"
if (-not (Test-Path $backupDir)) { New-Item -ItemType Directory -Path $backupDir | Out-Null }

# .env'den kullanıcı/db adı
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

$stamp = Get-Date -Format "yyyy-MM-dd_HHmm"
$outFile = Join-Path $backupDir "leocontrol_$stamp.dump"

Push-Location $root
try {
    $running = docker compose ps --status running --services 2>$null
    if ($running -notcontains "db") {
        Write-Host "Veritabani container'i calismiyor. Once: docker compose up -d" -ForegroundColor Red
        exit 1
    }

    # -T: TTY ayırma (PowerShell yönlendirmesi için gerekli)
    docker compose exec -T db pg_dump -U $dbUser -Fc $dbName > $outFile
    if ($LASTEXITCODE -ne 0) {
        Remove-Item $outFile -Force -ErrorAction SilentlyContinue
        Write-Host "Yedek alinamadi." -ForegroundColor Red
        exit 1
    }
} finally {
    Pop-Location
}

if (Test-Path $outFile) {
    $size = [math]::Round((Get-Item $outFile).Length / 1KB, 1)
    Write-Host "Yedek alindi: $outFile ($size KB)" -ForegroundColor Green
} else {
    Write-Host "Yedek dosyasi olusmadi." -ForegroundColor Red
    exit 1
}

# 30 günden eski yedekleri temizle
Get-ChildItem $backupDir -Filter "leocontrol_*.dump" |
    Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-30) } |
    Remove-Item -Force
