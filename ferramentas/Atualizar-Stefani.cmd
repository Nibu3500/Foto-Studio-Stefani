@echo off
setlocal
set "STEFANI_UPDATER=%~f0"
powershell.exe -NoProfile -STA -Command "$ErrorActionPreference='Stop';try{$body=[IO.File]::ReadAllText($env:STEFANI_UPDATER);Invoke-Expression ($body.Substring($body.LastIndexOf('# POWERSHELL')+12));exit 0}catch{Write-Host ('Falha: '+$_.Exception.Message);exit 1}"
pause
exit /b %errorlevel%
# POWERSHELL
Add-Type -AssemblyName System.Windows.Forms
$cache = Join-Path $env:LOCALAPPDATA 'FotoStudioStefani'
$pref = Join-Path $cache 'pasta-extensao.txt'
function ValidFolder($folder) {
    if (!$folder) { return $false }
    try {
        $m = Get-Content -LiteralPath (Join-Path $folder 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json
        return ($m.name -like 'Foto Studio Stefani *Criar OS' -and $m.background.service_worker -eq 'worker.js')
    } catch { return $false }
}
$folder = if (Test-Path $pref) { [IO.File]::ReadAllText($pref) }
if (!(ValidFolder $folder)) {
    $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
    $dialog.Description = 'Escolha a pasta extensao-whatsapp que voce carregou no Chrome.'
    $dialog.ShowNewFolderButton = $false
    if ($dialog.ShowDialog() -ne 'OK') { Write-Host 'Cancelado.'; return }
    $folder = $dialog.SelectedPath
    if (!(ValidFolder $folder)) { throw 'Selecione a pasta que contem o manifest.json da extensao Stefani.' }
}
$tmp = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $tmp | Out-Null
try {
    $zip = Join-Path $tmp 'atualizacao.zip'
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Write-Host 'Buscando a versao da extensao no GitHub...'
    Invoke-WebRequest -UseBasicParsing -Uri 'https://codeload.github.com/Nibu3500/Foto-Studio-Stefani/zip/refs/heads/extensao-whatsapp-os' -OutFile $zip
    $stage = Join-Path $tmp 'arquivos'
    Expand-Archive -LiteralPath $zip -DestinationPath $stage
    $root = Get-ChildItem -LiteralPath $stage -Directory | Select-Object -First 1
    $src = Join-Path $root.FullName 'extensao-whatsapp'
    if (!(ValidFolder $src)) { throw 'O pacote recebido nao contem a extensao esperada.' }
    $names = @('worker.js','conversa.js','manifest.json')
    $backup = Join-Path $tmp 'anterior'
    New-Item -ItemType Directory -Path $backup | Out-Null
    foreach ($name in $names) {
        if (!(Test-Path -LiteralPath (Join-Path $src $name) -PathType Leaf)) { throw "Arquivo ausente: $name" }
        Copy-Item -LiteralPath (Join-Path $folder $name) -Destination $backup
    }
    try {
        foreach ($name in $names) { Copy-Item -LiteralPath (Join-Path $src $name) -Destination $folder -Force }
    } catch {
        foreach ($name in $names) { Copy-Item -LiteralPath (Join-Path $backup $name) -Destination $folder -Force }
        throw
    }
    New-Item -Path $cache -ItemType Directory -Force | Out-Null
    [IO.File]::WriteAllText($pref,$folder)
    $version = (Get-Content -LiteralPath (Join-Path $folder 'manifest.json') -Encoding UTF8 -Raw | ConvertFrom-Json).version
    Write-Host "Arquivos atualizados para $version. No Chrome, recarregue a extensao e aperte F5 no WhatsApp Web."
} finally {
    Remove-Item -LiteralPath $tmp -Recurse -Force
}
