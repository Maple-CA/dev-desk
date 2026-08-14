@echo off
setlocal
cd /d "%~dp0"

title DevDesk - PM2 Remove

echo ==============================================
echo    DevDesk PM2 一键移除
echo ==============================================
echo.

rem ---- Ensure PATH includes Node.js and npm global bin ----
set "PATH=F:\node;%APPDATA%\npm;%PATH%"

rem ---- 1. Stop and delete pm2 process ----
echo [1/3] Stopping dev-desk process...
pm2 describe dev-desk >nul 2>nul
if errorlevel 1 (
    echo        dev-desk is not running.
) else (
    call pm2 stop dev-desk
    call pm2 delete dev-desk
    call pm2 save >nul
    echo        dev-desk stopped and removed from pm2.
)

rem ---- 2. Remove Startup entry ----
set "STARTUP_BAT=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\DevDesk-pm2.bat"
if exist "%STARTUP_BAT%" (
    echo [2/3] Removing startup entry...
    del "%STARTUP_BAT%"
    echo        done.
) else (
    echo [2/3] No startup entry found.
)

rem ---- 3. Summary ----
echo [3/3] Done.
echo.
echo ==============================================
echo    DevDesk has been removed from pm2.
echo.
echo    Source code and database are preserved.
echo    To restart, run: setup-pm2.bat
echo ==============================================
echo.

endlocal
