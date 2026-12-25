<#
  Builds the signed Google Play bundle on Windows: native/capacitor/dist/swara-<version>-<code>.aab
  Needs the SWARA_KEYSTORE_PATH, SWARA_KEYSTORE_PASSWORD, SWARA_KEY_ALIAS and SWARA_KEY_PASSWORD variables.
#>
param([Parameter(Mandatory)][ValidateRange(1, 2100000000)][int]$VersionCode)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true

foreach ($name in 'SWARA_KEYSTORE_PATH', 'SWARA_KEYSTORE_PASSWORD', 'SWARA_KEY_ALIAS', 'SWARA_KEY_PASSWORD') {
  if (-not [Environment]::GetEnvironmentVariable($name)) { throw "Set $name first; see store/README.md." }
}
if (-not (Test-Path $env:SWARA_KEYSTORE_PATH)) { throw "No key file at $env:SWARA_KEYSTORE_PATH." }

$native = Split-Path $PSScriptRoot
$env:SWARA_VERSION = (Get-Content "$native/package.json" -Raw | ConvertFrom-Json).version
$env:SWARA_VERSION_CODE = $VersionCode
$env:ANDROID_HOME ??= "$env:LOCALAPPDATA/Android/Sdk"
$jdk = Get-ChildItem 'C:/Program Files/Android/openjdk' -Directory -Filter 'jdk-21*' | Select-Object -First 1
if ($jdk) { $env:JAVA_HOME = $jdk.FullName }
# Use the Windows certificate store: HTTPS inspection on this network breaks Java's own list.
$trust = '-Djavax.net.ssl.trustStoreType=Windows-ROOT'
$env:JAVA_OPTS = $trust

# npx.ps1 loses arguments passed from a function; npx.cmd keeps them.
function Invoke-Pnpm { npx.cmd -y pnpm@10.20.0 @args }

Push-Location "$native/../.."
try {
  Invoke-Pnpm install --frozen-lockfile
  Invoke-Pnpm build
  Invoke-Pnpm --filter '@swara/capacitor-ringtone' build
  Set-Location $native
  Invoke-Pnpm build:www
  # The Android project is generated; start from a clean one so signing is applied exactly once.
  if (Test-Path android) { Remove-Item android -Recurse -Force }
  Invoke-Pnpm exec cap add android
  Invoke-Pnpm configure:android
  Invoke-Pnpm configure:android-release
  Set-Location android
  (Get-Content gradle/wrapper/gradle-wrapper.properties) -replace 'networkTimeout=\d+', 'networkTimeout=300000' |
    Set-Content gradle/wrapper/gradle-wrapper.properties
  ./gradlew.bat :app:bundleRelease --console=plain "-Dorg.gradle.jvmargs=-Xmx2g $trust"
  New-Item "$native/dist" -ItemType Directory -Force | Out-Null
  $out = "$native/dist/swara-$env:SWARA_VERSION-$VersionCode.aab"
  Copy-Item app/build/outputs/bundle/release/app-release.aab $out -Force
  & "$env:JAVA_HOME/bin/jarsigner.exe" -verify $out | Select-Object -First 3
  Write-Host "Bundle: $out"
} finally {
  Pop-Location
}
