@echo off
setlocal
title Restaurant POS — Dev Mode

set "ROOT=%~dp0"

echo.
echo [Restaurant POS] Starting in development mode...
echo.

:: Start backend
echo Starting backend server...
start "POS Backend" cmd /k "cd /d "%ROOT%apps\backend" && npm run dev"

:: Wait for backend to start
timeout /t 4 /nobreak >nul

:: Start frontend dev server
echo Starting frontend dev server...
start "POS Frontend" cmd /k "cd /d "%ROOT%apps\frontend" && npm run dev"

:: Wait for frontend
timeout /t 3 /nobreak >nul

:: Compile and launch Electron
echo Compiling and launching Electron...
cd /d "%ROOT%electron"
call npx tsc --project tsconfig.json
if %errorlevel% neq 0 (
    echo ERROR: Electron TypeScript compilation failed.
    pause & exit /b 1
)

set NODE_ENV=development
call npx electron dist/main.js

echo.
echo Dev session ended.
pause
