#Requires -Version 5.1
$ErrorActionPreference = 'Stop'

# Extract only the pure parser; never dot-source or execute the deployment script.
$tokens = $null
$parseErrors = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile(
    (Join-Path $PSScriptRoot 'Restore-AdvisoryQa.ps1'), [ref]$tokens, [ref]$parseErrors)
if ($parseErrors.Count -gt 0) { throw 'Deployment script has syntax errors.' }
$functions = @($ast.FindAll({ param($node)
    $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and
        $node.Name -eq 'Get-QaPostgresDataVolumeName'
}, $true))
if ($functions.Count -ne 1) { throw 'Expected one volume parser function.' }
. ([scriptblock]::Create($functions[0].Extent.Text))

$expected = 'advisory-shadow-qa_postgres-data'
$bind = '{"Type":"bind","Source":"fixture/init","Destination":"/docker-entrypoint-initdb.d"}'
$volume = '{"Type":"volume","Name":"advisory-shadow-qa_postgres-data","Destination":"/var/lib/postgresql/data"}'
$passes = 0
foreach ($json in @("[$bind,$volume]", "[$volume,$bind]", "[$volume]")) {
    $result = Get-QaPostgresDataVolumeName $json
    if ($result -isnot [string] -or $result -cne $expected) { throw 'Parser must return the exact scalar volume name.' }
    $passes++
}
$before = Get-QaPostgresDataVolumeName "[$volume,$bind]"
$after = Get-QaPostgresDataVolumeName "[$bind,$volume]"
if ($after -ne $before) { throw 'Mount order must not cause a preservation failure.' }
$passes++

$changed = Get-QaPostgresDataVolumeName '[{"Type":"volume","Name":"different-volume","Destination":"/var/lib/postgresql/data"}]'
if ($changed -eq $before) { throw 'A real volume change must remain detectable.' }
$passes++

foreach ($invalid in @(
    '[]',
    "[$bind]",
    "[$volume,$volume]",
    '[{"Type":"bind","Name":"advisory-shadow-qa_postgres-data","Destination":"/var/lib/postgresql/data"}]',
    '[{"Type":"volume","Name":"","Destination":"/var/lib/postgresql/data"}]',
    '[{"Type":"volume","Name":null,"Destination":"/var/lib/postgresql/data"}]',
    '[{"Type":"volume","Name":["advisory-shadow-qa_postgres-data"],"Destination":"/var/lib/postgresql/data"}]',
    'invalid-json'
)) {
    $rejected = $false
    try { $null = Get-QaPostgresDataVolumeName $invalid } catch { $rejected = $true }
    if (!$rejected) { throw 'Invalid or ambiguous mount data must be rejected.' }
    $passes++
}
Write-Host "PASS: $passes volume-parser checks; no Docker, database or credential access."
