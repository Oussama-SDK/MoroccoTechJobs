<#
.SYNOPSIS
    Starts MoroccoTechJobs for local development: Laravel API + Angular SPA, then opens the browser.

.DESCRIPTION
    - Performs first-run setup if needed (composer/npm install, .env, SQLite file, migrations).
    - Starts each server in its own window (skipped if its port is already in use).
    - Waits until both servers respond, then opens http://localhost:4200.

.PARAMETER NoBrowser
    Start the servers but do not open the browser.

.PARAMETER Migrate
    Run pending database migrations before starting.

.EXAMPLE
    .\start.ps1
    .\start.ps1 -NoBrowser
#>
param(
    [switch]$NoBrowser,
    [switch]$Migrate
)

$ErrorActionPreference = 'Stop'

$Root        = $PSScriptRoot
$Backend     = Join-Path $Root 'backend'
$Frontend    = Join-Path $Root 'frontend'
$ApiPort     = 8000
$WebPort     = 4200
$ApiUrl      = "http://127.0.0.1:$ApiPort/up"
$WebUrl      = "http://localhost:$WebPort"
$TimeoutSecs = 120

function Write-Step($msg) { Write-Host "==> $msg" -ForegroundColor Cyan }
function Write-Ok($msg)   { Write-Host "    $msg" -ForegroundColor Green }
function Write-Warn2($msg){ Write-Host "    $msg" -ForegroundColor Yellow }

function Test-Port([int]$Port) {
    # Check IPv4 and IPv6 loopback: Laravel binds 127.0.0.1, but the Angular dev server
    # binds "localhost", which on Windows often resolves to ::1 only.
    foreach ($address in @('127.0.0.1', '::1')) {
        $client = $null
        try {
            $family = [System.Net.IPAddress]::Parse($address).AddressFamily
            $client = New-Object System.Net.Sockets.TcpClient($family)
            $client.Connect($address, $Port)
            return $true
        } catch {
            # not listening on this address; try the next one
        } finally {
            if ($client) { $client.Dispose() }
        }
    }
    return $false
}

function Test-Command([string]$Name) {
    return [bool](Get-Command $Name -ErrorAction SilentlyContinue)
}

function Wait-ForUrl([string]$Url, [string]$Label) {
    $deadline = (Get-Date).AddSeconds($TimeoutSecs)
    while ((Get-Date) -lt $deadline) {
        try {
            $resp = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 5
            if ($resp.StatusCode -lt 500) { Write-Ok "$Label is ready ($Url)"; return $true }
        } catch { }
        Start-Sleep -Seconds 2
    }
    Write-Warn2 "$Label did not respond within $TimeoutSecs s - check its window for errors."
    return $false
}

# --- 1. Prerequisites --------------------------------------------------------
Write-Step 'Checking prerequisites'
$missing = @('php', 'composer', 'node', 'npm') | Where-Object { -not (Test-Command $_) }
if ($missing) {
    Write-Host "Missing required tools: $($missing -join ', ')" -ForegroundColor Red
    exit 1
}
Write-Ok 'php, composer, node and npm found'

# --- 2. First-run setup ------------------------------------------------------
Write-Step 'Checking project setup'

if (-not (Test-Path (Join-Path $Backend 'vendor'))) {
    Write-Warn2 'Installing backend dependencies (composer install)...'
    Push-Location $Backend; try { composer install --no-interaction } finally { Pop-Location }
}

$envFile = Join-Path $Backend '.env'
if (-not (Test-Path $envFile)) {
    Write-Warn2 'Creating backend/.env from .env.example...'
    Copy-Item (Join-Path $Backend '.env.example') $envFile
    Push-Location $Backend; try { php artisan key:generate --no-interaction } finally { Pop-Location }
}

$sqliteFile = Join-Path $Backend 'database\database.sqlite'
if (-not (Test-Path $sqliteFile)) {
    Write-Warn2 'Creating SQLite database file...'
    New-Item -ItemType File -Path $sqliteFile | Out-Null
    $Migrate = $true
    $Seed = $true   # brand-new database: load the local user and the demo jobs
}

if ($Migrate) {
    Write-Warn2 'Running database migrations...'
    $migrateArgs = @('artisan', 'migrate', '--force', '--no-interaction')
    if ($Seed) { $migrateArgs += '--seed' }
    Push-Location $Backend; try { php @migrateArgs } finally { Pop-Location }
}

if (-not (Test-Path (Join-Path $Frontend 'node_modules'))) {
    Write-Warn2 'Installing frontend dependencies (npm install)...'
    Push-Location $Frontend; try { npm install --no-audit --no-fund } finally { Pop-Location }
}
Write-Ok 'Project setup OK'

# --- 3. Start servers --------------------------------------------------------
Write-Step 'Starting servers'

if (Test-Port $ApiPort) {
    Write-Ok "Port $ApiPort already in use - assuming the Laravel API is running"
} else {
    Start-Process powershell -WorkingDirectory $Backend -ArgumentList @(
        '-NoExit', '-Command',
        "`$Host.UI.RawUI.WindowTitle = 'MoroccoTechJobs API (Laravel :$ApiPort)'; php artisan serve --host=127.0.0.1 --port=$ApiPort"
    )
    Write-Ok "Laravel API starting in a new window (port $ApiPort)"
}

if (Test-Port $WebPort) {
    Write-Ok "Port $WebPort already in use - assuming the Angular app is running"
} else {
    Start-Process powershell -WorkingDirectory $Frontend -ArgumentList @(
        '-NoExit', '-Command',
        "`$Host.UI.RawUI.WindowTitle = 'MoroccoTechJobs Web (Angular :$WebPort)'; npx ng serve --port $WebPort"
    )
    Write-Ok "Angular app starting in a new window (port $WebPort)"
}

# --- 4. Wait for readiness and open browser ----------------------------------
Write-Step 'Waiting for servers to respond'
$apiReady = Wait-ForUrl $ApiUrl 'Laravel API'
$webReady = Wait-ForUrl $WebUrl 'Angular app'

if ($webReady -and -not $NoBrowser) {
    Write-Step "Opening $WebUrl"
    Start-Process $WebUrl
}

Write-Host ''
if ($apiReady -and $webReady) {
    Write-Host "MoroccoTechJobs is running at $WebUrl" -ForegroundColor Green
    Write-Host 'Stop the servers by pressing Ctrl+C in their windows (or closing them).'
} else {
    Write-Host 'One or more servers failed to start - see the server windows for details.' -ForegroundColor Red
    exit 1
}
