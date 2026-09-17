@echo off
:: ============================================================
::  Restaurant POS - Complete Production Build & Package Script
::  Run this ONCE to build everything before running Inno Setup
:: ============================================================
setlocal EnableDelayedExpansion
title Restaurant POS - Production Build
color 0A

echo.
echo  ============================================================
echo   Restaurant POS v1.0.0 - Production Build
echo  ============================================================
echo.

:: ── Check prerequisites ──────────────────────────────────────
echo [CHECK] Verifying prerequisites...

node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js not found. Install from https://nodejs.org
    pause & exit /b 1
)
for /f "tokens=*" %%v in ('node --version') do echo [OK] Node.js %%v

npm --version >nul 2>&1
if %errorlevel% neq 0 ( echo [ERROR] npm not found. & pause & exit /b 1 )

echo.
echo [STEP 1/7] Installing backend dependencies...
cd /d "%~dp0apps\backend"
call npm install --production=false --silent
if %errorlevel% neq 0 ( echo [ERROR] Backend npm install failed & pause & exit /b 1 )
echo [OK] Backend dependencies installed.

echo.
echo [STEP 2/7] Generating Prisma client...
call npx prisma generate --silent
if %errorlevel% neq 0 ( echo [ERROR] Prisma generate failed & pause & exit /b 1 )
echo [OK] Prisma client generated.

echo.
echo [STEP 3/7] Compiling backend TypeScript...
call npx tsc --noEmit
if %errorlevel% neq 0 ( echo [ERROR] TypeScript errors found. Fix them first. & pause & exit /b 1 )
call npm run build
if %errorlevel% neq 0 ( echo [ERROR] Backend build failed & pause & exit /b 1 )
echo [OK] Backend compiled to dist/

echo.
echo [STEP 4/7] Installing frontend dependencies...
cd /d "%~dp0apps\frontend"
call npm install --silent
if %errorlevel% neq 0 ( echo [ERROR] Frontend npm install failed & pause & exit /b 1 )
echo [OK] Frontend dependencies installed.

echo.
echo [STEP 5/7] Building frontend (Vite production build)...
call npm run build
if %errorlevel% neq 0 ( echo [ERROR] Frontend build failed & pause & exit /b 1 )
echo [OK] Frontend built to dist/

echo.
echo [STEP 6/7] Copying frontend dist to backend public/...
cd /d "%~dp0"
if not exist "apps\backend\public" mkdir "apps\backend\public"
xcopy /E /Y /Q "apps\frontend\dist\*" "apps\backend\public\" >nul
echo [OK] Frontend files copied.

echo.
echo [STEP 7/7] Checking Node.js portable bundle...
if not exist "installer\tools\node\node.exe" (
    echo.
    echo  ============================================================
    echo   ACTION REQUIRED: Bundle Node.js portable
    echo  ============================================================
    echo.
    echo  Download Node.js 20 LTS Windows x64 ZIP from:
    echo  https://nodejs.org/dist/v20.11.0/node-v20.11.0-win-x64.zip
    echo.
    echo  Extract contents to:
    echo  installer\tools\node\
    echo.
    echo  So that installer\tools\node\node.exe exists.
    echo.
    echo  Then run this script again OR compile setup.iss directly.
    echo  ============================================================
    echo.
) else (
    echo [OK] Node.js portable found.
)

echo.
echo  ============================================================
echo   BUILD COMPLETE!
echo  ============================================================
echo.
echo  Next steps:
echo  1. Ensure installer\tools\node\node.exe exists (Node.js portable)
echo  2. Place icon at installer\assets\icon.ico
echo  3. Install Inno Setup 6: https://jrsoftware.org/isinfo.php
echo  4. Compile: iscc installer\setup.iss
echo  5. Installer will be at: installer\output\RestaurantPOS-Setup-v1.0.0.exe
echo.
pause
