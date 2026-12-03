#Requires -Version 7.0
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$ConfigPath,
    [switch]$ValidateOnly,
    [ValidateRange(10,1800)][int]$TimeoutSeconds = 240
)
$ErrorActionPreference = 'Stop'
function Assert-FiniteNumber($Value, [string]$Field, [double]$Minimum) {
    if ($null -eq $Value -or $Value -is [string] -or $Value -is [bool]) { throw "$Field must be numeric" }
    $number = [double]$Value
    if ([double]::IsNaN($number) -or [double]::IsInfinity($number) -or $number -lt $Minimum) { throw "Invalid $Field" }
}
$configFile = (Resolve-Path -LiteralPath $ConfigPath).Path
$baseDir = Split-Path $configFile -Parent
$config = Get-Content -LiteralPath $configFile -Raw -Encoding utf8 | ConvertFrom-Json -AsHashtable
if ($config -isnot [System.Collections.IDictionary]) { throw 'Configuration must be a JSON object' }
foreach ($field in @('widthMm','heightMm')) { Assert-FiniteNumber $config[$field] $field 1 }
if ($config.widthMm -gt 1000 -or $config.heightMm -gt 1000) { throw 'Canvas exceeds the 1000 mm helper limit' }
if (-not $config.outputDir -or $config.outputDir -isnot [string]) { throw 'outputDir is required' }
$config.outputDir = [IO.Path]::GetFullPath($config.outputDir, $baseDir)
if (Test-Path -LiteralPath $config.outputDir) { throw 'outputDir already exists; select a new dedicated directory' }
if (-not $config.ContainsKey('name')) { $config.name = 'Figure' }
if ($config.name -notmatch '^[A-Za-z0-9_-]+$') { throw 'Unsafe output name' }
if (-not $config.ContainsKey('previewPpi')) { $config.previewPpi = 600 }
Assert-FiniteNumber $config.previewPpi 'previewPpi' 72
if ($config.previewPpi -gt 1200) { throw 'previewPpi exceeds 1200' }
if (-not $config.panels -or $config.panels -isnot [System.Collections.IList]) { throw 'panels must be a nonempty array' }
$labels = @{}
foreach ($panel in $config.panels) {
    if ($panel -isnot [System.Collections.IDictionary]) { throw 'Each panel must be an object' }
    if ($panel.label -isnot [string] -or $panel.label -cnotmatch '^[a-z]$' -or $labels.ContainsKey($panel.label)) { throw 'Panel labels must be unique lowercase a-z' }
    $labels[$panel.label] = $true
    if (-not $panel.file -or $panel.file -isnot [string]) { throw 'Panel file is required' }
    $panel.file = [IO.Path]::GetFullPath($panel.file, $baseDir)
    if ([IO.Path]::GetExtension($panel.file) -ine '.svg' -or -not (Test-Path -LiteralPath $panel.file -PathType Leaf)) { throw "Missing SVG: $($panel.file)" }
    foreach ($field in @('xMm','yMm')) { Assert-FiniteNumber $panel[$field] $field 0 }
    foreach ($field in @('widthMm','heightMm')) { Assert-FiniteNumber $panel[$field] $field 1 }
    if ($panel.heightMm -le 4) { throw 'Panel height must exceed the 4 mm label strip' }
    if ($panel.xMm + $panel.widthMm -gt $config.widthMm + 0.001 -or $panel.yMm + $panel.heightMm -gt $config.heightMm + 0.001) { throw "Panel $($panel.label) exceeds canvas" }
    if (-not $panel.ContainsKey('bounds')) { $panel.bounds = 'artboard' }
    if ($panel.bounds -cnotin @('artboard','visible')) { throw 'bounds must be artboard or visible' }
    if (-not $panel.ContainsKey('existingLabels')) { $panel.existingLabels = 'reject' }
    if ($panel.existingLabels -cnotin @('reject','remove-exact','keep')) { throw 'Invalid existingLabels policy' }
}
for ($i=0; $i -lt $config.panels.Count; $i++) {
    for ($j=$i+1; $j -lt $config.panels.Count; $j++) {
        $a=$config.panels[$i]; $b=$config.panels[$j]
        if ($a.xMm -lt $b.xMm+$b.widthMm-0.001 -and $b.xMm -lt $a.xMm+$a.widthMm-0.001 -and $a.yMm -lt $b.yMm+$b.heightMm-0.001 -and $b.yMm -lt $a.yMm+$a.heightMm-0.001) { throw "Panels $($a.label) and $($b.label) overlap" }
    }
}
if ($ValidateOnly) { Write-Output "VALID: $($config.panels.Count) panels, $($config.widthMm) x $($config.heightMm) mm"; return }
if (-not $IsWindows) { throw 'This runner requires Windows COM' }
if (-not (Test-Path -LiteralPath 'Registry::HKEY_CLASSES_ROOT\Illustrator.Application')) { throw 'Illustrator COM registration is unavailable' }
$template = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'assemble.jsx') -Raw -Encoding utf8
$json = $config | ConvertTo-Json -Depth 30 -Compress
$json = $json.Replace([string][char]0x2028,'\u2028').Replace([string][char]0x2029,'\u2029')
$code = "var LAYOUT_CONFIG = $json;`n$template"
[void](New-Item -ItemType Directory -Path $config.outputDir)
$config | ConvertTo-Json -Depth 30 | Set-Content -LiteralPath (Join-Path $config.outputDir 'layout.json') -Encoding utf8
$jsxPath = Join-Path $config.outputDir 'run-layout.jsx'
$code | Set-Content -LiteralPath $jsxPath -Encoding utf8
$statusPath = Join-Path $config.outputDir 'execution-status.json'
@{status='running'; startedUtc=[DateTime]::UtcNow.ToString('o')} | ConvertTo-Json | Set-Content -LiteralPath $statusPath -Encoding utf8
$job = $null
try {
    $job = Start-Job -ScriptBlock {
        param($ScriptPath)
        $ErrorActionPreference = 'Stop'
        $illustrator = $null
        try {
            $illustrator = New-Object -ComObject Illustrator.Application
            $version = $illustrator.Version
            $result = $illustrator.DoJavaScriptFile($ScriptPath)
            "Illustrator $version`: $result"
        } finally {
            if ($null -ne $illustrator) { [void][Runtime.InteropServices.Marshal]::ReleaseComObject($illustrator) }
        }
    } -ArgumentList $jsxPath
    $finished = Wait-Job -Job $job -Timeout $TimeoutSeconds
    if (-not $finished) { throw 'COM timed out. Illustrator may still be running the script. Inspect application and output before retrying; do not kill Illustrator.' }
    Receive-Job -Job $job -ErrorAction Stop | Out-String | Set-Content -LiteralPath (Join-Path $config.outputDir 'com-result.txt') -Encoding utf8
    if ($job.State -ne 'Completed') { throw 'COM worker failed' }
    $reportPath = Join-Path $config.outputDir 'layout-report.json'
    if (-not (Test-Path -LiteralPath $reportPath)) { throw 'Illustrator did not produce a report' }
    $report = Get-Content -LiteralPath $reportPath -Raw | ConvertFrom-Json
    if ($report.status -ne 'exported-awaiting-visual-qa') { throw "Illustrator reported failure: $($report.error)" }
    foreach ($suffix in @('.ai','.pdf','.svg','_preview.png')) {
        $file = Join-Path $config.outputDir ($config.name + $suffix)
        if (-not (Test-Path -LiteralPath $file) -or (Get-Item -LiteralPath $file).Length -eq 0) { throw "Missing or empty output: $file" }
    }
    @{status='exported-awaiting-visual-qa'; finishedUtc=[DateTime]::UtcNow.ToString('o')} | ConvertTo-Json | Set-Content -LiteralPath $statusPath -Encoding utf8
    Write-Output "Exported; visual QA is still required: $($config.outputDir)"
} catch {
    @{status='failed-or-timeout'; error=$_.Exception.Message; finishedUtc=[DateTime]::UtcNow.ToString('o')} | ConvertTo-Json | Set-Content -LiteralPath $statusPath -Encoding utf8
    throw
} finally {
    if ($null -ne $job) { if ($job.State -eq 'Running') { Stop-Job -Job $job }; Remove-Job -Job $job -Force }
}
