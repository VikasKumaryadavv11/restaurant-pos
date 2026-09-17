@echo off
:: ============================================================
::  Register Restaurant POS as a Windows Startup Task
::  Must run as Administrator
:: ============================================================
setlocal

set "INSTALL_DIR=%~1"
if "%INSTALL_DIR%"=="" set "INSTALL_DIR=%~dp0.."

set "NODE_EXE=%INSTALL_DIR%\node\node.exe"
if not exist "%NODE_EXE%" set "NODE_EXE=node"

set "LAUNCHER=%INSTALL_DIR%\service-launcher.js"
set "TASK_NAME=RestaurantPOS_AutoStart"

echo [Task] Registering startup task: %TASK_NAME%

:: Remove existing task if present
schtasks /delete /tn "%TASK_NAME%" /f >nul 2>&1

:: Create new task - runs at logon for any user, with highest privileges
schtasks /create ^
  /tn "%TASK_NAME%" ^
  /tr "\"%NODE_EXE%\" \"%LAUNCHER%\"" ^
  /sc ONLOGON ^
  /rl HIGHEST ^
  /f ^
  /delay 0000:30

if %errorlevel% equ 0 (
    echo [Task] Startup task registered successfully.
    echo [Task] Restaurant POS will start automatically when Windows starts.
) else (
    echo [WARNING] Could not register startup task. You can start manually via desktop shortcut.
)

exit /b 0
