@echo off
REM Safe start: no GPU acceleration (use if the normal start crashes)
cd /d "%~dp0"
start "" "%~dp0RadaaAlZalam.exe" --safe --disable-gpu --no-sandbox
