param([ValidateSet('debug','apk','aab')]$Kind='debug')
$ErrorActionPreference='Stop'
Push-Location "$PSScriptRoot/../.."
try {
  if (!$env:VITE_API_URL) { $env:VITE_API_URL='https://charigaru-zjr8.onrender.com' }
  if ($Kind -ne 'debug' -and !(Test-Path -LiteralPath "$env:STORE_FILE" -PathType Leaf)) { throw 'Set STORE_FILE and signing credentials first' }
  npm run mobile
  if ($LASTEXITCODE) { throw 'Sync failed' }
  Set-Location apps/mobile/android
  $task=@{debug='assembleDebug';apk='assembleRelease';aab='bundleRelease'}[$Kind]
  ./gradlew.bat $task
  if ($LASTEXITCODE) { throw 'Gradle failed' }
} finally { Pop-Location }
