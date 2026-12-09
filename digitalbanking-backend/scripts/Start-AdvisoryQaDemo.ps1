#Requires -Version 5.1
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [ValidatePattern('^advisory_scenarios_qa_[a-z0-9_]{1,32}$')]
    [string] $DatabaseName = ('advisory_scenarios_qa_demo_' + [DateTime]::UtcNow.ToString('yyyyMMdd_HHmmss')),
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^digitalbanking-backend:advisory-scenarios-qa-history-[a-z0-9-]+$')]
    [string] $Image,
    [switch] $EnableSystemOne
)

$ErrorActionPreference = 'Stop'
$backendRoot = Split-Path -Parent $PSScriptRoot
# Reuse official seed/deployment; never delete or rewrite a previous fixture.
if (!$PSCmdlet.ShouldProcess($DatabaseName, 'Create fresh synthetic QA database and switch QA backend/SMS; preserve old databases and PostgreSQL volume')) { return }
$selectedImageId = & docker image inspect $Image --format '{{.Id}}'
if ($LASTEXITCODE -ne 0 -or $selectedImageId -ne 'sha256:c687017f7783df6ed6b4ec2c116dbd85a3e7fc09badcfb446cdc5c8bef4fa4ca') {
    throw 'This demo is pinned to the reviewed V40 image. Verify a new revision before updating the image guards.'
}
& (Join-Path $PSScriptRoot 'Restore-AdvisoryQa.ps1') -DatabaseName $DatabaseName -Image $Image -EnableSystemOne:$EnableSystemOne
if (!$?) { throw 'Demo initialization failed; old and new databases are preserved. Inspect before retrying.' }

# Verify C1/burst/C3/C4 before giving the presenter a ready message. No money transfer.
$probe = & (Join-Path $PSScriptRoot 'Test-AdvisoryQaV4Api.ps1') -RuleOnly -VerifyHistory -ExpectedDatabase $DatabaseName
if (!$?) { throw 'Demo rule fixture verification failed. Do not present this session as ready.' }
$result = $probe | ConvertFrom-Json -ErrorAction Stop
if (!$result.balancesUnchanged -or $result.transferSubmitted -or @($result.results).Count -ne 4) {
    throw 'Unexpected demo verification result.'
}
# Structured application logs omit free-form messages. Read persisted fixture times instead;
# no log scraping and no password on the command line.
$credentials = Import-Clixml -LiteralPath (Join-Path $backendRoot 'build\advisory-qa\credentials.clixml')
$start = New-Object Diagnostics.ProcessStartInfo
$start.FileName = 'docker'
$start.Arguments = "exec -i advisory-shadow-qa-postgres-1 sh -c `"IFS= read -r PGPASSWORD; export PGPASSWORD; export PGCONNECT_TIMEOUT=5; exec psql -h 127.0.0.1 -U banking_app -w -d $DatabaseName -X -q -A -t -v ON_ERROR_STOP=1`""
$start.UseShellExecute = $false
$start.CreateNoWindow = $true
$start.RedirectStandardInput = $true
$start.RedirectStandardOutput = $true
$start.RedirectStandardError = $true
$process = [Diagnostics.Process]::Start($start)
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($credentials.AppPassword)
try {
    $process.StandardInput.WriteLine([Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer))
    $process.StandardInput.WriteLine("BEGIN READ ONLY; SET LOCAL statement_timeout='5s';")
    $process.StandardInput.WriteLine(@'
SELECT json_build_object(
 'c3ValidUntil', (SELECT completed_at + interval '30 minutes' FROM banking.transfer WHERE reference_no='TXN20261207QAHIST0007'),
 'c4ValidUntil', (SELECT completed_at + interval '12 hours' FROM banking.transfer WHERE reference_no='TXN20261207QAHIST0009'),
 'fixtureTransfers', (SELECT count(*) FROM banking.transfer WHERE reference_no LIKE 'TXN20261207QAHIST%'));
ROLLBACK;
'@)
    $process.StandardInput.Close()
    $output = $process.StandardOutput.ReadToEnd()
    $null = $process.StandardError.ReadToEnd()
    $process.WaitForExit()
    if ($process.ExitCode -ne 0) { throw 'Read-only demo fixture inspection failed; credentials and SQL diagnostics not logged.' }
    $deadlines = $output.Trim() | ConvertFrom-Json -ErrorAction Stop
    if ($deadlines.fixtureTransfers -ne 9 -or !$deadlines.c3ValidUntil -or !$deadlines.c4ValidUntil) {
        throw 'Cannot establish persisted fixture deadlines; preserve the database and investigate.'
    }
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    $process.Dispose()
}
$manifest = [pscustomobject]@{
    database=$DatabaseName; image=$Image; imageId=$result.image
    verifiedAtUtc=[DateTime]::UtcNow.ToString('o'); systemOneEnabled=[bool]$EnableSystemOne
    c3ValidUntil=$deadlines.c3ValidUntil; c4ValidUntil=$deadlines.c4ValidUntil
    checks=$result.results; frontendOrigin='http://localhost:5173'
    transferSubmitted=$false; oldDatabasesPreserved=$true
}
$manifestPath = Join-Path $backendRoot 'build\advisory-qa\demo-session.json'
$manifest | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $manifestPath -Encoding UTF8
$manifest | ConvertTo-Json -Depth 6
Write-Host 'Synthetic demo initialized. C3/C4 expire at the recorded deadlines; provider scores remain nondeterministic. No transfers submitted.'
