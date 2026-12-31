# Run the same files in both modes. Raw batch HTML stays outside the release.
$ErrorActionPreference='Stop'
$dir=Join-Path $PSScriptRoot 'ovis-raw/library'
if(Test-Path $dir){throw 'Choose an empty folder before rerunning.'}
New-Item -ItemType Directory -Path $dir | Out-Null
$paths=foreach($id in 'pl12','pl13','lt12','lt13','ja12','ja13'){
 foreach($suffix in 'png','jpg'){
  $name=if($suffix -eq 'png'){$id}else{"$id-full"}
  $path=Join-Path $dir "$name.$suffix"
  Copy-Item -LiteralPath "$PSScriptRoot/scans/$id.$suffix" -Destination $path
  $path
 }
}
$clock=[Diagnostics.Stopwatch]::StartNew()
& E:/OvisOCR3/ocr.ps1 @paths --output "$dir/plain"
if($LASTEXITCODE){throw 'Plain OCR failed'}
$plain=$clock.Elapsed.TotalSeconds
$clock.Restart()
& "$HOME/.codex/skills/historical-document-ocr/scripts/run.ps1" @paths --out "$dir/batch"
if($LASTEXITCODE){throw 'Local proofing failed'}
$stats=Get-Content "$dir/batch/run-*.json" -Raw | ConvertFrom-Json
[ordered]@{computed=$stats.computed; plainSeconds=[math]::Round($plain,2); batchSeconds=[math]::Round($clock.Elapsed.TotalSeconds,2)} | ConvertTo-Json | Set-Content "$dir/timing.json"
