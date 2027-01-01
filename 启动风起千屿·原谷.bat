@echo off
cd /d "%~dp0"
python -B -X utf8 "Tide\Tools\Desktop\launch.py"
if errorlevel 1 pause
