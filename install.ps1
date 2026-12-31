$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "VOXATYPE // WINDOWS INSTALLER" -ForegroundColor Red
Write-Host "Fetching latest release from GitHub (matintgp/voxatype)..." -ForegroundColor Gray

$release = Invoke-RestMethod -Uri "https://api.github.com/repos/matintgp/voxatype/releases/latest" -Headers @{ "User-Agent" = "VoxaType-Installer" }
$asset = $release.assets | Where-Object { $_.name -match "\.exe$" } | Select-Object -First 1

if (-not $asset) {
    $asset = $release.assets | Where-Object { $_.name -match "\.msi$" } | Select-Object -First 1
}

if (-not $asset) {
    throw "No Windows installer (.exe or .msi) found in the latest release."
}

$tempFile = Join-Path $env:TEMP $asset.name
Write-Host "Downloading $($asset.name)..." -ForegroundColor Cyan
Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $tempFile

Write-Host "Installing VoxaType..." -ForegroundColor Cyan
if ($asset.name -match "\.exe$") {
    Start-Process -FilePath $tempFile -ArgumentList "/S" -Wait
} else {
    Start-Process -FilePath "msiexec.exe" -ArgumentList "/i `"$tempFile`" /passive" -Wait
}

# Ensure Desktop shortcut exists
$exeCandidates = @(
    "$env:LOCALAPPDATA\VoxaType\voxatype.exe",
    "$env:LOCALAPPDATA\Programs\VoxaType\voxatype.exe",
    "$env:ProgramFiles\VoxaType\voxatype.exe"
)
$installedExe = $exeCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1

if ($installedExe) {
    $desktop = [Environment]::GetFolderPath("Desktop")
    $shortcutPath = Join-Path $desktop "VoxaType.lnk"
    $wsh = New-Object -ComObject WScript.Shell
    $sc = $wsh.CreateShortcut($shortcutPath)
    $sc.TargetPath = $installedExe
    $sc.WorkingDirectory = Split-Path $installedExe
    $sc.IconLocation = "$installedExe,0"
    $sc.Save()
    Start-Process -FilePath "ie4uinit.exe" -ArgumentList "-show" -NoNewWindow -ErrorAction SilentlyContinue
    Write-Host "Desktop shortcut ready: $shortcutPath" -ForegroundColor Green
    Start-Process -FilePath $installedExe
}

Remove-Item -Force $tempFile -ErrorAction SilentlyContinue
Write-Host "VoxaType installed successfully! Press Alt + Space anytime to dictate." -ForegroundColor Green
