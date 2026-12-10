#Requires -Version 5.1
[CmdletBinding()]
param(
    [switch] $ExerciseC5,
    [switch] $PrepareC1C2,
    [switch] $VerifyHistory,
    [switch] $VerifyCombined,
    [ValidateSet('C1', 'C4')] [string] $CombinedCase = 'C4',
    [ValidateSet('scenarios-v2', 'scenarios-v3')] [string] $Capability = 'scenarios-v2',
    [switch] $SkipBurst,
    [switch] $ConfirmLinkedFixture,
    [ValidatePattern('^TXN[0-9]{8}[A-Z0-9]{8,20}$')] [string] $InspectReference
)

$ErrorActionPreference = 'Stop'
if ($ExerciseC5 -and $PrepareC1C2) { throw 'Select one fixture workflow at a time.' }
if ($InspectReference -and ($ExerciseC5 -or $PrepareC1C2)) { throw 'Receipt inspection is read-only; select it separately.' }
if ($VerifyHistory -and ($ExerciseC5 -or $PrepareC1C2 -or $InspectReference)) { throw 'Select the history check separately.' }
if ($VerifyCombined -and ($VerifyHistory -or $ExerciseC5 -or $PrepareC1C2 -or $InspectReference)) { throw 'Select the combined check separately.' }
if ($ConfirmLinkedFixture -and ($VerifyCombined -or $VerifyHistory -or $ExerciseC5 -or $PrepareC1C2 -or $InspectReference)) { throw 'Select the linked transfer fixture separately.' }
$backendRoot = Split-Path -Parent $PSScriptRoot
$credentials = Import-Clixml -LiteralPath (Join-Path $backendRoot 'build\advisory-qa\credentials.clixml')
$base = 'http://127.0.0.1:18083/api/v1'
$origin = 'http://localhost:5173'
$database = (& docker exec advisory-shadow-qa-backend-1 printenv DB_NAME).Trim()
if ($LASTEXITCODE -ne 0 -or $database -ne 'advisory_scenarios_qa_20261207') { throw 'Expected the explicitly approved new QA database.' }

function Reveal([Security.SecureString] $Value) {
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Value)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
}
function Request($Actor, [string] $Path, $Body = $null, [hashtable] $Extra = @{}) {
    # PowerShell WebRequestSession retains supplied headers across requests.
    $null = $Actor.Web.Headers.Remove('X-Advisory-Capability')
    $headers = @{ Origin = $origin }
    if ($Actor.Csrf) { $headers['X-CSRF-Token'] = $Actor.Csrf }
    foreach ($name in $Extra.Keys) { $headers[$name] = $Extra[$name] }
    $arguments = @{ Uri = "$base$Path"; WebSession = $Actor.Web; Headers = $headers; TimeoutSec = 15 }
    if ($null -ne $Body) {
        $arguments.Method = 'Post'
        $arguments.ContentType = 'application/json'
        $arguments.Body = $Body | ConvertTo-Json -Depth 6 -Compress
    }
    try { return Invoke-RestMethod @arguments }
    catch { $_.Exception.Data['QaPath'] = $Path; throw }
}
function Login([string] $Username, [string] $Phone, [string] $ExpectedId) {
    $actor = @{ Web = (New-Object Microsoft.PowerShell.Commands.WebRequestSession); Csrf = $null }
    $challenge = Request $actor '/auth/login' @{ username = $Username; password = (Reveal $credentials.QaPassword) }
    if (!$challenge.challenge.challengeId) { throw 'Expected a normal OTP login challenge.' }
    $otp = $null
    for ($attempt = 0; $attempt -lt 16 -and !$otp; $attempt++) {
        $messages = Invoke-RestMethod "http://127.0.0.1:18084/messages?destination=$Phone" -Headers @{ 'X-QA-SMS-Token' = (Reveal $credentials.SmsToken) } -TimeoutSec 5
        $otp = @($messages | Where-Object { $_.type -eq 'OTP' -and
            [DateTimeOffset]$_.expiresAt -eq [DateTimeOffset]$challenge.challenge.expiresAt } | Select-Object -First 1)[0].otp
        if (!$otp) { Start-Sleep -Milliseconds 250 }
    }
    if (!$otp) { throw "No OTP delivered for verified fixture $Username." }
    $null = Request $actor '/auth/otp/verify' @{ challengeId = $challenge.challenge.challengeId; otp = $otp }
    $session = Request $actor '/auth/session'
    if ($session.user.userId -ne $ExpectedId -or !$session.session.csrfToken) { throw 'Authenticated fixture identity mismatch.' }
    $actor.Csrf = $session.session.csrfToken
    $actor.CustomerId = $session.user.customerId
    $actor.UserId = $ExpectedId
    return $actor
}

