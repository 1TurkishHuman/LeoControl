# LeoControlWeb — veritabanı yedeği
# Kullanım:  powershell -ExecutionPolicy Bypass -File .\scripts\backup.ps1
# Günlük otomatik yedek için Görev Zamanlayıcı'ya bu komutu ekleyin.

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$backupDir = Join-Path $root "backups"

if (-not (Test-Path $backupDir)) { New-Item -ItemType Directory -Path $backupDir | Out-Null }

# .env içinden DATABASE_URL okunur
$envFile = Join-Path $root "backend\.env"
if (-not (Test-Path $envFile)) {
    Write-Host "backend\.env bulunamadı." -ForegroundColor Red
    exit 1
}

$line = Get-Content $envFile | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1
$url = ($line -split '=', 2)[1].Trim()

# postgresql+psycopg://kullanici:sifre@host:port/veritabani
if ($url -notmatch '^postgresql\+psycopg://([^:]+):([^@]*)@([^:/]+):?(\d+)?/(.+)$') {
    Write-Host "DATABASE_URL çözümlenemedi: $url" -ForegroundColor Red
    exit 1
}
$dbUser = $Matches[1]
$dbPass = $Matches[2]
$dbHost = $Matches[3]
$dbPort = if ($Matches[4]) { $Matches[4] } else { "5432" }
$dbName = $Matches[5]

$pgDump = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\pg_dump.exe" -ErrorAction SilentlyContinue |
    Sort-Object FullName -Descending | Select-Object -First 1
if (-not $pgDump) {
    Write-Host "pg_dump.exe bulunamadı." -ForegroundColor Red
    exit 1
}

$stamp = Get-Date -Format "yyyy-MM-dd_HHmm"
$outFile = Join-Path $backupDir "leocontrol_$stamp.dump"

$env:PGPASSWORD = $dbPass
& $pgDump.FullName -h $dbHost -p $dbPort -U $dbUser -Fc -f $outFile $dbName
$env:PGPASSWORD = $null

if (Test-Path $outFile) {
    $size = [math]::Round((Get-Item $outFile).Length / 1KB, 1)
    Write-Host "Yedek alındı: $outFile ($size KB)" -ForegroundColor Green
} else {
    Write-Host "Yedek alınamadı." -ForegroundColor Red
    exit 1
}

# 30 günden eski yedekleri temizle
Get-ChildItem $backupDir -Filter "leocontrol_*.dump" |
    Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-30) } |
    Remove-Item -Force
