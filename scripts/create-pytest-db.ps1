# LeoControlWeb — pytest icin AYRI ve KORUMALI veritabani olustur
#
# NEDEN: pytest her calistirmada tablolari TRUNCATE eder. Bu yuzden testler
# ana (leocontrol) veya demo (leocontrol_test) veritabanina ASLA dokunmamali.
# Bu script 'leocontrol_pytest' veritabanini olusturur.
#
# Kullanim:
#   cd LeoControlWeb
#   .\scripts\create-pytest-db.ps1
#
# Postgres superuser sifresini sorar (postgres kullanicisi).
# Idempotent: veritabani zaten varsa tekrar olusturmaz.

$ErrorActionPreference = "Stop"

$DbName = "leocontrol_pytest"
$DbUser = "leocontrol"
$pgBin = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\psql.exe" -ErrorAction SilentlyContinue |
    Sort-Object FullName -Descending | Select-Object -First 1

if (-not $pgBin) {
    Write-Host "psql.exe bulunamadi. PostgreSQL kurulu mu?" -ForegroundColor Red
    exit 1
}

Write-Host "=== LeoControl pytest veritabani olusturma ===" -ForegroundColor Cyan

# Zaten var mi? (leocontrol kullanicisiyla kontrol — sifre gerektirmez sekilde degil,
# bu yuzden superuser baglantisi uzerinden yapilir)
$envFile = Join-Path (Split-Path -Parent $PSScriptRoot) "backend\.env"
if (Test-Path $envFile) {
    $line = Get-Content $envFile | Where-Object { $_ -match '^\s*TEST_DATABASE_URL\s*=' } | Select-Object -First 1
    if ($line) {
        $url = ($line -split '=', 2)[1].Trim()
        if ($url -match '^postgresql\+psycopg://([^:]+):([^@]*)@([^:/]+):?(\d+)?/(.+)$') {
            $DbUser = $Matches[1]
            $DbHost = $Matches[3]
            $DbPort = if ($Matches[4]) { $Matches[4] } else { "5432" }
        }
    }
}

if (-not $DbHost) { $DbHost = "127.0.0.1"; $DbPort = "5432" }

Write-Host "Hedef veritabani : $DbName"
Write-Host "Sahibi (owner)   : $DbUser"
Write-Host "Sunucu           : ${DbHost}:${DbPort}"
Write-Host ""

$superUser = Read-Host "Postgres superuser adi (bos = postgres)"
if ([string]::IsNullOrWhiteSpace($superUser)) { $superUser = "postgres" }
$sec = Read-Host "Postgres superuser sifresi" -AsSecureString
$plain = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
    [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
)

$env:PGPASSWORD = $plain

# 1) Veritabani var mi?
$exists = & $pgBin.FullName -h $DbHost -p $DbPort -U $superUser -d postgres -tAc `
    "SELECT 1 FROM pg_database WHERE datname = '$DbName'"

if ($exists -eq "1") {
    Write-Host "'$DbName' zaten mevcut. Atlaniyor." -ForegroundColor Yellow
} else {
    Write-Host "Olusturuluyor..." -ForegroundColor Cyan
    & $pgBin.FullName -h $DbHost -p $DbPort -U $superUser -d postgres -c `
        "CREATE DATABASE $DbName OWNER $DbUser ENCODING 'UTF8'"
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Olusturma basarisiz." -ForegroundColor Red
        $env:PGPASSWORD = $null
        exit 1
    }
    Write-Host "'$DbName' olusturuldu." -ForegroundColor Green
}

# 2) Kullaniciya tam yetki ver (owner zaten verildi, emin olmak icin)
& $pgBin.FullName -h $DbHost -p $DbPort -U $superUser -d postgres -c `
    "GRANT ALL PRIVILEGES ON DATABASE $DbName TO $DbUser" | Out-Null

$env:PGPASSWORD = $null

Write-Host ""
Write-Host "=== Tamamlandi ===" -ForegroundColor Green
Write-Host "Testler artik yalnizca '$DbName' uzerinde calisacak."
Write-Host "Dogrulamak icin:"
Write-Host "  cd backend" -ForegroundColor Gray
Write-Host "  .\.venv\Scripts\python.exe -m pytest tests -q" -ForegroundColor Gray
