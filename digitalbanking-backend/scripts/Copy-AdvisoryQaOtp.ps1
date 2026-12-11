#Requires -Version 5.1
[CmdletBinding()]
param([ValidateSet('qa-sender', 'qa-receiver', 'qa-forward', 'qa-history-sender', 'qa-history-receiver', 'qa-admin')] [string] $Username = 'qa-sender')

$ErrorActionPreference = 'Stop'
$phones = @{ 'qa-sender' = '0900000011'; 'qa-receiver' = '0900000012'; 'qa-forward' = '0900000013'; 'qa-history-sender' = '0900000014'; 'qa-history-receiver' = '0900000015'; 'qa-admin' = '0900000022' }
$credentialPath = Join-Path (Split-Path -Parent $PSScriptRoot) 'build\advisory-qa\credentials.clixml'
$credentials = Import-Clixml -LiteralPath $credentialPath
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($credentials.SmsToken)
try {
    $headers = @{ 'X-QA-SMS-Token' = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
    $messages = Invoke-RestMethod ("http://127.0.0.1:18084/messages?destination=" + $phones[$Username]) -Headers $headers -TimeoutSec 5
    $otp = ($messages | Where-Object type -eq 'OTP' | Select-Object -First 1).otp
    if ($otp -notmatch '^[0-9]{6}$') { throw 'No fixture OTP found. Request a new login challenge first.' }
    for ($attempt = 0; $attempt -lt 3; $attempt++) {
        try { Set-Clipboard -Value $otp; break }
        catch {
            if ($attempt -eq 2) { throw 'Clipboard unavailable. No OTP was displayed.' }
            Start-Sleep -Milliseconds 100
        }
    }
    Write-Host "Latest QA OTP for $Username copied. Use it only for the current login challenge."
} finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
