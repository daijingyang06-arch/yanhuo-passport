$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$adb = Join-Path $root 'tools\platform-tools\adb.exe'

if (-not (Test-Path -LiteralPath $adb)) {
  Write-Host 'adb.exe was not found at tools\platform-tools\adb.exe.'
  Write-Host 'Download Android SDK Platform-Tools and extract it into the tools folder.'
  exit 1
}

$serverOnline = $false
try {
  $health = Invoke-RestMethod 'http://127.0.0.1:8787/api/health' -TimeoutSec 2
  $serverOnline = [bool]$health.ok
} catch {
  $serverOnline = $false
}

if (-not $serverOnline) {
  Write-Host 'The app server is not running on http://127.0.0.1:8787.'
  Write-Host 'Start it first with: pnpm start'
  exit 1
}

& $adb start-server | Out-Null
$lines = & $adb devices | Select-Object -Skip 1 | Where-Object { $_.Trim() }

$deviceLine = $lines | Where-Object { $_ -match '\sdevice$' } | Select-Object -First 1
$unauthorizedLine = $lines | Where-Object { $_ -match '\sunauthorized$' } | Select-Object -First 1

if ($unauthorizedLine) {
  Write-Host 'An Android device is connected, but it is not authorized yet.'
  Write-Host 'Unlock the phone, tap "Allow" on the USB debugging prompt, then run this script again.'
  exit 2
}

if (-not $deviceLine) {
  Write-Host 'No Android device found.'
  Write-Host 'Connect by USB, enable Developer options and USB debugging, and accept the prompt on the phone.'
  exit 3
}

$serial = ($deviceLine -split '\s+')[0]
& $adb -s $serial reverse tcp:8787 tcp:8787 | Out-Host

if ($LASTEXITCODE -ne 0) {
  Write-Host 'adb reverse failed. Reconnect the USB cable and try again.'
  exit 4
}

Write-Host ''
Write-Host 'Ready. Open this on the Android phone:'
Write-Host '  http://localhost:8787'
Write-Host 'Keep the USB cable connected while testing.'
Write-Host ''

try {
  & $adb -s $serial shell am start -a android.intent.action.VIEW -d 'http://localhost:8787' | Out-Null
  Write-Host 'The page was opened on the phone automatically.'
} catch {
  Write-Host 'Open http://localhost:8787 manually in the phone browser.'
}
