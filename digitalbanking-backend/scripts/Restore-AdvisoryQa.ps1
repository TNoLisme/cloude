#Requires -Version 5.1
[CmdletBinding()]
param([string] $DatabaseName = 'advisory_scenarios_qa_20261207')

$ErrorActionPreference = 'Stop'
if ($DatabaseName -notmatch '^advisory_scenarios_qa_[a-z0-9_]{1,32}$') { throw 'Unexpected QA database name.' }
$backendRoot = Split-Path -Parent $PSScriptRoot
$credentialPath = Join-Path $backendRoot 'build\advisory-qa\credentials.clixml'
if (!(Test-Path -LiteralPath $credentialPath)) { throw 'Create the protected QA credential file first.' }
$credentials = Import-Clixml -LiteralPath $credentialPath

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
$project = (& docker inspect advisory-shadow-qa-postgres-1 --format '{{index .Config.Labels "com.docker.compose.project"}}').Trim()
if ($LASTEXITCODE -ne 0 -or $project -ne 'advisory-shadow-qa') { throw 'Unexpected PostgreSQL project.' }
$volume = (& docker inspect advisory-shadow-qa-postgres-1 --format '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql/data"}}{{.Name}}{{end}}{{end}}').Trim()
if ($volume -ne 'advisory-shadow-qa_postgres-data') { throw 'Unexpected PostgreSQL volume.' }
$image = & docker image inspect digitalbanking-backend:advisory-scenarios-qa-third-6b1ada9c --format '{{.Id}}'
if ($LASTEXITCODE -ne 0) { throw 'The tested QA image is not available.' }
$origins = (& docker exec advisory-shadow-qa-backend-1 printenv APP_CORS_ALLOWED_ORIGINS).Trim()
if ($LASTEXITCODE -ne 0 -or !$origins) { throw 'Cannot preserve the existing public CORS configuration.' }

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
}
$previous = @{}
Push-Location $backendRoot
try {
    foreach ($name in $settings.Keys) {
        $previous[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
        [Environment]::SetEnvironmentVariable($name, $settings[$name], 'Process')
    }
    & docker compose -p advisory-shadow-qa --env-file docker/qa/no-default-env.env -f compose.yaml -f compose.qa.yaml -f compose.advisory-scenarios.qa.yaml up -d --no-deps --no-build --wait backend sms
    if ($LASTEXITCODE -ne 0) { throw 'Deployment failed. The old and new databases remain; do not delete them or rerun this script blindly.' }
    Write-Host 'QA backend/SMS switched; PostgreSQL was not recreated. Browser login still requires verification.'
} finally {
    foreach ($name in $settings.Keys) { [Environment]::SetEnvironmentVariable($name, $previous[$name], 'Process') }
    $settings.Clear()
    Pop-Location
}
