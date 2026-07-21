@echo off
REM Lance PDF Toolbox en local (Windows)
cd /d "%~dp0backend"
if not exist "..\.venv\Scripts\uvicorn.exe" (
  echo Creez d'abord le venv: python -m venv .venv ^&^& .venv\Scripts\pip install -r backend\requirements.txt
  exit /b 1
)
"..\.venv\Scripts\uvicorn.exe" app.main:app --reload --host 0.0.0.0 --port 8000
