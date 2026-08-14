@echo off
setlocal
cd /d "%~dp0"

title DevDesk Stop

pm2 describe dev-desk >nul 2>nul
if errorlevel 1 (
    echo [INFO] dev-desk is not running.
) else (
    call pm2 stop dev-desk
    call pm2 save >nul
    echo [OK] dev-desk stopped. Start it again with start.bat
)

endlocal
