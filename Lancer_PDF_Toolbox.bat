@echo off
chcp 65001 >nul
title PDF Toolbox
cd /d "%~dp0"

REM Prefer the Python launcher (opens browser automatically)
if exist ".venv\Scripts\python.exe" (
  ".venv\Scripts\python.exe" "scripts\launch_app.py"
  goto :eof
)

echo.
echo [ERREUR] Environnement .venv introuvable.
echo.
echo Premiere installation :
echo   python -m venv .venv
echo   .venv\Scripts\activate
echo   pip install -r backend\requirements.txt
echo.
pause
exit /b 1
