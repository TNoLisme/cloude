#Requires -Version 5.1
[CmdletBinding()]
param(
    [switch] $RuleOnly,
    [switch] $VerifyHistory,
    [ValidatePattern('^advisory_scenarios_qa_[a-z0-9_]{1,32}$')]
    [string] $ExpectedDatabase = 'advisory_scenarios_qa_20261209'
)
$ErrorActionPreference = 'Stop'
if ($VerifyHistory -and !$RuleOnly) { throw 'History fixture checks are deterministic rule-only checks.' }
$backendRoot = Split-Path -Parent $PSScriptRoot
$database = & docker exec advisory-shadow-qa-backend-1 printenv DB_NAME
if ($LASTEXITCODE -ne 0 -or $database -ne $ExpectedDatabase) { throw 'Unexpected V40 QA database.' }
$image = & docker inspect advisory-shadow-qa-backend-1 --format '{{.Image}}'
if ($LASTEXITCODE -ne 0 -or $image -ne 'sha256:c687017f7783df6ed6b4ec2c116dbd85a3e7fc09badcfb446cdc5c8bef4fa4ca') { throw 'Unexpected reviewed QA image.' }
$credentials = Import-Clixml -LiteralPath (Join-Path $backendRoot 'build\advisory-qa\credentials.clixml')
$base = 'http://127.0.0.1:18083/api/v1'
$origin = 'http://localhost:5173'
function Reveal([Security.SecureString] $Value) {
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Value)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
}
function Request($Actor, [string] $Path, $Body = $null, [hashtable] $Extra = @{}, [int] $ExpectedStatus = 200) {
    if (!$Path.StartsWith('/') -or $Path.StartsWith('//')) { throw 'Invalid QA API path.' }
    if ($null -ne $Body -and $Path -notin @('/auth/login','/auth/otp/verify','/auth/logout','/transfer-risk-assessment')) {
        throw 'Probe cannot transfer money or mutate business configuration.'
    }
    $null = $Actor.Web.Headers.Remove('X-Advisory-Capability')
    $headers = @{ Origin = $origin }
    if ($Actor.Csrf) { $headers['X-CSRF-Token'] = $Actor.Csrf }
    foreach ($name in $Extra.Keys) { $headers[$name] = $Extra[$name] }
    $arguments = @{ Uri = "$base$Path"; WebSession = $Actor.Web; Headers = $headers; TimeoutSec = 15; MaximumRedirection = 0 }
    if ($null -ne $Body) {
        $arguments.Method = 'Post'; $arguments.ContentType = 'application/json'
        $arguments.Body = $Body | ConvertTo-Json -Depth 8 -Compress
    }
    try { $result = Invoke-RestMethod @arguments }
    catch {
        $status = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { 0 }
        if ($ExpectedStatus -ne 200 -and $status -eq $ExpectedStatus) { return $true }
        throw "QA API failed: $Path HTTP $status. No retry or response body logged."
    }
    if ($ExpectedStatus -ne 200) { throw "Expected HTTP $ExpectedStatus from $Path but request succeeded." }
    return $result
}
$actors = [Collections.Generic.List[object]]::new()
function Login([string] $Username, [string] $Phone, [string] $ExpectedId) {
    $actor = @{ Web = New-Object Microsoft.PowerShell.Commands.WebRequestSession; Csrf = $null }
    $actors.Add($actor)
    $challenge = Request $actor '/auth/login' @{ username = $Username; password = (Reveal $credentials.QaPassword) }
    if (!$challenge.challenge.challengeId) { throw 'Expected a normal OTP challenge.' }
    $otp = $null
    for ($attempt = 0; $attempt -lt 16 -and !$otp; $attempt++) {
        try { $messages = Invoke-RestMethod "http://127.0.0.1:18084/messages?destination=$Phone" -Headers @{ 'X-QA-SMS-Token' = (Reveal $credentials.SmsToken) } -TimeoutSec 5 -MaximumRedirection 0 }
        catch { throw 'QA SMS mailbox unavailable; no credentials logged.' }
        $otp = @($messages | Where-Object { $_.type -eq 'OTP' -and [DateTimeOffset]$_.expiresAt -eq [DateTimeOffset]$challenge.challenge.expiresAt } | Select-Object -First 1)[0].otp
        if (!$otp) { Start-Sleep -Milliseconds 250 }
    }
    if (!$otp) { throw "No matching OTP for $Username" }
    $null = Request $actor '/auth/otp/verify' @{ challengeId = $challenge.challenge.challengeId; otp = $otp }
    $session = Request $actor '/auth/session'
    if ($session.user.userId -ne $ExpectedId -or !$session.session.csrfToken) { throw 'QA identity mismatch.' }
    $actor.Csrf = $session.session.csrfToken
    return $actor
}
try {
    $customer = Login 'qa-history-sender' '0900000014' '9000000000000014'
    $staff = Login 'qa-admin' '0900000022' '9000000000000022'
    $source = @((Request $customer '/accounts').items | Where-Object accountNumberLast4 -eq '0016')
    if ($source.Count -ne 1) { throw 'Expected one synthetic source account.' }
    $source = $source[0]
    $cases = if ($RuleOnly) { @(
        @{ Name='rule-positive-C1'; Amount='8000000.00'; Destination='000000000015'; Expected='WARNING'; Case='C1' },
        @{ Name='rule-negative'; Amount='999999.00'; Destination='000000000018'; Expected='NO_WARNING'; Case=$null }
    ) } else { @(@{ Name='combined'; Amount='1000000.00'; Destination='000000000018' }) }
    if ($VerifyHistory) {
        # Fresh seed contains a recent customer-wide burst: being below the C1-C5 floor is
        # not an all-clear. The same amount becomes a NO_WARNING control after that window expires.
        $cases[1] = @{ Name='rule-positive-burst'; Amount='999999.00'; Destination='000000000018'; Expected='WARNING'; Case=$null; Reason='UNUSUAL_TRANSFER_BURST' }
        $cases += @(
            @{ Name='rule-positive-C3'; Amount='1000000.00'; Destination='000000000017'; Expected='WARNING'; Case='C3' },
            @{ Name='rule-positive-C4'; Amount='1000000.00'; Destination='000000000018'; Expected='WARNING'; Case='C4' }
        )
    }
    $results = @()
    foreach ($case in $cases) {
        $draftId = 'qa-v4-api-' + [guid]::NewGuid().ToString('N')
        $draft = @{ sourceAccountId=$source.accountId; destination=@{accountNumber=$case.Destination}; amount=$case.Amount; currency='VND'; purposeCategory='UNKNOWN'; includeClassifier=(!$RuleOnly); draftId=$draftId }
        $clock = [Diagnostics.Stopwatch]::StartNew()
        $response = Request $customer '/transfer-risk-assessment' $draft @{ 'X-Advisory-Capability'='scenarios-v4' }
        $clock.Stop()
        $fields = @('status','warningLevel','reasons','correlationId','caseCode','questionCode')
        if (@($response.PSObject.Properties).Count -ne $fields.Count -or @($response.PSObject.Properties.Name | Where-Object { $_ -notin $fields }).Count) { throw 'Customer V4 schema must contain only six allowed fields.' }
        if ($response.status -notin @('WARNING','NO_WARNING','UNAVAILABLE','INSUFFICIENT_HISTORY') -or $response.warningLevel -notin @('NONE','YELLOW','RED')) { throw 'Invalid V4 enums.' }
        $detail = $null
        for ($poll=0; $poll -lt 20 -and !$detail; $poll++) {
            $page = Request $staff ("/admin/advisory-assessments?draftId=" + $draftId)
            if (@($page.items).Count -gt 1) { throw 'Duplicate trace for one assessment.' }
            if (@($page.items).Count -eq 1) { $detail = Request $staff ("/admin/advisory-assessments/" + $page.items[0].assessmentId) }
            if (!$detail) { Start-Sleep -Milliseconds 250 }
        }
        if (!$detail) { throw 'Missing persisted trace.' }
        if ($detail.finalStatus -ne $response.status -or $detail.warningLevel -ne $response.warningLevel -or $detail.rulePolicySnapshot.capability -ne 'scenarios-v4') { throw 'Trace and customer response disagree.' }
        if ($RuleOnly) {
            if ($detail.evaluationPhase -ne 'RULE_ONLY' -or $detail.classifierStatus -ne 'SKIPPED' -or $null -ne $detail.classifierScore) { throw 'Rule-only must not run provider or invent a score.' }
            if ($response.status -ne $case.Expected -or $response.caseCode -ne $case.Case) {
                throw "Rule fixture $($case.Name) expected $($case.Expected)/$($case.Case), got $($response.status)/$($response.caseCode). Preserve data and inspect the recorded trace; do not edit timestamps."
            }
            if ($case.Reason -and (@($response.reasons).Count -ne 1 -or $response.reasons[0] -ne $case.Reason -or $null -ne $response.questionCode)) {
                throw 'Fresh burst fixture must have its own reason, no case and no question.'
            }
        } elseif ($detail.evaluationPhase -ne 'COMBINED') { throw 'Expected COMBINED trace.' }
        if ($detail.classifierStatus -eq 'SUCCESS') {
            $score = $detail.classifierScore
            if ($null -eq $score -or [double]::IsNaN($score) -or [double]::IsInfinity($score) -or $score -lt 0 -or $score -gt 1) { throw 'Invalid provider score.' }
            if ($detail.classifierThreshold -ne 0.7 -or $detail.classifierRedThreshold -ne 0.9 -or $detail.decisionSource -ne 'PROVIDER') { throw 'Wrong active provider thresholds or source.' }
            $expectedLevel = if ($score -ge 0.9) {'RED'} elseif ($score -ge 0.7) {'YELLOW'} else {'NONE'}
        } else {
            if ($null -ne $detail.classifierScore) { throw 'Provider failure cannot produce a score.' }
            $expectedLevel = if ($detail.ruleStatus -eq 'WARNING') {'YELLOW'} else {'NONE'}
        }
        if ($response.warningLevel -ne $expectedLevel) { throw 'Warning level violates provider/fallback contract.' }
        $denied = Request $customer ("/admin/advisory-assessments/" + $detail.assessmentId) -ExpectedStatus 403
        $results += [pscustomobject]@{case=$case.Name;draftId=$draftId;assessmentId=$detail.assessmentId;http=200;status=$response.status;warningLevel=$response.warningLevel;caseCode=$response.caseCode;classifierStatus=$detail.classifierStatus;score=$detail.classifierScore;decisionSource=$detail.decisionSource;phase=$detail.evaluationPhase;customerForbidden=$denied;requestMs=$clock.ElapsedMilliseconds;totalMs=$detail.totalDurationMs}
    }
    $after = @((Request $customer '/accounts').items | Where-Object accountId -eq $source.accountId)[0]
    if ($source.availableBalance -ne $after.availableBalance -or $source.ledgerBalance -ne $after.ledgerBalance) { throw 'Advisory changed source balances.' }
    [pscustomobject]@{database=$database;image=$image;ruleOnly=[bool]$RuleOnly;results=$results;balancesUnchanged=$true;transferSubmitted=$false} | ConvertTo-Json -Depth 5 -Compress
} finally {
    foreach ($actor in $actors) {
        if ($actor.Csrf) { try { $null = Request $actor '/auth/logout' @{} } catch { Write-Warning 'QA test session logout failed; session values not logged.' } }
    }
}
