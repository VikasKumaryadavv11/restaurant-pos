@echo off
setlocal EnableDelayedExpansion
title Restaurant POS — Production Build

:: ─────────────────────────────────────────────────────────────────────────────
:: build-electron.bat
:: Master build script for Restaurant POS Windows Desktop Application
::
:: What it does:
::   1. Validates prerequisites (Node, npm, MySQL tools)
::   2. Installs all dependencies
::   3. Builds the React frontend (Vite)
::   4. Compiles the Node.js backend (TypeScript → JS)
::   5. Copies frontend dist into backend/public
::   6. Generates application icons
::   7. Compiles Electron main process TypeScript
::   8. Runs electron-builder to produce the installer
::
:: Output: dist-electron\Restaurant_POS_Setup_1.0.0.exe
:: ─────────────────────────────────────────────────────────────────────────────

set "ROOT=%~dp0"
set "BACKEND=%ROOT%apps\backend"
set "FRONTEND=%ROOT%apps\frontend"
set "ELECTRON=%ROOT%electron"
set "DIST=%ROOT%dist-electron"

echo.
echo ╔══════════════════════════════════════════════════════════════╗
echo ║          Restaurant POS — Windows Desktop Build              ║
echo ╚══════════════════════════════════════════════════════════════╝
echo.

:: ── Step 0: Prerequisites ─────────────────────────────────────────────────────
echo [1/8] Checking prerequisites…

where node >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed or not in PATH.
    echo        Download from: https://nodejs.org/
    pause & exit /b 1
)

for /f "tokens=*" %%v in ('node --version') do set NODE_VER=%%v
echo       Node.js: %NODE_VER%

where npm >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: npm is not available.
    pause & exit /b 1
)

for /f "tokens=*" %%v in ('npm --version') do set NPM_VER=%%v
echo       npm: %NPM_VER%

:: Check Node version >= 18
for /f "tokens=1 delims=." %%m in ("%NODE_VER:v=%") do set NODE_MAJOR=%%m
if %NODE_MAJOR% LSS 18 (
    echo ERROR: Node.js 18 or later is required. Found: %NODE_VER%
    pause & exit /b 1
)

echo       Prerequisites OK.
echo.

:: ── Step 1: Clean previous build ─────────────────────────────────────────────
echo [2/8] Cleaning previous build artifacts…

if exist "%DIST%" (
    rmdir /s /q "%DIST%"
    echo       Removed dist-electron\
)
if exist "%FRONTEND%\dist" (
    rmdir /s /q "%FRONTEND%\dist"
    echo       Removed frontend\dist\
)
if exist "%BACKEND%\dist" (
    rmdir /s /q "%BACKEND%\dist"
    echo       Removed backend\dist\
)
if exist "%ELECTRON%\dist" (
    rmdir /s /q "%ELECTRON%\dist"
    echo       Removed electron\dist\
)
echo       Clean complete.
echo.

:: ── Step 2: Install root dependencies ────────────────────────────────────────
echo [3/8] Installing root workspace dependencies…
cd /d "%ROOT%"
call npm install --prefer-offline
if %errorlevel% neq 0 (
    echo ERROR: Root npm install failed.
    pause & exit /b 1
)
echo       Root dependencies installed.
echo.

:: ── Step 3: Build React frontend ─────────────────────────────────────────────
echo [4/8] Building React frontend (Vite)…
cd /d "%FRONTEND%"
call npm install --prefer-offline
if %errorlevel% neq 0 (
    echo ERROR: Frontend npm install failed.
    pause & exit /b 1
)

call npm run build
if %errorlevel% neq 0 (
    echo ERROR: Frontend build failed. Check TypeScript/Vite errors above.
    pause & exit /b 1
)

if not exist "%FRONTEND%\dist\index.html" (
    echo ERROR: Frontend build produced no output. Expected: frontend\dist\index.html
    pause & exit /b 1
)
echo       Frontend built successfully.
echo.

:: ── Step 4: Compile backend TypeScript ───────────────────────────────────────
echo [5/8] Compiling backend TypeScript…
cd /d "%BACKEND%"
call npm install --prefer-offline
if %errorlevel% neq 0 (
    echo ERROR: Backend npm install failed.
    pause & exit /b 1
)

call npm run build
if %errorlevel% neq 0 (
    echo ERROR: Backend TypeScript compilation failed.
    pause & exit /b 1
)

