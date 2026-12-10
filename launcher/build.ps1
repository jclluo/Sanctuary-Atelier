$ErrorActionPreference = 'Stop'

$csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) {
  throw "C# compiler not found at $csc"
}

$src = Join-Path $PSScriptRoot 'AtelierLauncher.cs'
$ico = Join-Path $PSScriptRoot 'atelier.ico'
$out = Join-Path (Split-Path $PSScriptRoot -Parent) 'Workbench Atelier.exe'

& $csc `
  /nologo `
  /target:winexe `
  /optimize+ `
  /platform:anycpu `
  "/win32icon:$ico" `
  "/out:$out" `
  /reference:System.dll `
  /reference:System.Drawing.dll `
  /reference:System.Windows.Forms.dll `
  $src

if ($LASTEXITCODE -ne 0) {
  throw "Compilation failed with exit code $LASTEXITCODE"
}

$info = Get-Item $out
Write-Host ("Built: {0} ({1:N0} bytes / {2:N1} KB)" -f $info.FullName, $info.Length, ($info.Length / 1KB))
