# Run the SonarQube scan against the self-hosted server (LAN). Generates fresh unit-test coverage,
# then runs the official scanner via Docker (no Java needed). Run from any machine that can reach
# the SonarQube instance.
#
# Usage:  $env:SONAR_TOKEN="<token>"; ./deploy/sonar-scan.ps1
#   SONAR_TOKEN     required — a SonarQube "Analyze" token (My Account -> Security -> Generate Token)
#   SONAR_HOST_URL  optional — defaults to http://192.168.1.8:7001
$ErrorActionPreference = 'Stop'
$hostUrl = if ($env:SONAR_HOST_URL) { $env:SONAR_HOST_URL } else { 'http://192.168.1.8:7001' }
if (-not $env:SONAR_TOKEN) { throw "Set SONAR_TOKEN (a SonarQube Analyze token from $hostUrl)" }

Write-Host "[sonar] generating coverage..."
pnpm -w test:coverage

Write-Host "[sonar] scanning -> $hostUrl"
docker run --rm `
  -e SONAR_HOST_URL=$hostUrl `
  -e SONAR_TOKEN=$env:SONAR_TOKEN `
  -v "${PWD}:/usr/src" `
  sonarsource/sonar-scanner-cli
Write-Host "[sonar] done -> $hostUrl/dashboard?id=swara"
