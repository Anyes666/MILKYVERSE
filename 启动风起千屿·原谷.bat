@echo off
cd /d "%~dp0"
python "valley\serve.py" --open
if errorlevel 1 pause
