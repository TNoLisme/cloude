#Requires -Version 5.1
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^advisory_scenarios_qa_[a-z0-9_]{1,32}$')]
    [string] $DatabaseName,
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^digitalbanking-backend:advisory-scenarios-qa-history-[a-z0-9-]+$')]
    [string] $Image,
    [switch] $EnableSystemOne
)

$ErrorActionPreference = 'Stop'
if ($DatabaseName -notmatch '^advisory_scenarios_qa_[a-z0-9_]{1,32}$') { throw 'Unexpected QA database name.' }
$backendRoot = Split-Path -Parent $PSScriptRoot
$credentialPath = Join-Path $backendRoot 'build\advisory-qa\credentials.clixml'
if (!(Test-Path -LiteralPath $credentialPath)) { throw 'Create the protected QA credential file first.' }
$credentials = Import-Clixml -LiteralPath $credentialPath

function Get-QaPostgresDataVolumeName([string] $MountsJson) {
    # Windows PowerShell 5.1 emits the JSON array as one pipeline object. Assign first,
    # then enumerate mounts so Where-Object tests each destination individually.
    $mounts = ConvertFrom-Json -InputObject $MountsJson -ErrorAction Stop
    $dataMounts = @($mounts | Where-Object { $_.Destination -eq '/var/lib/postgresql/data' })
    if ($dataMounts.Count -ne 1) { throw 'Expected exactly one PostgreSQL data mount.' }
    $dataMount = $dataMounts[0]
    if ($dataMount.Type -ne 'volume' -or $dataMount.Name -isnot [string] -or
        [string]::IsNullOrWhiteSpace($dataMount.Name)) {
        throw 'PostgreSQL data mount must be a named volume.'
    }
    return $dataMount.Name
}

function Unprotect([Security.SecureString] $Value) {
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Value)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
}

