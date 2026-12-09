#Requires -Version 5.1
[CmdletBinding()]
param(
    [ValidatePattern('^[1-9][0-9]*$')] [string] $ExistingAssessmentId,
    [ValidatePattern('^advisory_scenarios_qa_[a-z0-9_]{1,32}$')]
    [string] $ExpectedDatabase = 'advisory_scenarios_qa_20261209'
)
$ErrorActionPreference = 'Stop'
$backendRoot = Split-Path -Parent $PSScriptRoot
$frontendRoot = Join-Path (Split-Path -Parent $backendRoot) 'digitalbanking-frontend'
$database = & docker exec advisory-shadow-qa-backend-1 printenv DB_NAME
if ($LASTEXITCODE -ne 0 -or $database -ne $ExpectedDatabase) { throw 'Expected the selected V40 synthetic QA database; no live tests started.' }
$image = & docker inspect advisory-shadow-qa-backend-1 --format '{{.Image}}'
if ($LASTEXITCODE -ne 0 -or $image -ne 'sha256:c687017f7783df6ed6b4ec2c116dbd85a3e7fc09badcfb446cdc5c8bef4fa4ca') { throw 'Expected the reviewed V40 QA image; no live tests started.' }
$credentials = Import-Clixml -LiteralPath (Join-Path $backendRoot 'build\advisory-qa\credentials.clixml')
function Reveal([Security.SecureString] $Value) {
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Value)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
}
$settings = @{
    APP_QA_PASSWORD = (Reveal $credentials.QaPassword)
    QA_SMS_TOKEN = (Reveal $credentials.SmsToken)
    RUN_INTEGRATED_ADVISORY_QA = '1'
    QA_EXISTING_ADVISORY_ID = $ExistingAssessmentId
    Path = (Join-Path $backendRoot 'build\advisory-node-22.14.0\node-v22.14.0-win-x64') + ';' + $env:Path
}
$previous = @{}
Push-Location $frontendRoot
try {
    foreach ($name in $settings.Keys) {
        $previous[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
        [Environment]::SetEnvironmentVariable($name, $settings[$name], 'Process')
    }
    & pnpm exec vitest run src/features/transfers/v1/PreTransferAdvisoryPanel.live.test.tsx --maxWorkers=1
    if ($LASTEXITCODE -ne 0) { throw 'Live FE test failed. Inspect sanitized test output; do not retry hosted calls blindly.' }
} finally {
    foreach ($name in $previous.Keys) { [Environment]::SetEnvironmentVariable($name, $previous[$name], 'Process') }
    $settings.Clear()
    Pop-Location
}