$actors = @{}
try {
    if ($ConfirmLinkedFixture) {
        $actors.historySender = Login 'qa-history-sender' '0900000014' '9000000000000014'
        $actors.historyReceiver = Login 'qa-history-receiver' '0900000015' '9000000000000015'
        $actors.admin = Login 'qa-admin' '0900000022' '9000000000000022'
        $source = (Request $actors.historySender '/accounts').items | Where-Object accountNumberLast4 -eq '0016'
        $target = (Request $actors.historyReceiver '/accounts').items | Where-Object accountNumberLast4 -eq '0018'
        if (!$source -or !$target -or [decimal]$source.availableBalance -lt 1000000) { throw 'Missing eligible approved synthetic fixture accounts.' }
        $draftId = 'qa-systemone-confirm-20261207-1'
        $draft = @{ sourceAccountId = $source.accountId; destination = @{ accountId = $target.accountId }; amount = '1000000.00'; currency = 'VND'; purposeCategory = 'UNKNOWN'; includeClassifier = $true; draftId = $draftId }
        $decision = Request $actors.historySender '/transfer-risk-assessment' $draft @{ 'X-Advisory-Capability' = 'scenarios-v2' }
        if ($decision.caseCode -ne 'C4') { throw 'Expected C4; no transfer attempted.' }
        $clock = [Diagnostics.Stopwatch]::StartNew()
        $receipt = Request $actors.historySender '/transfers' @{ sourceAccountId = $source.accountId; destination = @{ accountId = $target.accountId }; amount = '1000000.00'; currency = 'VND'; purposeCategory = 'UNKNOWN'; description = 'QA integrated advisory confirmation'; advisoryDraftId = $draftId } @{ 'Idempotency-Key' = 'qa-systemone-confirm-20261207-1' }
        $clock.Stop()
        if ($receipt.status -ne 'COMPLETED') { throw 'Expected the approved synthetic transfer to complete.' }
        $linked = @()
        for ($poll = 0; $poll -lt 15 -and $linked.Count -eq 0; $poll++) {
            $page = Request $actors.admin ("/admin/advisory-assessments?transferReference=" + $receipt.reference)
            $linked = @($page.items | Where-Object draftId -eq $draftId)
            if ($linked.Count -eq 0) { Start-Sleep -Milliseconds 200 }
        }
        if ($linked.Count -eq 0) { throw 'Confirmed transfer is missing the exact advisory link.' }
        $after = (Request $actors.historySender '/accounts').items | Where-Object accountId -eq $source.accountId
        $targetAfter = (Request $actors.historyReceiver '/accounts').items | Where-Object accountId -eq $target.accountId
        $debit = [decimal]$source.availableBalance - [decimal]$after.availableBalance
        $credit = [decimal]$targetAfter.availableBalance - [decimal]$target.availableBalance
        if ($debit -notin @(0, 1000000) -or $credit -ne $debit -or $after.availableBalance -ne $after.ledgerBalance) { throw 'Synthetic settlement balance mismatch.' }
        [pscustomobject]@{ reference = $receipt.reference; status = $receipt.status; draftId = $draftId; linkedTraceCount = $linked.Count; transferResponseMs = $clock.ElapsedMilliseconds; debitThisRun = $debit; sourceBalance = $after.availableBalance; destinationBalance = $targetAfter.availableBalance; fixedIdempotencyKey = $true } | ConvertTo-Json -Compress
        return
    }
    if ($VerifyCombined) {
        $actors.historySender = Login 'qa-history-sender' '0900000014' '9000000000000014'
        $actors.historyReceiver = if ($CombinedCase -eq 'C1') { Login 'qa-forward' '0900000013' '9000000000000013' } else { Login 'qa-history-receiver' '0900000015' '9000000000000015' }
        $actors.admin = Login 'qa-admin' '0900000022' '9000000000000022'
        $capabilityHeader = @{ 'X-Advisory-Capability' = $Capability }
        $source = (Request $actors.historySender '/accounts').items | Where-Object accountNumberLast4 -eq '0016'
        $targetLast4 = if ($CombinedCase -eq 'C1') { '0015' } else { '0018' }
        $target = (Request $actors.historyReceiver '/accounts').items | Where-Object accountNumberLast4 -eq $targetLast4
        if (!$source -or !$target) { throw 'Missing approved historical QA accounts.' }
        $results = @()
        for ($index = 0; $index -lt 4; $index++) {
            $amount = if ($CombinedCase -eq 'C1') { '8000000.00' } else { '1000000.00' }
            $draft = @{ sourceAccountId = $source.accountId; destination = @{ accountId = $target.accountId }; amount = $amount; currency = 'VND'; purposeCategory = 'UNKNOWN'; includeClassifier = $true; draftId = ('qa-combined-' + [guid]::NewGuid().ToString('N')) }
            $clock = [Diagnostics.Stopwatch]::StartNew()
            $decision = Request $actors.historySender '/transfer-risk-assessment' $draft $capabilityHeader
            $clock.Stop()
            if ($decision.status -ne 'WARNING' -or $decision.caseCode -ne $CombinedCase -or $decision.questionCode) { throw 'Combined must retain the requested rule warning; check the fixture deadline.' }
            $detail = $null
            for ($poll = 0; $poll -lt 15 -and !$detail; $poll++) {
                $page = Request $actors.admin ("/admin/advisory-assessments?draftId=" + $draft.draftId)
                if ($page.items.Count -gt 1) { throw 'Expected one combined trace for one assessment request.' }
                if ($page.items.Count -eq 1) { $detail = Request $actors.admin ("/admin/advisory-assessments/" + $page.items[0].assessmentId) }
                if (!$detail) { Start-Sleep -Milliseconds 200 }
            }
            if (!$detail -or $detail.evaluationPhase -ne 'COMBINED' -or $detail.rulePolicySnapshot.caseCode -ne $CombinedCase) { throw 'Missing the combined scenario trace.' }
            $expected = $detail.classifierStatus -eq 'SUCCESS' -and $null -ne $detail.classifierScore -and $detail.classifierScore -ge $detail.classifierThreshold
            if ($decision.reviewRecommended -ne $expected -or $detail.rulePolicySnapshot.reviewRecommended -ne $expected) { throw 'Response, provider result and trace decision disagree.' }
            $results += [pscustomobject]@{ draftId = $draft.draftId; assessmentId = $detail.assessmentId; status = $decision.status; caseCode = $decision.caseCode; reviewRecommended = $decision.reviewRecommended; classifierStatus = $detail.classifierStatus; model = $detail.classifierModel; prompt = $detail.promptVersion; configVersion = $detail.classifierConfigVersion; classifierScore = $detail.classifierScore; classifierThreshold = $detail.classifierThreshold; classifierDurationMs = $detail.classifierDurationMs; totalDurationMs = $detail.totalDurationMs; httpRoundTripMs = $clock.ElapsedMilliseconds; rulePolicySnapshot = $detail.rulePolicySnapshot; explanation = $detail.explanation }
            if ($expected) { break }
        }
        if (!($results | Where-Object classifierStatus -eq 'SUCCESS')) { throw 'No real SystemOne success within four bounded QA attempts; do not claim integration passed.' }

        # Small bounded burst uses rule-only requests, not extra hosted-provider calls.
        Add-Type -AssemblyName System.Net.Http
        $handler = [Net.Http.HttpClientHandler]::new()
        $handler.CookieContainer = $actors.historySender.Web.Cookies
        $http = [Net.Http.HttpClient]::new($handler)
        $http.Timeout = [TimeSpan]::FromSeconds(5)
        $requests = @()
        $timers = @()
        $tasks = @()
        try {
            for ($index = 0; $index -lt $(if ($SkipBurst) { 0 } else { 12 }); $index++) {
                $draft.includeClassifier = $false
                $draft.draftId = 'qa-burst-' + [guid]::NewGuid().ToString('N')
                $message = [Net.Http.HttpRequestMessage]::new([Net.Http.HttpMethod]::Post, "$base/transfer-risk-assessment")
                $null = $message.Headers.TryAddWithoutValidation('Origin', $origin)
                $null = $message.Headers.TryAddWithoutValidation('X-CSRF-Token', $actors.historySender.Csrf)
                $null = $message.Headers.TryAddWithoutValidation('X-Advisory-Capability', $Capability)
                $message.Content = [Net.Http.StringContent]::new(($draft | ConvertTo-Json -Depth 5 -Compress), [Text.Encoding]::UTF8, 'application/json')
                $requests += $message
                $timers += [Diagnostics.Stopwatch]::StartNew()
                $tasks += $http.SendAsync($message)
            }
            $null = [Threading.Tasks.Task]::WhenAll([Threading.Tasks.Task[]]$tasks).GetAwaiter().GetResult()
            $durations = @()
            $statuses = @()
            for ($index = 0; $index -lt $tasks.Count; $index++) {
                $timers[$index].Stop()
                $response = $tasks[$index].GetAwaiter().GetResult()
                try {
                    if ([int]$response.StatusCode -ne 200) { throw 'QA bounded burst returned a non-200 response.' }
                    $payload = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult() | ConvertFrom-Json
                    if ($payload.status -notin @('WARNING', 'UNAVAILABLE') -or $payload.reviewRecommended) { throw 'Unexpected rule-only burst result.' }
                    $durations += $timers[$index].ElapsedMilliseconds
                    $statuses += $payload.status
                } finally { $response.Dispose() }
            }
        } finally {
            foreach ($message in $requests) { $message.Dispose() }
            $http.Dispose()
        }
        $after = (Request $actors.historySender '/accounts').items | Where-Object accountId -eq $source.accountId
        if ($source.availableBalance -ne $after.availableBalance -or $source.ledgerBalance -ne $after.ledgerBalance) { throw 'Advisory unexpectedly changed money.' }
        $denied = $false
        try { $null = Request $actors.historySender '/admin/advisory-assessments' }
        catch { $denied = [int]$_.Exception.Response.StatusCode -eq 403 }
        if (!$denied) { throw 'Customer unexpectedly accessed staff trace.' }
        [pscustomobject]@{ database = $database; checkedAtUtc = [DateTime]::UtcNow.ToString('o'); realProvider = $results; boundedRuleBurstRequests = $tasks.Count; burstStatuses = $statuses; burstConservativeUpperBoundMs = ($durations | Measure-Object -Maximum).Maximum; unchangedSourceBalance = $after.availableBalance; customerTraceForbidden = $denied } | ConvertTo-Json -Depth 6 -Compress
        return
    }
    if ($VerifyHistory) {
        $actors.historySender = Login 'qa-history-sender' '0900000014' '9000000000000014'
        $actors.historyReceiver = Login 'qa-history-receiver' '0900000015' '9000000000000015'
        $source = (Request $actors.historySender '/accounts').items | Where-Object accountNumberLast4 -eq '0016'
        $destinations = (Request $actors.historyReceiver '/accounts').items
        if (!$source -or $destinations.Count -ne 2 -or $actors.historySender.CustomerId -eq $actors.historyReceiver.CustomerId) { throw 'Historical fixture ownership mismatch.' }
        $results = @()
        foreach ($case in @(@{ Last4 = '0017'; Expected = 'C3' }, @{ Last4 = '0018'; Expected = 'C4' })) {
            $destination = $destinations | Where-Object accountNumberLast4 -eq $case.Last4
            if (!$destination) { throw 'Missing historical destination.' }
            foreach ($amount in @('1000000.00', '999999.00')) {
                $draft = @{ sourceAccountId = $source.accountId; destination = @{ accountId = $destination.accountId }; amount = $amount; currency = 'VND'; includeClassifier = $false; draftId = ('qa-history-' + [guid]::NewGuid().ToString('N')) }
                $decision = Request $actors.historySender '/transfer-risk-assessment' $draft @{ 'X-Advisory-Capability' = 'scenarios-v1' }
                if ($amount -eq '1000000.00') {
                    if ($decision.status -ne 'WARNING' -or $decision.caseCode -ne $case.Expected -or $decision.questionCode) { throw "Expected banner-only $($case.Expected); fixture may have expired. No data changed." }
                } elseif ($decision.caseCode -or $decision.questionCode -or $decision.status -ne 'NO_WARNING') { throw 'Expected the below-floor paired negative to have no warning.' }
                $results += [pscustomobject]@{ destinationLast4 = $case.Last4; amount = $amount; status = $decision.status; caseCode = $decision.caseCode; questionCode = $decision.questionCode; correlationId = $decision.correlationId; draftId = $draft.draftId }
            }
        }
        $after = (Request $actors.historySender '/accounts').items | Where-Object accountId -eq $source.accountId
        if ($source.availableBalance -ne $after.availableBalance -or $source.ledgerBalance -ne $after.ledgerBalance) { throw 'Assessments unexpectedly changed balances.' }
        [pscustomobject]@{ database = $database; checkedAtUtc = [DateTime]::UtcNow.ToString('o'); sourceAvailable = $after.availableBalance; sourceLedger = $after.ledgerBalance; assessments = $results; transferredFunds = $false } | ConvertTo-Json -Depth 6 -Compress
        return
    }
    if ($InspectReference) {
        $actors.admin = Login 'qa-admin' '0900000022' '9000000000000022'
        $page = Request $actors.admin ("/admin/advisory-assessments?transferReference=" + $InspectReference)
        $records = @()
        foreach ($item in $page.items) {
            $detail = Request $actors.admin ("/admin/advisory-assessments/" + $item.assessmentId)
            $records += [pscustomobject]@{ phase = $detail.evaluationPhase; caseCode = $detail.rulePolicySnapshot.caseCode; finalStatus = $detail.finalStatus; classifierStatus = $detail.classifierStatus; transferReference = $detail.transferReference }
        }
        if (!($records | Where-Object caseCode -eq 'C2')) { throw 'No deterministically linked C2 trace found for the UI receipt.' }
        [pscustomobject]@{ database = $database; inspectedReference = $InspectReference; linkedTraceCount = $records.Count; records = $records } | ConvertTo-Json -Depth 5 -Compress
        return
    }
    $actors.sender = Login 'qa-sender' '0900000011' '9000000000000011'
    $actors.receiver = Login 'qa-receiver' '0900000012' '9000000000000012'
    $actors.forward = Login 'qa-forward' '0900000013' '9000000000000013'
    $actors.admin = Login 'qa-admin' '0900000022' '9000000000000022'
    if (@($actors.sender.CustomerId, $actors.receiver.CustomerId, $actors.forward.CustomerId | Select-Object -Unique).Count -ne 3) {
        throw 'C5 requires three distinct verified fixture customers.'
    }
    $sender = (Request $actors.sender '/accounts').items | Where-Object accountNumberLast4 -eq '0011'
    $receiver = (Request $actors.receiver '/accounts').items | Where-Object accountNumberLast4 -eq '0012'
    $forward = (Request $actors.forward '/accounts').items | Where-Object accountNumberLast4 -eq '0015'
    if (!$sender -or !$receiver -or !$forward) { throw 'Missing expected fixture accounts.' }
    $capability = @{ 'X-Advisory-Capability' = 'scenarios-v1' }
    $draft = @{ sourceAccountId = $receiver.accountId; destination = @{ accountId = $forward.accountId }; amount = '1000000.00'; currency = 'VND'; includeClassifier = $false; draftId = ('qa-c5-' + [guid]::NewGuid().ToString('N')) }
    $before = Request $actors.receiver '/transfer-risk-assessment' $draft $capability
    $fresh = [decimal]$sender.availableBalance -eq 50000000 -and [decimal]$receiver.availableBalance -eq 0 -and [decimal]$forward.availableBalance -eq 0
    $replayState = [decimal]$sender.availableBalance -eq 49000000 -and [decimal]$receiver.availableBalance -eq 1000000 -and [decimal]$forward.availableBalance -eq 0
    if ($fresh -and $before.caseCode) { throw 'Unexpected scenario before the incoming fixture transfer.' }
    $summary = [ordered]@{ database = $database; passwordOtpLogins = 4; distinctFixtureCustomers = 3; capabilityBefore = $before.status; c5Exercised = $false }
    if ($ExerciseC5) {
        if (!$fresh -and !$replayState) {
            throw 'Expected fresh fixture balances or the exact previous smoke state; no transfer attempted.'
        }
        $incoming = Request $actors.sender '/transfers' @{ sourceAccountId = $sender.accountId; destination = @{ accountId = $receiver.accountId }; amount = '1000000.00'; currency = 'VND'; purposeCategory = 'OTHER'; description = 'QA C5 incoming fixture' } @{ 'Idempotency-Key' = 'qa-c5-runtime-20261207-incoming' }
        if ($incoming.status -ne 'COMPLETED') { throw 'Expected the synthetic incoming transfer to complete.' }
        $decision = Request $actors.receiver '/transfer-risk-assessment' $draft $capability
        if ($decision.status -ne 'WARNING' -or $decision.caseCode -ne 'C5' -or $decision.questionCode -ne 'RECENT_INCOMING_FORWARD') { throw 'Expected C5 from the authenticated scenario runtime.' }
        $samePartyDraft = $draft.Clone()
        $samePartyDraft.destination = @{ accountId = $sender.accountId }
        $sameParty = Request $actors.receiver '/transfer-risk-assessment' $samePartyDraft $capability
        if ($sameParty.caseCode -eq 'C5') { throw 'Same counterparty must not become C5.' }
        $combinedDraft = $draft.Clone()
        $combinedDraft.includeClassifier = $true
        $combined = Request $actors.receiver '/transfer-risk-assessment' $combinedDraft $capability
        if ($combined.caseCode -or $combined.questionCode -or $combined.status -ne 'UNAVAILABLE') { throw 'Combined response must not create an additional UI case.' }
        $legacy = Request $actors.receiver '/transfer-risk-assessment' $draft
        if ($legacy.PSObject.Properties.Name -contains 'caseCode') { throw 'Legacy schema unexpectedly includes scenario fields.' }
        $trace = $null
        for ($attempt = 0; $attempt -lt 10 -and !$trace; $attempt++) {
            $page = Request $actors.admin ("/admin/advisory-assessments?draftId=" + $draft.draftId)
            foreach ($item in $page.items) {
                $detail = Request $actors.admin ("/admin/advisory-assessments/" + $item.assessmentId)
                if ($detail.rulePolicySnapshot.caseCode -eq 'C5') { $trace = $detail; break }
            }
            if (!$trace) { Start-Sleep -Milliseconds 200 }
        }
        if (!$trace) { throw 'Missing persisted C5 scenario trace for staff.' }
        $denied = $false
        try { $null = Request $actors.receiver '/admin/advisory-assessments' }
        catch { $denied = [int]$_.Exception.Response.StatusCode -eq 403 }
        if (!$denied) { throw 'Expected customer trace access to be forbidden.' }
        $receiverAfter = (Request $actors.receiver '/accounts').items | Where-Object accountId -eq $receiver.accountId
        $forwardAfter = (Request $actors.forward '/accounts').items | Where-Object accountId -eq $forward.accountId
        $senderAfter = (Request $actors.sender '/accounts').items | Where-Object accountId -eq $sender.accountId
        if ([decimal]$receiverAfter.availableBalance -ne 1000000 -or [decimal]$forwardAfter.availableBalance -ne 0 -or [decimal]$senderAfter.availableBalance -ne 49000000) { throw 'Unexpected balance effect.' }
        foreach ($account in @($senderAfter, $receiverAfter, $forwardAfter)) {
            if ($account.availableBalance -ne $account.ledgerBalance) { throw 'Fixture available/ledger balance mismatch.' }
        }
        $summary.c5Exercised = $true
        $summary.incomingReference = $incoming.reference
        $summary.c5Status = $decision.status
        $summary.caseCode = $decision.caseCode
        $summary.questionCode = $decision.questionCode
        $summary.sameCounterpartyStatus = $sameParty.status
        $summary.combinedStatus = $combined.status
        $summary.legacyStatus = $legacy.status
        $summary.draftId = $draft.draftId
        $summary.advisoryDidNotTransferFunds = $true
        $summary.reusedIncomingIdempotencyKey = !$fresh
        $summary.staffReadC5Trace = $true
        $summary.customerTraceForbidden = $true
    }
    if ($PrepareC1C2) {
        $own = (Request $actors.receiver '/accounts').items | Where-Object accountNumberLast4 -eq '0013'
        if (!$own) { throw 'Expected the separately verified same-customer fixture account.' }
        $references = @()
        $fund = Request $actors.sender '/transfers' @{ sourceAccountId = $sender.accountId; destination = @{ accountId = $receiver.accountId }; amount = '5000000.00'; currency = 'VND'; purposeCategory = 'OTHER'; description = 'QA C1 C2 funding' } @{ 'Idempotency-Key' = 'qa-c1c2-20261207-fund' }
        if ($fund.status -ne 'COMPLETED') { throw 'Fixture funding did not complete.' }
        $references += $fund.reference
        $trial = Request $actors.receiver '/transfers' @{ sourceAccountId = $receiver.accountId; destination = @{ accountId = $forward.accountId }; amount = '20000.00'; currency = 'VND'; purposeCategory = 'OTHER'; description = 'QA C2 first small fixture' } @{ 'Idempotency-Key' = 'qa-c1c2-20261207-trial' }
        if ($trial.status -ne 'COMPLETED') { throw 'Fixture first small transfer did not complete.' }
        $references += $trial.reference
        for ($index = 1; $index -le 4; $index++) {
            $receipt = Request $actors.receiver '/transfers' @{ sourceAccountId = $receiver.accountId; destination = @{ accountId = $own.accountId }; amount = '100000.00'; currency = 'VND'; purposeCategory = 'TRANSFER_OWN'; description = 'QA C1 source baseline fixture' } @{ 'Idempotency-Key' = "qa-c1c2-20261207-own-$index" }
            if ($receipt.status -ne 'COMPLETED') { throw 'Fixture source baseline transfer did not complete.' }
            $references += $receipt.reference
        }
        $candidate = @{ sourceAccountId = $receiver.accountId; destination = @{ accountId = $sender.accountId }; amount = '3000000.00'; currency = 'VND'; includeClassifier = $false; draftId = ('qa-c1-' + [guid]::NewGuid().ToString('N')) }
        $c1 = Request $actors.receiver '/transfer-risk-assessment' $candidate $capability
        if ($c1.caseCode -ne 'C1' -or $c1.questionCode) { throw 'Expected C1 banner without a question.' }
        $candidate.destination = @{ accountId = $forward.accountId }
        $candidate.draftId = ('qa-c2-' + [guid]::NewGuid().ToString('N'))
        $c2 = Request $actors.receiver '/transfer-risk-assessment' $candidate $capability
        if ($c2.caseCode -ne 'C2' -or $c2.questionCode -ne 'SECOND_TRANSFER_ESCALATION') { throw 'Expected C2 from the first small transfer followed by a larger draft.' }
        $summary.preparedCases = @($c1.caseCode, $c2.caseCode)
        $summary.preparationReferences = $references
        $summary.receiverAccounts = @((Request $actors.receiver '/accounts').items | Select-Object accountNumberLast4, availableBalance, ledgerBalance)
    }
    $summary | ConvertTo-Json -Depth 5 -Compress
} catch {
    Write-Host ("QA check failed at endpoint " + $_.Exception.Data['QaPath'])
    throw
} finally {
    foreach ($actor in $actors.Values) { try { $null = Request $actor '/auth/logout' @{} } catch {} }
}
