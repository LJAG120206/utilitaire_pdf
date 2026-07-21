# PDF Toolbox — initialisation Git + remote GitHub
# Usage: .\scripts\init_git.ps1

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$RemoteUrl = "https://github.com/LJAG120206/utilitaire_pdf.git"

Set-Location $RepoRoot
Write-Host "==> Repertoire: $RepoRoot" -ForegroundColor Cyan

if (-not (Test-Path ".git")) {
    Write-Host "==> git init" -ForegroundColor Cyan
    git init
} else {
    Write-Host "==> Depot Git deja initialise" -ForegroundColor Yellow
}

git add .
$status = git status --porcelain
if ($status) {
    Write-Host "==> Premier commit" -ForegroundColor Cyan
    git commit -m "Initial commit: PDF Toolbox (FastAPI + frontend)"
} else {
    Write-Host "==> Rien a committer" -ForegroundColor Yellow
}

git branch -M main

$existing = git remote 2>$null
if ($existing -match "origin") {
    Write-Host "==> Mise a jour du remote origin" -ForegroundColor Cyan
    git remote set-url origin $RemoteUrl
} else {
    Write-Host "==> Ajout du remote origin" -ForegroundColor Cyan
    git remote add origin $RemoteUrl
}

git remote -v

Write-Host ""
Write-Host "Remote configure: $RemoteUrl" -ForegroundColor Green
Write-Host "Pour publier: git push -u origin main" -ForegroundColor Green
$push = Read-Host "Lancer le push maintenant ? (o/N)"
if ($push -eq "o" -or $push -eq "O") {
    git push -u origin main
}
