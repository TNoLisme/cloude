#Requires -Version 5.1
[CmdletBinding()]
param([switch] $UseProjectDatabaseConfiguration)

$ErrorActionPreference = 'Stop'
$backendRoot = Split-Path -Parent $PSScriptRoot
$credentialDirectory = Join-Path $backendRoot 'build\advisory-qa'
$credentialPath = Join-Path $credentialDirectory 'credentials.clixml'
if (Test-Path -LiteralPath $credentialPath) {
    throw 'Credential file already exists. Preserve it; do not overwrite credentials for an initialized QA database.'
}

function Read-RequiredSecret([string] $Prompt, [int] $MinimumLength = 1) {
    $value = Read-Host $Prompt -AsSecureString
    if ($value.Length -lt $MinimumLength) {
        $value.Dispose()
        throw "Secret must contain at least $MinimumLength characters. No credential file was saved."
    }
    return $value
}

function New-EncryptedKey {
    $bytes = New-Object byte[] 32
    $random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $random.GetBytes($bytes)
        return ConvertTo-SecureString ([Convert]::ToBase64String($bytes)) -AsPlainText -Force
    } finally {
        [Array]::Clear($bytes, 0, $bytes.Length)
        $random.Dispose()
    }
}

function Get-ConfiguredDatabaseSecret([string] $Name) {
    $value = [Environment]::GetEnvironmentVariable($Name, 'Process')
    if ([string]::IsNullOrEmpty($value)) {
        $envPath = Join-Path $backendRoot '.env'
        if (Test-Path -LiteralPath $envPath) {
            foreach ($line in [IO.File]::ReadLines($envPath)) {
                if ($line -match ('^\s*' + [regex]::Escape($Name) + '\s*=(.*)$')) {
                    $value = $Matches[1].Trim().Trim('"').Trim("'")
                    break
                }
            }
        }
    }
    if ([string]::IsNullOrEmpty($value)) {
        $compose = [IO.File]::ReadAllText((Join-Path $backendRoot 'compose.yaml'))
        if ($compose -match ('\$\{' + [regex]::Escape($Name) + ':-([^}]+)\}')) {
            $value = $Matches[1]
        }
    }
    if ([string]::IsNullOrEmpty($value)) { throw "No project configuration for $Name. Nothing was saved." }
    return ConvertTo-SecureString $value -AsPlainText -Force
}

if ($UseProjectDatabaseConfiguration) {
    Write-Host 'Using the project database configuration; generating independent QA credentials for DPAPI storage.'
} else {
    Write-Host 'Enter existing PostgreSQL role passwords from your authorized configuration.'
    Write-Host 'Choose and retain the new QA login password and a separate SMS mailbox token.'
}
Write-Host 'Do not paste passwords or tokens into chat. Values are not displayed or logged.'
$values = [ordered]@{}
try {
    if ($UseProjectDatabaseConfiguration) {
        $values.PostgresPassword = Get-ConfiguredDatabaseSecret 'POSTGRES_SUPERUSER_PASSWORD'
        $values.AppPassword = Get-ConfiguredDatabaseSecret 'DB_APP_PASSWORD'
        $values.MigrationPassword = Get-ConfiguredDatabaseSecret 'DB_MIGRATION_PASSWORD'
        $values.QaPassword = New-EncryptedKey
        $values.SmsToken = New-EncryptedKey
    } else {
        $values.PostgresPassword = Read-RequiredSecret 'Existing postgres administrator password'
        $values.AppPassword = Read-RequiredSecret 'Existing banking_app password'
        $values.MigrationPassword = Read-RequiredSecret 'Existing banking_migrator password'
        $values.QaPassword = Read-RequiredSecret 'New QA login password (retain this for browser login)' 16
        $values.SmsToken = Read-RequiredSecret 'New independent QA SMS mailbox token' 16
    }
    $values.PiiKey = New-EncryptedKey
    $values.HmacKey = New-EncryptedKey
    New-Item -ItemType Directory -Force -Path $credentialDirectory | Out-Null
    # On Windows, SecureString values are protected by DPAPI for this user and machine.
    [pscustomobject]$values | Export-Clixml -LiteralPath $credentialPath
    Write-Host "Saved encrypted credentials to $credentialPath"
    Write-Host 'The QA database and containers have not been changed.'
} finally {
    foreach ($value in $values.Values) {
        if ($value -is [System.Security.SecureString]) { $value.Dispose() }
    }
}
