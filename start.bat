@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

title DevDesk Server (pm2)

echo ==============================================
echo    DevDesk Dashboard - pm2 production mode
echo ==============================================
echo.

rem ---- Ensure npm global bin and Node.js are in PATH (may be missing at startup) ----
for %%d in ("%APPDATA%\npm" "F:\node" "%ProgramFiles%\nodejs" "%ProgramFiles(x86)%\nodejs") do (
    if exist "%%~d" set "PATH=%%~d;!PATH!"
)

rem ---- 0. Check pm2 ----
where pm2 >nul 2>nul
if errorlevel 1 (
    echo [ERROR] pm2 not found. Run: npm install -g pm2
    echo.
    exit /b 1
)

rem ---- 1. Check Node.js ----
where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js not found. Install it from https://nodejs.org
    echo.
    exit /b 1
)
for /f "delims=" %%v in ('node -v') do set "NODE_VER=%%v"
echo [1/5] Node.js version: %NODE_VER%

rem ---- 2. Install dependencies ----
if not exist "node_modules" (
    echo [2/5] First run: installing dependencies, this may take a while...
    echo.
    call npm install
    if errorlevel 1 (
        echo.
        echo [ERROR] npm install failed. Check your network and retry.
        exit /b 1
    )
) else (
    echo [2/5] Dependencies already installed.
)

rem ---- 3. Ensure .env.local with a non-empty SESSION_SECRET ----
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
    echo [3/5] SESSION_SECRET missing or empty, generating one...
    for /f "usebackq delims=" %%s in (`powershell -NoProfile -Command "$b = New-Object byte[] 32; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | ForEach-Object { $_.ToString('x2') })"`) do set "SECRET=%%s"
    if not defined SECRET set "SECRET=dev-desk-local-secret"
    if exist ".env.local" (
        type ".env.local" | findstr /v /b /c:"SESSION_SECRET=" > ".env.local.tmp"
        >> ".env.local.tmp" echo SESSION_SECRET=!SECRET!
        move /y ".env.local.tmp" ".env.local" >nul
    ) else (
        > ".env.local" echo SESSION_SECRET=!SECRET!
    )
    echo        .env.local updated.
) else (
    echo [3/5] SESSION_SECRET already set.
)

rem ---- 4. Initialize database ----
if not exist "data" mkdir "data"
if not exist "data\vault.db" (
    echo [4/5] Database not found, initializing...
    call npm run db:migrate
    if errorlevel 1 (
        echo.
        echo [ERROR] Database init failed.
        exit /b 1
    )
) else (
    echo [4/5] Database already initialized.
)

rem ---- 5. Build (only when .next is missing) ----
if not exist ".next" (
    echo [5/5] No build found, running next build...
    call npm run build
    if errorlevel 1 (
        echo.
        echo [ERROR] Build failed.
        exit /b 1
    )
) else (
    echo [5/5] Build already exists.
    echo        Note: after changing code, rebuild manually with: npm run build
)

echo.
echo Starting/restarting service with pm2...
pm2 describe dev-desk >nul 2>nul
if errorlevel 1 (
    call pm2 start ecosystem.config.js --update-env
) else (
    call pm2 restart dev-desk --update-env
)
if errorlevel 1 (
    echo.
    echo [ERROR] pm2 start failed. Check logs with: pm2 logs dev-desk
    exit /b 1
)
call pm2 save >nul

echo.
echo ==============================================
echo    DevDesk is running in background via pm2
echo    Address  : http://localhost:3000
echo    Status   : pm2 status
echo    Logs     : pm2 logs dev-desk
echo    Restart  : pm2 restart dev-desk
echo    Stop     : double-click stop.bat
echo ==============================================
echo.

endlocal
