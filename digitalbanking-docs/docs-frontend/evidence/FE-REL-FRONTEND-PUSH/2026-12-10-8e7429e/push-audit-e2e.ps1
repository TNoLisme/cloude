param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[0-9a-f]{40}$')]
    [string]$SourceCommit,
    [switch]$Publish
)
$ErrorActionPreference = 'Stop'
$expectedAudit = '016a0a74c74a430f37a52819d1498344af4c3422'
function Invoke-AuditGit {
    param([string[]]$GitArgs)
    $result = & git @GitArgs
    if ($LASTEXITCODE -ne 0) { throw "Git failed: $($GitArgs -join ' ')" }
    return $result
}
$repoPath = Invoke-AuditGit -GitArgs @('rev-parse', '--show-toplevel')
$null = Invoke-AuditGit -GitArgs @('fetch', 'origin', 'frontend', 'audit-E2E')
$remoteAudit = (Invoke-AuditGit -GitArgs @('ls-remote', 'origin', 'refs/heads/audit-E2E')) -split '\s+'
if ($remoteAudit[0] -ne $expectedAudit) { throw 'audit-E2E changed. Review the new remote head before preparing another push.' }
$integrationHead = Invoke-AuditGit -GitArgs @('rev-parse', 'codex/fe-be-v1-integration')
if ($SourceCommit -ne $integrationHead) { throw 'SourceCommit must be the reviewed current integration head.' }
$null = Invoke-AuditGit -GitArgs @('merge-base', '--is-ancestor', $expectedAudit, $SourceCommit)
$null = Invoke-AuditGit -GitArgs @('diff', '--exit-code', $SourceCommit, 'origin/frontend', '--', 'digitalbanking-frontend', 'digitalbanking-docs/openapi')
$pushArgs = @('push')
if (-not $Publish) { $pushArgs += '--dry-run' }
$pushArgs += @('origin', "${SourceCommit}:refs/heads/audit-E2E")
Invoke-AuditGit -GitArgs $pushArgs
if ($Publish) {
    $publishedAudit = (Invoke-AuditGit -GitArgs @('ls-remote', 'origin', 'refs/heads/audit-E2E')) -split '\s+'
    if ($publishedAudit[0] -ne $SourceCommit) { throw 'Remote SHA verification failed.' }
    Write-Output "audit-E2E now points to $SourceCommit. Verify CI/CD separately."
} else {
    Write-Output "Dry-run only for $SourceCommit; audit-E2E was not updated."
}

