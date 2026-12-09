#Requires -Version 5.1
[CmdletBinding()]
param(
    [ValidatePattern('^digitalbanking-backend:advisory-scenarios-qa-history-[a-z0-9-]+$')]
    [string] $Image = 'digitalbanking-backend:advisory-scenarios-qa-history-6b1ada9c',
    [switch] $EnableSystemOne
)

$ErrorActionPreference = 'Stop'
$backendRoot = Split-Path -Parent $PSScriptRoot
$credentials = Import-Clixml -LiteralPath (Join-Path $backendRoot 'build\advisory-qa\credentials.clixml')
function Unprotect([Security.SecureString] $Value) {
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Value)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
}
$database = (& docker exec advisory-shadow-qa-backend-1 printenv DB_NAME).Trim()
if ($LASTEXITCODE -ne 0 -or $database -ne 'advisory_scenarios_qa_20261207') { throw 'Unexpected QA database; nothing changed.' }
$projectOutput = & docker inspect advisory-shadow-qa-postgres-1 --format '{{index .Config.Labels \"com.docker.compose.project\"}}'
if ($LASTEXITCODE -ne 0 -or !$projectOutput) { throw 'Cannot inspect QA PostgreSQL project; nothing changed.' }
$project = $projectOutput.Trim()
$volumeOutput = & docker inspect advisory-shadow-qa-postgres-1 --format '{{range .Mounts}}{{if eq .Destination \"/var/lib/postgresql/data\"}}{{.Name}}{{end}}{{end}}'
if ($LASTEXITCODE -ne 0 -or !$volumeOutput) { throw 'Cannot inspect QA PostgreSQL volume; nothing changed.' }
$volume = $volumeOutput.Trim()
$pgStarted = (& docker inspect advisory-shadow-qa-postgres-1 --format '{{.State.StartedAt}}').Trim()
if ($project -ne 'advisory-shadow-qa' -or $volume -ne 'advisory-shadow-qa_postgres-data') { throw 'Unexpected PostgreSQL ownership.' }
$imageId = (& docker image inspect $Image --format '{{.Id}}').Trim()
if ($LASTEXITCODE -ne 0 -or $imageId -notmatch '^sha256:[a-f0-9]{64}$') { throw 'Build the reviewed image first.' }
$origins = (& docker exec advisory-shadow-qa-backend-1 printenv APP_CORS_ALLOWED_ORIGINS).Trim()
if ($LASTEXITCODE -ne 0 -or $origins -ne 'http://localhost:5173,https://localhost:8443') { throw 'CORS differs from the approved QA configuration.' }

# Use only the existing protected file, never container secrets or generated replacements.
$settings = @{
    DB_NAME = $database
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
}
$previous = @{}
if ($EnableSystemOne) {
    $provider = @{}
    foreach ($line in (Get-Content -LiteralPath (Join-Path $backendRoot '.env'))) {
        if ($line -match '^\s*(APP_TRANSFER_ADVISORY_SYSTEM_ONE_(BASE_URL|API_KEY|MODEL|FALLBACK_MODELS))\s*=(.*)$') {
            $provider[$Matches[1]] = $Matches[3].Trim().Trim('"').Trim("'")
        }
    }
    $endpoint = [Uri]$provider.APP_TRANSFER_ADVISORY_SYSTEM_ONE_BASE_URL
    if ($endpoint.Scheme -ne 'https' -or $endpoint.Host -ne 'sys1-proxy.uaiymygf.workers.dev' -or
        $endpoint.UserInfo -or $endpoint.Query -or $endpoint.Fragment -or
        !$provider.APP_TRANSFER_ADVISORY_SYSTEM_ONE_API_KEY -or !$provider.APP_TRANSFER_ADVISORY_SYSTEM_ONE_MODEL) {
        throw 'SystemOne configuration must use the approved synthetic-QA proxy and nonempty local credentials.'
    }
    foreach ($name in $provider.Keys) { $settings[$name] = $provider[$name] }
    $provider.Clear()
}
$settings.APP_TRANSFER_ADVISORY_SYSTEM_ONE_ENABLED = if ($EnableSystemOne) { 'true' } else { 'false' }
Push-Location $backendRoot
try {
    foreach ($name in $settings.Keys) {
        $previous[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
        [Environment]::SetEnvironmentVariable($name, $settings[$name], 'Process')
    }
    & docker compose -p advisory-shadow-qa --env-file docker/qa/no-default-env.env -f compose.yaml -f compose.qa.yaml -f compose.advisory-scenarios.qa.yaml up -d --no-deps --no-build --force-recreate --wait backend sms
    if ($LASTEXITCODE -ne 0) { throw 'QA deployment failed; preserve the database and inspect safe diagnostics before retrying.' }
    $actualImage = (& docker inspect advisory-shadow-qa-backend-1 --format '{{.Image}}').Trim()
    $after = (& docker inspect advisory-shadow-qa-postgres-1 --format '{{.State.StartedAt}}').Trim()
    if ($actualImage -ne $imageId -or $after -ne $pgStarted) { throw 'Deployment identity or PostgreSQL preservation check failed.' }
    Write-Host "Deployed $imageId to $database; PostgreSQL start time and volume preserved."
} finally {
    foreach ($name in $previous.Keys) { [Environment]::SetEnvironmentVariable($name, $previous[$name], 'Process') }
    $settings.Clear()
    Pop-Location
}
