# Compare one fresh local batch with plain OCR, including process startup.
$ErrorActionPreference = "Stop"
$root = Join-Path $PSScriptRoot "ovis-raw/timing"
if(Test-Path $root){throw "Please use a clean benchmark directory for timings"}
New-Item -ItemType Directory -Path $root | Out-Null
# Repack losslessly so that the earlier collation cache does not enter this run.
$python = "E:/OvisOCR3/runtime/proof/Scripts/python.exe"
$pages = foreach ($name in "print-1","blur-2","columns-4"){
    $inputFile = Join-Path $PSScriptRoot "pages/$name.png"
    $target = Join-Path $root "$name.png"
    & $python -c "from PIL import Image;import sys;im=Image.open(sys.argv[1]);im.save(sys.argv[2],compress_level=3);assert im.tobytes()==Image.open(sys.argv[2]).tobytes()" $inputFile $target
    if($LASTEXITCODE){throw 'Image verification failed'}
    $target
}
$clock = [Diagnostics.Stopwatch]::StartNew()
& E:/OvisOCR3/ocr.ps1 @pages --output "$root/plain"
if($LASTEXITCODE){throw "OvisOCR3 failed"}
$plain = $clock.Elapsed.TotalSeconds
$clock.Restart()
& "$HOME/.codex/skills/historical-document-ocr/scripts/run.ps1" @pages --out "$root/batch"
$batch = $clock.Elapsed.TotalSeconds
$stats = Get-Content "$root/batch/run-*.json" -Raw | ConvertFrom-Json
$result = [ordered]@{
    pages = @($pages | ForEach-Object {[IO.Path]::GetFileName($_)})
    computed = $stats.computed
    plainSeconds = [Math]::Round($plain,2)
    batchSeconds = [Math]::Round($batch,2)
}
$result | ConvertTo-Json | Set-Content "$root/timing.json"
$result
