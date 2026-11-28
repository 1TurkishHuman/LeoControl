# LeoControlWeb — Wi-Fi / yerel ağ erişim testi
#
# Bu script SADECE TEST içindir:
#   - 8013 portuna yerel ağdan erişim açar (test sunucusu)
#   - 8000 portu zaten normal kullanım için açık olabilir
#
# Kullanım (yönetici PowerShell):
#   powershell -ExecutionPolicy Bypass -File .\scripts\test-lan-access.ps1
#
# Kaldırma:
#   powershell -ExecutionPolicy Bypass -File .\scripts\test-lan-access.ps1 -Remove

param([switch]$Remove)

$ErrorActionPreference = "Stop"
$ruleName = "LeoControlWeb Test 8013 (Yerel Ag)"
$port = 8013

$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
    [Security.Principal.WindowsBuiltInRole]::Administrator
)
if (-not $isAdmin) {
    Write-Host "Yonetici olarak calistirilmalidir." -ForegroundColor Red
    exit 1
}

if ($Remove) {
    $r = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue
    if ($r) { Remove-NetFirewallRule -DisplayName $ruleName; Write-Host "Kural kaldirildi." -ForegroundColor Green }
    else { Write-Host "Kural zaten yok." -ForegroundColor Yellow }
    exit 0
}

$existing = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue
if ($existing) {
    Set-NetFirewallRule -DisplayName $ruleName -Enabled True | Out-Null
    Write-Host "Kural zaten var, etkinlestirildi." -ForegroundColor Yellow
} else {
    New-NetFirewallRule `
        -DisplayName $ruleName `
        -Direction Inbound `
        -Protocol TCP `
        -LocalPort $port `
        -Action Allow `
        -Profile Any `
        -RemoteAddress LocalSubnet `
        -Description "LeoControlWeb test sunucusu (yalnizca yerel ag)" | Out-Null
    Write-Host "Kural eklendi: $ruleName (port $port, yalnizca LocalSubnet)" -ForegroundColor Green
}

Write-Host ""
Write-Host "=== Test icin kullanilacak adres ===" -ForegroundColor Cyan
Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" } |
    ForEach-Object {
        Write-Host ("  http://{0}:{1}   ({2})" -f $_.IPAddress, $port, $_.InterfaceAlias) -ForegroundColor Green
    }

Write-Host ""
Write-Host "NOT: vEthernet (WSL) ve 172.x adresleri container/sanal aglardir." -ForegroundColor Gray
Write-Host "Telefon veya baska PC icin Wi-Fi adaptorunun adresini kullanin." -ForegroundColor Gray
