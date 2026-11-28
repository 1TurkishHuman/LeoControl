# LeoControlWeb — Windows güvenlik duvarı kuralı
#
# Yönetici PowerShell'de bir kez çalıştırın:
#   powershell -ExecutionPolicy Bypass -File .\scripts\open-firewall.ps1
#
# Ne yapar:
#   - 8000 portuna YALNIZCA yerel alt ağdan (LocalSubnet) erişim açar.
#   - Ağ profili Public olsa bile çalışır (fabrika ağı çoğu zaman "Public" görünür).
#   - İnternete açmaz: yalnızca aynı ağdaki cihazlar erişebilir.
#
# Öneri: Fabrika ağını "Özel/Private" olarak işaretlemek daha güvenlidir:
#   Set-NetConnectionProfile -InterfaceAlias "<adaptor>" -NetworkCategory Private

param(
    [switch]$Remove
)

$ErrorActionPreference = "Stop"

$ruleName = "LeoControlWeb 8000 (Yerel Ag)"
$port = 8000

$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
    [Security.Principal.WindowsBuiltInRole]::Administrator
)
if (-not $isAdmin) {
    Write-Host "Bu script yonetici olarak calistirilmalidir." -ForegroundColor Red
    Write-Host "PowerShell'i 'Yonetici olarak calistir' ile acip tekrar deneyin." -ForegroundColor Yellow
    exit 1
}

if ($Remove) {
    $existing = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue
    if ($existing) {
        Remove-NetFirewallRule -DisplayName $ruleName
        Write-Host "Kural kaldirildi: $ruleName" -ForegroundColor Green
    } else {
        Write-Host "Kural zaten yok." -ForegroundColor Yellow
    }
    exit 0
}

$existing = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue
if ($existing) {
    Write-Host "Kural zaten var: $ruleName" -ForegroundColor Yellow
    Set-NetFirewallRule -DisplayName $ruleName -Enabled True | Out-Null
    Write-Host "Kural etkinlestirildi." -ForegroundColor Green
} else {
    New-NetFirewallRule `
        -DisplayName $ruleName `
        -Direction Inbound `
        -Protocol TCP `
        -LocalPort $port `
        -Action Allow `
        -Profile Any `
        -RemoteAddress LocalSubnet `
        -Description "LeoControlWeb uretim takip uygulamasi (yalnizca yerel ag)" | Out-Null
    Write-Host "Kural eklendi: $ruleName" -ForegroundColor Green
    Write-Host "  Port    : $port/tcp" -ForegroundColor Gray
    Write-Host "  Kaynak  : yalnizca yerel alt ag (LocalSubnet)" -ForegroundColor Gray
}

Write-Host ""
Write-Host "=== Ag durumu ===" -ForegroundColor Cyan
Get-NetConnectionProfile | Select-Object Name, InterfaceAlias, NetworkCategory | Format-Table -AutoSize | Out-String | Write-Host

$public = Get-NetConnectionProfile | Where-Object { $_.NetworkCategory -eq "Public" }
if ($public) {
    Write-Host "UYARI: Ag profili 'Public'. Kural yine de calisir (LocalSubnet), ancak" -ForegroundColor Yellow
    Write-Host "fabrika agini 'Private' yapmak daha guvenlidir:" -ForegroundColor Yellow
    foreach ($p in $public) {
        Write-Host "  Set-NetConnectionProfile -InterfaceAlias `"$($p.InterfaceAlias)`" -NetworkCategory Private" -ForegroundColor Gray
    }
    Write-Host ""
}

Write-Host "Fabrikadaki bilgisayarlar su adresi kullanacak:" -ForegroundColor Cyan
Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" } |
    ForEach-Object {
        Write-Host ("  http://{0}:{1}   ({2})" -f $_.IPAddress, $port, $_.InterfaceAlias) -ForegroundColor Green
    }

Write-Host ""
Write-Host "Kaldirmak icin: .\scripts\open-firewall.ps1 -Remove" -ForegroundColor Gray
