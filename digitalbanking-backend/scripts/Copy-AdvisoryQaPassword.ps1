#Requires -Version 5.1
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$credentialPath = Join-Path (Split-Path -Parent $PSScriptRoot) 'build\advisory-qa\credentials.clixml'
$credentials = Import-Clixml -LiteralPath $credentialPath
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($credentials.QaPassword)
try {
    $copied = $false
    for ($attempt = 0; $attempt -lt 3 -and !$copied; $attempt++) {
        try {
            Set-Clipboard -Value ([Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer))
            $copied = $true
        } catch {
            if ($attempt -eq 2) { throw 'Clipboard unavailable. The encrypted credential remains saved.' }
            Start-Sleep -Milliseconds 100
        }
    }
    Write-Host 'QA password copied. Paste into the local QA login form; do not paste into chat.'
} finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