function Invoke-QaSql([string] $Role, [string] $Database, [string] $Sql, [Security.SecureString] $Password) {
    if ($Role -notin @('postgres', 'banking_app', 'banking_migrator') -or $Database -notmatch '^[a-z][a-z0-9_]{0,62}$') {
        throw 'Unexpected PostgreSQL connection scope.'
    }
    $start = New-Object Diagnostics.ProcessStartInfo
    $start.FileName = 'docker'
    # The password travels on stdin, never as an argument, SQL literal or diagnostic output.
    $start.Arguments = "exec -i advisory-shadow-qa-postgres-1 sh -c `"IFS= read -r PGPASSWORD; export PGPASSWORD; export PGCONNECT_TIMEOUT=5; exec psql -h 127.0.0.1 -U $Role -w -d $Database -X -q -A -t -v ON_ERROR_STOP=1`""
    $start.UseShellExecute = $false
    $start.CreateNoWindow = $true
    $start.RedirectStandardInput = $true
    $start.RedirectStandardOutput = $true
    $start.RedirectStandardError = $true
    $process = [Diagnostics.Process]::Start($start)
    try {
        $process.StandardInput.WriteLine((Unprotect $Password))
        $process.StandardInput.WriteLine("SET statement_timeout='10s'; SET lock_timeout='5s';")
        $process.StandardInput.WriteLine($Sql)
        $process.StandardInput.Close()
        $output = $process.StandardOutput.ReadToEnd()
        $diagnostic = $process.StandardError.ReadToEnd()
        $process.WaitForExit()
        if ($process.ExitCode -ne 0) {
            throw "PostgreSQL operation failed for role $Role on database $Database. Stopped; no alternate password will be attempted."
        }
        return $output.Trim()
    } finally { $process.Dispose() }
}

$oldDatabase = (& docker exec advisory-shadow-qa-backend-1 printenv DB_NAME).Trim()
if ($LASTEXITCODE -ne 0 -or $oldDatabase -notmatch '^[a-z][a-z0-9_]{0,62}$' -or $oldDatabase -eq $DatabaseName) {
    throw 'Cannot establish a distinct old QA database; nothing was changed.'
}
$labelsJson = & docker inspect advisory-shadow-qa-postgres-1 --format '{{json .Config.Labels}}'
if ($LASTEXITCODE -ne 0 -or !$labelsJson) { throw 'Cannot inspect PostgreSQL project; nothing changed.' }
$project = ($labelsJson | ConvertFrom-Json).'com.docker.compose.project'
if ($project -ne 'advisory-shadow-qa') { throw 'Unexpected PostgreSQL project.' }
$mountsJson = & docker inspect advisory-shadow-qa-postgres-1 --format '{{json .Mounts}}'
if ($LASTEXITCODE -ne 0 -or !$mountsJson) { throw 'Cannot inspect PostgreSQL volume; nothing changed.' }
$volume = Get-QaPostgresDataVolumeName $mountsJson
if ($volume -ne 'advisory-shadow-qa_postgres-data') { throw 'Unexpected PostgreSQL volume.' }
$pgBefore = & docker inspect advisory-shadow-qa-postgres-1 --format '{{.Id}}|{{.State.StartedAt}}'
if ($LASTEXITCODE -ne 0 -or !$pgBefore) { throw 'Cannot capture PostgreSQL identity; nothing changed.' }
$imageId = & docker image inspect $Image --format '{{.Id}}'
if ($LASTEXITCODE -ne 0 -or !$imageId -or $imageId -notmatch '^sha256:[a-f0-9]{64}$') {
    throw 'The explicitly selected QA image is not available; nothing changed.'
}
$origins = (& docker exec advisory-shadow-qa-backend-1 printenv APP_CORS_ALLOWED_ORIGINS).Trim()
if ($LASTEXITCODE -ne 0 -or !$origins) { throw 'Cannot preserve the existing public CORS configuration.' }

# Validate provider settings before creating a database or stopping a service.
$provider = @{}
if ($EnableSystemOne) {
    foreach ($line in (Get-Content -LiteralPath (Join-Path $backendRoot '.env'))) {
        if ($line -match '^\s*(APP_TRANSFER_ADVISORY_SYSTEM_ONE_(BASE_URL|API_KEY|MODEL|FALLBACK_MODELS))\s*=(.*)$') {
            $provider[$Matches[1]] = $Matches[3].Trim().Trim('"').Trim("'")
        }
    }
    $endpoint = [Uri]$provider.APP_TRANSFER_ADVISORY_SYSTEM_ONE_BASE_URL
    if (!$endpoint.IsAbsoluteUri -or $endpoint.Scheme -ne 'https' -or
        $endpoint.Host -ne 'sys1-proxy.uaiymygf.workers.dev' -or
        $endpoint.UserInfo -or $endpoint.Query -or $endpoint.Fragment -or
        !$provider.APP_TRANSFER_ADVISORY_SYSTEM_ONE_API_KEY -or !$provider.APP_TRANSFER_ADVISORY_SYSTEM_ONE_MODEL) {
        throw 'SystemOne requires the approved synthetic-QA proxy and nonempty local credentials; nothing changed.'
    }
}

# Validate all three configured credentials before creating a database or stopping a service.
if ((Invoke-QaSql 'postgres' 'postgres' 'SELECT current_user;' $credentials.PostgresPassword) -ne 'postgres') { throw 'Admin identity mismatch.' }
if ((Invoke-QaSql 'banking_app' $oldDatabase 'SELECT current_user;' $credentials.AppPassword) -ne 'banking_app') { throw 'App identity mismatch.' }
if ((Invoke-QaSql 'banking_migrator' $oldDatabase 'SELECT current_user;' $credentials.MigrationPassword) -ne 'banking_migrator') { throw 'Migration identity mismatch.' }
$exists = Invoke-QaSql 'postgres' 'postgres' "SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname='$DatabaseName');" $credentials.PostgresPassword
if ($exists -ne 'f') { throw 'Target database already exists. It will not be overwritten or reseeded.' }

$null = Invoke-QaSql 'postgres' 'postgres' "CREATE DATABASE $DatabaseName OWNER banking_migrator; GRANT CONNECT ON DATABASE $DatabaseName TO banking_app, banking_migrator;" $credentials.PostgresPassword
$null = Invoke-QaSql 'banking_migrator' $DatabaseName @'
CREATE SCHEMA banking AUTHORIZATION banking_migrator;
GRANT USAGE ON SCHEMA banking TO banking_app;
ALTER DEFAULT PRIVILEGES FOR ROLE banking_migrator IN SCHEMA banking GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO banking_app;
ALTER DEFAULT PRIVILEGES FOR ROLE banking_migrator IN SCHEMA banking GRANT USAGE, SELECT ON SEQUENCES TO banking_app;
'@ $credentials.MigrationPassword
Write-Host "Created database $DatabaseName; preserved $oldDatabase and volume $volume."

$settings = @{
    DB_NAME = $DatabaseName
    DB_APP_PASSWORD = (Unprotect $credentials.AppPassword)
    DB_MIGRATION_PASSWORD = (Unprotect $credentials.MigrationPassword)
    APP_QA_PASSWORD = (Unprotect $credentials.QaPassword)
    QA_SMS_TOKEN = (Unprotect $credentials.SmsToken)
    APP_PII_AES_KEY_BASE64 = (Unprotect $credentials.PiiKey)
    APP_HMAC_KEY_BASE64 = (Unprotect $credentials.HmacKey)
    APP_CORS_ALLOWED_ORIGINS = $origins
    BACKEND_PORT = '18083'
    POSTGRES_PORT = '15434'
    QA_SMS_PORT = '18084'
    ADVISORY_QA_IMAGE = $Image
    APP_TRANSFER_ADVISORY_SYSTEM_ONE_ENABLED = $(if ($EnableSystemOne) { 'true' } else { 'false' })
}
foreach ($name in $provider.Keys) { $settings[$name] = $provider[$name] }
$provider.Clear()
$previous = @{}
Push-Location $backendRoot
try {
    foreach ($name in $settings.Keys) {
        $previous[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
        [Environment]::SetEnvironmentVariable($name, $settings[$name], 'Process')
    }
    & docker compose -p advisory-shadow-qa --env-file docker/qa/no-default-env.env -f compose.yaml -f compose.qa.yaml -f compose.advisory-scenarios.qa.yaml up -d --no-deps --no-build --pull never --force-recreate --wait backend sms
    if ($LASTEXITCODE -ne 0) { throw 'Deployment failed. The old and new databases remain; do not delete them or rerun this script blindly.' }
    $actualImage = & docker inspect advisory-shadow-qa-backend-1 --format '{{.Image}}'
    if ($LASTEXITCODE -ne 0 -or $actualImage -ne $imageId) { throw 'QA backend image verification failed.' }
    $actualDatabase = & docker exec advisory-shadow-qa-backend-1 printenv DB_NAME
    if ($LASTEXITCODE -ne 0 -or $actualDatabase -ne $DatabaseName) { throw 'QA backend database verification failed.' }
    $budget = & docker exec advisory-shadow-qa-backend-1 printenv APP_TRANSFER_ADVISORY_BUDGET_MILLIS
    if ($LASTEXITCODE -ne 0 -or $budget -ne '4500') { throw 'QA assessment budget verification failed.' }
    $timeout = & docker exec advisory-shadow-qa-backend-1 printenv APP_TRANSFER_ADVISORY_SYSTEM_ONE_TIMEOUT_SECONDS
    if ($LASTEXITCODE -ne 0 -or $timeout -ne '4') { throw 'QA provider timeout verification failed.' }
    $pgAfter = & docker inspect advisory-shadow-qa-postgres-1 --format '{{.Id}}|{{.State.StartedAt}}'
    if ($LASTEXITCODE -ne 0 -or $pgAfter -ne $pgBefore) { throw 'PostgreSQL preservation check failed.' }
    $mountsAfterJson = & docker inspect advisory-shadow-qa-postgres-1 --format '{{json .Mounts}}'
    if ($LASTEXITCODE -ne 0 -or !$mountsAfterJson) { throw 'Cannot verify PostgreSQL volume after deployment.' }
    $volumeAfter = Get-QaPostgresDataVolumeName $mountsAfterJson
    if ($volumeAfter -ne $volume) { throw 'PostgreSQL volume preservation check failed.' }
    Write-Host "QA switched to $Image on new database $DatabaseName; old database $oldDatabase and PostgreSQL volume preserved. API/browser verification is still required."
} finally {
    foreach ($name in $previous.Keys) { [Environment]::SetEnvironmentVariable($name, $previous[$name], 'Process') }
    $settings.Clear()
    Pop-Location
}
