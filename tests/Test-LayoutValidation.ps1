#Requires -Version 7.0
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
$runner=Join-Path $root 'scripts/Invoke-IllustratorLayout.ps1'
$fixture=Join-Path $root 'examples/panel-a.svg'
$testDir=Join-Path $root ('outputs/validation-'+[guid]::NewGuid().ToString('N'))
[void](New-Item -ItemType Directory -Path $testDir)
$planPath=Join-Path $testDir 'plan.json'
$plan=@{outputDir=(Join-Path $testDir 'new-output');name='Synthetic';widthMm=183;heightMm=90;panels=@(
    @{file=$fixture;label='a';xMm=2;yMm=2;widthMm=86;heightMm=85},
    @{file=$fixture;label='b';xMm=93;yMm=2;widthMm=86;heightMm=85})}
function Save-Plan { $plan | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $planPath -Encoding utf8 }
function Expect-Rejection([string]$Label) {
    Save-Plan
    $rejected=$false
    try { & $runner -ConfigPath $planPath -ValidateOnly } catch { $rejected=$true }
    if(-not $rejected){throw "Accepted invalid configuration: $Label"}
}
Save-Plan
& $runner -ConfigPath $planPath -ValidateOnly
if(Test-Path -LiteralPath $plan.outputDir){throw 'ValidateOnly created output directory'}
$plan.panels[1].xMm=300;Expect-Rejection 'outside canvas'
$plan.panels[1].xMm=93;$plan.panels[1].label='a';Expect-Rejection 'duplicate label'
$plan.panels[1].label='b';$plan.panels[1].xMm=80;Expect-Rejection 'overlapping boxes'
$plan.panels[1].xMm=93;$plan.panels[1].file=Join-Path $testDir 'missing.svg';Expect-Rejection 'missing source'
$plan.panels[1].file=$fixture;$plan.name='../escape';Expect-Rejection 'unsafe output name'
$plan.name='Synthetic';$plan.outputDir=$testDir;Expect-Rejection 'existing output directory'
Write-Output 'PASS: valid plan; no output on validation; canvas, labels, overlap, source, name and overwrite checks'
