@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

title DevDesk - PM2 Setup

echo ==============================================
echo    DevDesk PM2 一键配置
echo ==============================================
echo.

rem ---- Ensure PATH includes Node.js and npm global bin ----
for %%d in ("F:\node" "%APPDATA%\npm" "%ProgramFiles%\nodejs" "%ProgramFiles(x86)%\nodejs") do (
    if exist "%%~d" set "PATH=%%~d;!PATH!"
)

rem ---- 1. Check Node.js ----
where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js not found. Install from https://nodejs.org
    exit /b 1
)
for /f "delims=" %%v in ('node -v') do echo [1/6] Node.js: %%v

rem ---- 2. Check/install pm2 globally ----
where pm2 >nul 2>nul
if errorlevel 1 (
    echo [2/6] pm2 not found, installing globally...
    call npm install -g pm2
    if errorlevel 1 (
        echo [ERROR] pm2 install failed.
        exit /b 1
    )
) else (
    for /f "delims=" %%v in ('pm2 -v') do echo [2/6] pm2: v%%v
)

rem ---- 3. Install project dependencies ----
if not exist "node_modules" (
    echo [3/6] Installing project dependencies...
    call npm install
    if errorlevel 1 (
        echo [ERROR] npm install failed.
        exit /b 1
    )
) else (
    echo [3/6] Dependencies already installed.
)

rem ---- 4. Ensure .env.local with SESSION_SECRET ----
set "NEED_ENV=0"
if not exist ".env.local" (
    set "NEED_ENV=1"
) else (
    for /f "usebackq delims=" %%s in (".env.local") do (
        echo %%s | findstr /b /c:"SESSION_SECRET=" >nul
        if not errorlevel 1 (
            set "line=%%s"
            if "!line:SESSION_SECRET=!"=="" set "NEED_ENV=1"
        )
    )
)
if "!NEED_ENV!"=="1" (
    echo [4/6] SESSION_SECRET missing, generating...
    for /f "usebackq delims=" %%s in (`powershell -NoProfile -Command "$b = New-Object byte[] 32; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | ForEach-Object { $_.ToString('x2') })"`) do set "SECRET=%%s"
    if not defined SECRET set "SECRET=dev-desk-local-secret"
    if exist ".env.local" (
        type ".env.local" | findstr /v /b /c:"SESSION_SECRET=" > ".env.local.tmp"
        >> ".env.local.tmp" echo SESSION_SECRET=!SECRET!
        move /y ".env.local.tmp" ".env.local" >nul
    ) else (
        > ".env.local" echo SESSION_SECRET=!SECRET!
    )
    echo        done.
) else (
    echo [4/6] SESSION_SECRET already set.
)

rem ---- 5. Initialize database and build ----
if not exist "data" mkdir "data"
if not exist "data\vault.db" (
    echo [5/6] Database not found, running migration...
    call npm run db:migrate
    if errorlevel 1 (
        echo [ERROR] Database migration failed.
        exit /b 1
    )
)

if not exist ".next" (
    echo [5/6] No build found, running next build...
    call npm run build
    if errorlevel 1 (
        echo [ERROR] Build failed.
        exit /b 1
    )
) else (
    echo [5/6] Build already exists.
)

rem ---- 6. Start/Restart with pm2 and save ----
echo [6/6] Starting dev-desk with pm2...
pm2 describe dev-desk >nul 2>nul
if errorlevel 1 (
    call pm2 start ecosystem.config.js --update-env
) else (
    call pm2 restart dev-desk --update-env
)
if errorlevel 1 (
    echo [ERROR] pm2 start failed. Check: pm2 logs dev-desk
    exit /b 1
)
call pm2 save >nul

rem ---- 7. Fix Windows Startup entry ----
set "STARTUP_BAT=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\DevDesk-pm2.bat"
(
    echo @echo off
    echo setlocal enabledelayedexpansion
    echo set "PATH=F:\node;%%PATH%%"
    echo for %%%%d in ^("%%APPDATA%%\npm" "%%ProgramFiles%%\nodejs" "%%ProgramFiles(x86)%%\nodejs"^) do if exist "%%~d" set "PATH=%%~d;^!PATH^!"
    echo "%%APPDATA%%\npm\pm2.cmd" resurrect
    echo endlocal
) > "%STARTUP_BAT%"
echo        Startup entry updated.

echo.
echo ==============================================
echo    All done!
echo.
echo    DevDesk background service: http://localhost:3000
echo    Status: pm2 status
echo    Logs:   pm2 logs dev-desk
echo    Stop:   remove-pm2.bat
echo    Boot:   auto-starts on system login
echo ==============================================
echo.

endlocal
