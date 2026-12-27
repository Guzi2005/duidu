$ErrorActionPreference='Stop'
. E:/OvisOCR3/env.ps1
$Python = 'E:/OvisOCR3/runtime/ndl/Scripts/python.exe'
if (!(Test-Path -LiteralPath $Python)) {
    uv venv --python 3.12 E:/OvisOCR3/runtime/ndl
    if ($LASTEXITCODE) { throw 'Cannot create NDLOCR-Lite environment' }
}
uv pip install --python $Python 'ndlocr-lite==2.0.0'
if ($LASTEXITCODE) { throw 'Cannot install NDLOCR-Lite' }
& E:/OvisOCR3/runtime/ndl/Scripts/ndlocr-lite.exe --version
