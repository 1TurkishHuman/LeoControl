# LeoControlWeb — günlük otomatik yedek görevini kur
#
# Yönetici PowerShell'de bir kez çalıştırın:
#   powershell -ExecutionPolicy Bypass -File .\scripts\install-backup-task.ps1
#
# Her gün 18:00'de yedek alır. Bilgisayar kapalıysa kaçırılan görev
# sonraki açılışta telafi edilir (StartWhenAvailable).

$ErrorActionPreference = "Stop"

$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
    [Security.Principal.WindowsBuiltInRole]::Administrator
)
if (-not $isAdmin) {
    Write-Host "Bu script yönetici olarak çalıştırılmalıdır." -ForegroundColor Red
    exit 1
}

$taskName = "LeoControlWeb Gunluk Yedek"
$root = Split-Path -Parent $PSScriptRoot
$backupScript = Join-Path $root "scripts\backup.ps1"

if (-not (Test-Path $backupScript)) {
    Write-Host "backup.ps1 bulunamadı: $backupScript" -ForegroundColor Red
    exit 1
}

$action = New-ScheduledTaskAction `
    -Execute "powershell.exe" `
    -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$backupScript`"" `
    -WorkingDirectory $root

$trigger = New-ScheduledTaskTrigger -Daily -At "18:00"

$settings = New-ScheduledTaskSettingsSet `
    -StartWhenAvailable `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit (New-TimeSpan -Minutes 30)

Register-ScheduledTask `
    -TaskName $taskName `
    -Action $action `
    -Trigger $trigger `
    -Settings $settings `
    -Description "LeoControlWeb veritabani yedegi (gunluk 18:00)" `
    -Force | Out-Null

Write-Host "Görev kuruldu: $taskName" -ForegroundColor Green
Write-Host "Her gün 18:00'de calisacak. Test icin:" -ForegroundColor Cyan
Write-Host "  Start-ScheduledTask -TaskName `"$taskName`"" -ForegroundColor Gray
Write-Host "Kaldirmak icin:" -ForegroundColor Cyan
Write-Host "  Unregister-ScheduledTask -TaskName `"$taskName`" -Confirm:`$false" -ForegroundColor Gray
