# 讀圖片上的中文字（Windows 內建文字辨識，全部在這台電腦上做）
$ErrorActionPreference = 'Stop'
$out = New-Object System.IO.StreamWriter([Console]::OpenStandardOutput(), (New-Object System.Text.UTF8Encoding($false))); $out.AutoFlush = $true
$in = New-Object System.IO.StreamReader([Console]::OpenStandardInput(), (New-Object System.Text.UTF8Encoding($false)))
function Say($o) { $out.WriteLine((ConvertTo-Json $o -Compress -Depth 4)) }
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
  $null = [Windows.Storage.Streams.IRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
  $null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType = WindowsRuntime]
  $null = [Windows.Graphics.Imaging.SoftwareBitmap, Windows.Graphics.Imaging, ContentType = WindowsRuntime]
  $null = [Windows.Media.Ocr.OcrEngine, Windows.Media.Ocr, ContentType = WindowsRuntime]
  $null = [Windows.Media.Ocr.OcrResult, Windows.Media.Ocr, ContentType = WindowsRuntime]
  $null = [Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]
  $asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
  function Await($op, $type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $null = $t.Wait(15000); $t.Result }
  $all = @([Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages | ForEach-Object { $_.LanguageTag })
  $tag = @($all | Where-Object { $_ -match '^zh-(Hant|TW|HK)' }) + @($all | Where-Object { $_ -match '^zh' }) | Select-Object -First 1
  if (-not $tag) { Say @{ ready = $false; why = 'no chinese'; have = ($all -join ',') }; exit }
  $eng = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage((New-Object Windows.Globalization.Language($tag)))
  Say @{ ready = $true; lang = $tag; max = [int][Windows.Media.Ocr.OcrEngine]::MaxImageDimension }
} catch { Say @{ ready = $false; why = [string]$_.Exception.Message }; exit }
while ($null -ne ($p = $in.ReadLine())) {
  if (-not $p.Trim()) { continue }
  $st = $null
  try {
    $f = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($p.Trim())) ([Windows.Storage.StorageFile])
    $st = Await ($f.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
    $d = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($st)) ([Windows.Graphics.Imaging.BitmapDecoder])
    $b = Await ($d.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
    $r = Await ($eng.RecognizeAsync($b)) ([Windows.Media.Ocr.OcrResult])
    $rows = New-Object System.Collections.ArrayList
    foreach ($line in $r.Lines) { $words = New-Object System.Collections.ArrayList; foreach ($one in $line.Words) { $q = $one.BoundingRect; $null = $words.Add(@([string]$one.Text, [int]$q.X, [int]$q.Y, [int]$q.Width, [int]$q.Height)) }; $null = $rows.Add(@{ w = $words }) }
    Say @{ ok = $true; lines = $rows }
  } catch { Say @{ ok = $false; why = [string]$_.Exception.Message } } finally { if ($b) { $b.Dispose(); $b = $null }; $d = $null; $f = $null; if ($st) { $st.Dispose() }; [GC]::Collect() }
}
