@echo off
:: ============================================================
::  Restaurant POS - Stop Server
:: ============================================================
echo Stopping Restaurant POS server...

:: Kill node process on port 5000
for /f "tokens=5" %%a in ('netstat -aon 2^>nul ^| findstr ":5000 " ^| findstr "LISTENING"') do (
    echo Killing PID %%a
    taskkill /PID %%a /F >nul 2>&1
)

echo Restaurant POS stopped.
timeout /t 2 >nul
