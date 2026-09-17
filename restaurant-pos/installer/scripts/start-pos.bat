@echo off
:: ============================================================
::  Restaurant POS - Start Server
::  This file is placed in the installation directory
:: ============================================================
setlocal

set "INSTALL_DIR=%~dp0"
set "BACKEND_DIR=%INSTALL_DIR%backend"
set "NODE_EXE=%INSTALL_DIR%node\node.exe"

:: Use bundled Node.js if available, else system Node.js
if not exist "%NODE_EXE%" set "NODE_EXE=node"

:: Check if already running
for /f "tokens=5" %%a in ('netstat -aon 2^>nul ^| findstr ":5000 " ^| findstr "LISTENING"') do (
    echo [INFO] Restaurant POS is already running on port 5000.
    echo [INFO] Open browser: http://localhost:5000
    start "" "http://localhost:5000"
    exit /b 0
)

echo.
echo  ============================================================
echo   Restaurant POS v1.0.0 - Starting...
echo  ============================================================
echo.

cd /d "%BACKEND_DIR%"

:: Ensure uploads and logs dirs exist
if not exist "uploads\menu"  mkdir "uploads\menu"
if not exist "uploads\logos" mkdir "uploads\logos"
if not exist "logs"          mkdir "logs"

echo  Starting server on http://localhost:5000
echo  Press Ctrl+C to stop.
echo.

:: Start the server
"%NODE_EXE%" dist\server.js

pause
