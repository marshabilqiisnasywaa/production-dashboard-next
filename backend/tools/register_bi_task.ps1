param(
    [string]$TaskName = "BI Fault Sync",
    [int]$EveryMinutes = 15,
    [string]$UserId = "$env:USERDOMAIN\$env:USERNAME",
    [switch]$Remove
)

$ErrorActionPreference = "Stop"

if ($Remove) {
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
    Write-Host "Task '$TaskName' dihapus."
    return
}

$backend = Split-Path -Parent $PSScriptRoot
$python = Join-Path $backend ".venv\Scripts\pythonw.exe"
$script = Join-Path $backend "tools\bi_collect.py"

if (-not (Test-Path $python)) { throw "pythonw.exe tidak ketemu: $python (buat .venv dan pip install -r requirements.txt dulu)" }
if (-not (Test-Path $script)) { throw "bi_collect.py tidak ketemu: $script" }

$sessionFile = Join-Path $backend ".local\bigdata\session.json"
if (-not (Test-Path $sessionFile)) {
    Write-Warning "Sesi BI belum ada. Jalankan dulu: .\.venv\Scripts\python.exe tools\bi_collect.py --login"
}

$action = New-ScheduledTaskAction -Execute $python -Argument "tools\bi_collect.py" -WorkingDirectory $backend
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Minutes $EveryMinutes)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 10)
$principal = New-ScheduledTaskPrincipal -UserId $UserId -LogonType Interactive

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null

$info = Get-ScheduledTask -TaskName $TaskName
Write-Host "Task '$TaskName' terdaftar untuk $UserId, tiap $EveryMinutes menit."
Write-Host "Perintah : $python tools\bi_collect.py"
Write-Host "Folder   : $backend"
Write-Host "Status   : $($info.State)"