if not exist "%BACKEND%\dist\server.js" (
    echo ERROR: Backend build produced no output. Expected: backend\dist\server.js
    pause & exit /b 1
)
echo       Backend compiled successfully.
echo.

:: ── Step 5: Generate Prisma client for production ────────────────────────────
echo [5b] Generating Prisma client…
cd /d "%BACKEND%"
call npx prisma generate
if %errorlevel% neq 0 (
    echo WARNING: Prisma generate failed. The app may not work correctly.
)
echo       Prisma client generated.
echo.

:: ── Step 6: Copy frontend dist into backend public ───────────────────────────
echo [6/8] Copying frontend into backend/public…
if not exist "%BACKEND%\public" mkdir "%BACKEND%\public"
xcopy /e /i /y /q "%FRONTEND%\dist\*" "%BACKEND%\public\"
if %errorlevel% neq 0 (
    echo ERROR: Failed to copy frontend dist to backend/public.
    pause & exit /b 1
)
echo       Frontend copied to backend\public\
echo.

:: ── Step 7: Install Electron dependencies and generate icons ─────────────────
echo [7/8] Installing Electron dependencies…
cd /d "%ELECTRON%"
call npm install --prefer-offline
if %errorlevel% neq 0 (
    echo ERROR: Electron npm install failed.
    pause & exit /b 1
)

:: Generate icons (requires sharp + png-to-ico)
echo       Generating application icons…
if not exist "%ELECTRON%\assets\icons\icon.ico" (
    call npm install --save-dev sharp png-to-ico --prefer-offline
    node generate-icons.js
    if %errorlevel% neq 0 (
        echo WARNING: Icon generation failed. Using placeholder icons.
        echo          The installer will still build but may use default icons.
        call :create_placeholder_icons
    )
) else (
    echo       Icons already exist — skipping generation.
)

:: Compile Electron TypeScript
echo       Compiling Electron main process…
call npx tsc --project tsconfig.json
if %errorlevel% neq 0 (
    echo ERROR: Electron TypeScript compilation failed.
    pause & exit /b 1
)

if not exist "%ELECTRON%\dist\main.js" (
    echo ERROR: Electron compilation produced no output. Expected: electron\dist\main.js
    pause & exit /b 1
)
echo       Electron compiled successfully.
echo.

:: ── Step 8: Build installer ───────────────────────────────────────────────────
echo [8/8] Building Windows installer with electron-builder…
cd /d "%ELECTRON%"
call npx electron-builder build --win --x64 --config electron-builder.yml
if %errorlevel% neq 0 (
    echo ERROR: electron-builder failed. Check the output above.
    pause & exit /b 1
)

echo.
echo ╔══════════════════════════════════════════════════════════════╗
echo ║                    BUILD SUCCESSFUL!                         ║
echo ╚══════════════════════════════════════════════════════════════╝
echo.
echo Output files:
if exist "%DIST%" (
    dir /b "%DIST%\*.exe" 2>nul | findstr /i "exe" && (
        for %%f in ("%DIST%\*.exe") do echo   %%f
    )
)
echo.
echo The installer is ready to distribute.
echo.
pause
exit /b 0

:: ── Helper: Create placeholder ICO files ─────────────────────────────────────
:create_placeholder_icons
if not exist "%ELECTRON%\assets\icons" mkdir "%ELECTRON%\assets\icons"
:: Copy a minimal valid ICO — electron-builder needs at least a file to exist
:: We use PowerShell to download a placeholder or create a minimal one
powershell -NoProfile -Command ^
  "Add-Type -AssemblyName System.Drawing; ^
   $bmp = New-Object System.Drawing.Bitmap(256,256); ^
   $g = [System.Drawing.Graphics]::FromImage($bmp); ^
   $g.Clear([System.Drawing.Color]::FromArgb(26,26,46)); ^
   $g.Dispose(); ^
   $bmp.Save('%ELECTRON%\assets\icons\icon.png', [System.Drawing.Imaging.ImageFormat]::Png); ^
   $bmp.Dispose();" 2>nul
:: For ICO, copy PNG as ICO (electron-builder can handle PNG as icon on some versions)
copy /y "%ELECTRON%\assets\icons\icon.png" "%ELECTRON%\assets\icons\icon.ico" >nul 2>&1
copy /y "%ELECTRON%\assets\icons\icon.ico" "%ELECTRON%\assets\icons\installer.ico" >nul 2>&1
copy /y "%ELECTRON%\assets\icons\icon.png" "%ELECTRON%\assets\icons\tray.png" >nul 2>&1
goto :eof
