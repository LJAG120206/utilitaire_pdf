# Construit PDF_Toolbox.exe (lanceur léger) à la racine du projet.
# Prérequis: venv déjà créé + dépendances backend installées.
# Usage: .\scripts\build_launcher_exe.ps1

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $Root

$py = Join-Path $Root ".venv\Scripts\python.exe"
if (-not (Test-Path $py)) {
    Write-Host "ERREUR: .venv introuvable. Creez-le avant de builder." -ForegroundColor Red
    exit 1
}

Write-Host "==> Installation de PyInstaller" -ForegroundColor Cyan
& $py -m pip install --upgrade pyinstaller

$outDir = Join-Path $Root "dist"
$workDir = Join-Path $Root "build\launcher"

Write-Host "==> Build PDF_Toolbox.exe" -ForegroundColor Cyan
& $py -m PyInstaller `
    --noconfirm `
    --clean `
    --onefile `
    --console `
    --name "PDF_Toolbox" `
    --distpath $outDir `
    --workpath $workDir `
    --specpath (Join-Path $Root "build") `
    (Join-Path $Root "scripts\launch_app.py")

$exeBuilt = Join-Path $outDir "PDF_Toolbox.exe"
$exeFinal = Join-Path $Root "PDF_Toolbox.exe"

if (-not (Test-Path $exeBuilt)) {
    Write-Host "ERREUR: build echoue." -ForegroundColor Red
    exit 1
}

Copy-Item -Force $exeBuilt $exeFinal
Write-Host ""
Write-Host "OK - executable cree :" -ForegroundColor Green
Write-Host "  $exeFinal"
Write-Host ""
Write-Host "Double-cliquez PDF_Toolbox.exe (a laisser a la racine, a cote de .venv et backend)."
