# Keeps the SheepIt website login alive (Galleton). Starts it now and whenever you sign in.
$ErrorActionPreference = 'Stop'
$folder = "$HOME\.sheepit"
$user = [Security.Principal.WindowsIdentity]::GetCurrent().Name

$task = @{
  TaskName = 'SheepIt Galleton'
  # Without conhost --headless, a console window would stay open.
  Action = New-ScheduledTaskAction -Execute conhost.exe -Argument "--headless `"$folder\bin\galleton.exe`" serve --dir `"$folder\galleton`" --config `"$folder\galleton.json`" --listen 127.0.0.1:8771"
  Trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
  Principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
  # The defaults would end it after three days, or as soon as a laptop is unplugged.
  Settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
}
Register-ScheduledTask @task -Force | Out-Null
Start-ScheduledTask -TaskName $task.TaskName
