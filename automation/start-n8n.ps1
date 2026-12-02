# Runs n8n WITHOUT Docker (same settings as docker-compose.yml).
#
#   cd C:\Users\91989\Desktop\califnco-project\automation
#   .\start-n8n.ps1
#
# Then open http://localhost:5678. Stop with Ctrl+C.
# Any arguments are passed to the n8n CLI instead, e.g.
#   .\start-n8n.ps1 import:workflow --input=workflow.json
#   .\start-n8n.ps1 execute --id=<workflow id>
# n8n supports Node 20-24, so this uses Node 24 from fnm if your default Node is newer.

$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot

# ---- 1. Find a Node version n8n supports (<= 24) ----
function Get-NodeMajor($exe) {
  $v = & $exe -v
  return [int]($v.TrimStart('v').Split('.')[0])
}
$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node -or (Get-NodeMajor $node) -gt 24) {
  $fnmNode = Get-ChildItem "$env:APPDATA\fnm\node-versions" -Directory -Filter 'v24.*' -ErrorAction SilentlyContinue |
    Sort-Object Name -Descending | Select-Object -First 1
  if (-not $fnmNode) {
    Write-Host 'n8n needs Node 24 or older. Install it with:  fnm install 24' -ForegroundColor Red
    exit 1
  }
  $node = Join-Path $fnmNode.FullName 'installation\node.exe'
}
Write-Host "Using Node $(& $node -v) at $node"

# ---- 2. Install n8n once (if missing) ----
$n8nBin = Join-Path $here 'n8n-local\node_modules\n8n\bin\n8n'
if (-not (Test-Path $n8nBin)) {
  Write-Host 'Installing n8n (first run only, takes several minutes)...'
  $npmCli = Join-Path (Split-Path $node) 'node_modules\npm\bin\npm-cli.js'
  Push-Location (Join-Path $here 'n8n-local')
  & $node $npmCli install --no-audit --no-fund --loglevel=error
  Pop-Location
}

# ---- 3. Load automation/.env into this process (like docker compose env_file) ----
Get-Content (Join-Path $here '.env') | ForEach-Object {
  if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') {
    $value = $Matches[2].Trim()
    if ($value.Length -ge 2 -and $value.StartsWith('"') -and $value.EndsWith('"')) { $value = $value.Substring(1, $value.Length - 2) }
    [Environment]::SetEnvironmentVariable($Matches[1], $value, 'Process')
  }
}

# ---- 4. Same settings as docker-compose.yml ----
$env:N8N_USER_FOLDER = Join-Path $here 'n8n_data'      # workflows + history persist here
$env:GENERIC_TIMEZONE = 'Asia/Kolkata'
$env:TZ = 'Asia/Kolkata'
$env:N8N_BLOCK_ENV_ACCESS_IN_NODE = 'false'             # lets nodes read {{ $env.NAME }}
$env:N8N_RUNNERS_ENABLED = 'true'
$env:N8N_DIAGNOSTICS_ENABLED = 'false'
$env:N8N_PERSONALIZATION_ENABLED = 'false'
$env:N8N_SECURE_COOKIE = 'false'

if ($args.Count -gt 0) {
  & $node $n8nBin @args
  exit $LASTEXITCODE
}
Write-Host 'Starting n8n on http://localhost:5678 (Ctrl+C to stop)...' -ForegroundColor Cyan
& $node $n8nBin start
