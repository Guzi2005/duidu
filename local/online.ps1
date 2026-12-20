param([string]$Root = 'E:\OvisOCR3', [string]$Batch)
$ErrorActionPreference='Stop'
if (!$Batch) {
    Add-Type -AssemblyName System.Windows.Forms
    Add-Type -AssemblyName Microsoft.VisualBasic
    $pick=New-Object System.Windows.Forms.OpenFileDialog
    $pick.Multiselect=$true
    $pick.Filter='扫描书和图片|*.pdf;*.webp;*.png;*.jpg;*.jpeg;*.tif;*.tiff;*.bmp'
    if($pick.ShowDialog() -ne 'OK'){return}
    $paths=$pick.FileNames
    $pages='1'
    if($paths -match '\.pdf$'){
        $pages=[Microsoft.VisualBasic.Interaction]::InputBox('从 1 开始，可输入 3-5,8','选择 PDF 页码','1')
        if(!$pages){return}
    }
    $Batch=Join-Path $Root ('output\'+(Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
    & "$HOME\.codex\skills\historical-document-ocr\scripts\run.ps1" @paths --pages $pages --out $Batch
}
if(!(Test-Path -LiteralPath (Join-Path $Batch 'index.html'))){throw '未找到本机校勘批次。'}
Start-Process 'https://duidu.fluorescentmice.fun/#import'
Start-Process explorer.exe -ArgumentList ('/select,"'+(Resolve-Path -LiteralPath $Batch).Path+'"')


