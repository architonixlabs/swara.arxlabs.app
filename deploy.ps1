#requires -version 5
<#
  Deploy Swara to the remote Ubuntu Docker host (via an SSH Docker context).
  Usage:   .\deploy.ps1 [dev|prod] [up|build|down|restart|logs|ps]   (default: dev up)
  Reads deploy/remote.conf. Auto-creates the SSH docker context on first run.
  prod requires typing 'prod' to confirm.
#>
param(
  [ValidateSet('dev', 'prod')][string]$Env = 'dev',
  [ValidateSet('up', 'build', 'down', 'restart', 'logs', 'ps')][string]$Action = 'up'
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

$confPath = Join-Path $root 'deploy\remote.conf'
if (-not (Test-Path $confPath)) {
  Write-Error 'Missing deploy/remote.conf — copy deploy/remote.conf.example to deploy/remote.conf and edit.'
}
$conf = @{}
Get-Content $confPath | ForEach-Object {
  $line = $_.Trim()
  if ($line -and -not $line.StartsWith('#') -and $line.Contains('=')) {
    $parts = $line -split '=', 2
    $conf[$parts[0].Trim()] = $parts[1].Trim()
  }
}
$ctx = $conf['CONTEXT']; $sshHost = $conf['SSH_HOST']; $slug = $conf['SLUG']
if (-not $ctx -or -not $sshHost -or -not $slug) { Write-Error 'remote.conf needs CONTEXT, SSH_HOST and SLUG.' }

$have = docker context ls --format '{{.Name}}'
if ($have -notcontains $ctx) {
  Write-Host "[deploy] creating docker context '$ctx' -> ssh://$sshHost"
  docker context create $ctx --docker "host=ssh://$sshHost" | Out-Null
}

$project = "$slug-$Env"
$files = @('-f', 'docker-compose.yml')
if ($Env -eq 'prod') { $files += @('-f', 'docker-compose.prod.yml') }

if ($Env -eq 'prod' -and @('up', 'build', 'restart') -contains $Action) {
  $ans = Read-Host "Deploy PROD ($project) to '$ctx'? type 'prod' to confirm"
  if ($ans -ne 'prod') { Write-Host 'aborted.'; exit 1 }
}

$compose = @('--context', $ctx, 'compose', '-p', $project) + $files
Write-Host "[deploy] $Env/$Action -> context '$ctx', project '$project'"
switch ($Action) {
  'up' { docker @compose up -d --build }
  'build' { docker @compose build }
  'down' { docker @compose down }
  'restart' { docker @compose restart }
  'logs' { docker @compose logs -f --tail=100 }
  'ps' { docker @compose ps }
}
