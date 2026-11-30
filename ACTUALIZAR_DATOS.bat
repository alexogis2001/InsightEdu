@echo off
chcp 65001 >nul
set PYTHONIOENCODING=utf-8
cd /d "%~dp0"
echo.
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 scripts\actualizar.py
  goto fin
)
where python >nul 2>nul
if %errorlevel%==0 (
  python scripts\actualizar.py
  goto fin
)
echo No se encontro Python en esta computadora.
echo Instalalo desde https://www.python.org/downloads/ y marca la casilla "Add Python to PATH".
:fin
echo.
pause
