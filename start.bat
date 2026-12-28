@echo off
REM Double-click launcher for MoroccoTechJobs.
REM Bypasses the PowerShell execution policy for this script only (no system setting is changed).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start.ps1" %*
pause
