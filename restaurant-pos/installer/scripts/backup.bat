@echo off
:: ============================================================
::  Restaurant POS - Backup Script
::  Usage: backup.bat [backup_dir]
:: ============================================================
setlocal EnableDelayedExpansion

set "INSTALL_DIR=%~dp0"
set "BACKUP_BASE=%~1"
if "%BACKUP_BASE%"=="" set "BACKUP_BASE=%INSTALL_DIR%backups"

:: Load .env
for /f "usebackq tokens=1,* delims==" %%A in ("%INSTALL_DIR%backend\.env") do (
    set "%%A=%%B"
)

:: Parse DATABASE_URL  mysql://user:pass@host:port/dbname
set "DB_URL=%DATABASE_URL%"
for /f "tokens=3 delims=/" %%A in ("%DB_URL%") do set "DB_CREDS_HOST=%%A"
for /f "tokens=1 delims=@" %%A in ("%DB_CREDS_HOST%") do set "DB_CREDS=%%A"
for /f "tokens=2 delims=@" %%A in ("%DB_CREDS_HOST%") do set "DB_HOST_PORT=%%A"
for /f "tokens=1 delims=:" %%A in ("%DB_CREDS%") do set "DB_USER=%%A"
for /f "tokens=2 delims=:" %%A in ("%DB_CREDS%") do set "DB_PASS=%%A"
for /f "tokens=1 delims=:" %%A in ("%DB_HOST_PORT%") do set "DB_HOST=%%A"
for /f "tokens=2 delims=:" %%A in ("%DB_HOST_PORT%") do set "DB_PORT_DB=%%A"
for /f "tokens=2 delims=/" %%A in ("%DB_PORT_DB%") do set "DB_NAME=%%A"
for /f "tokens=1 delims=/" %%A in ("%DB_PORT_DB%") do set "DB_PORT=%%A"

if "%DB_HOST%"=="" set "DB_HOST=localhost"
if "%DB_PORT%"=="" set "DB_PORT=3306"
if "%DB_USER%"=="" set "DB_USER=root"
if "%DB_NAME%"=="" set "DB_NAME=restaurant_pos"

:: Create backup folder with timestamp
for /f "tokens=1-3 delims=/ " %%A in ("%date%") do set "DDATE=%%C%%B%%A"
for /f "tokens=1-2 delims=:." %%A in ("%time: =0%") do set "DTIME=%%A%%B"
set "BACKUP_DIR=%BACKUP_BASE%\backup_%DDATE%_%DTIME%"
if not exist "%BACKUP_DIR%" mkdir "%BACKUP_DIR%"

:: Locate mysqldump
set "DUMP_CMD="
if exist "C:\xampp\mysql\bin\mysqldump.exe"                                    set "DUMP_CMD=C:\xampp\mysql\bin\mysqldump.exe"
if exist "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe"           set "DUMP_CMD=C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe"
if exist "C:\Program Files\MySQL\MySQL Server 8.4\bin\mysqldump.exe"           set "DUMP_CMD=C:\Program Files\MySQL\MySQL Server 8.4\bin\mysqldump.exe"
if exist "%INSTALL_DIR%mysql\bin\mysqldump.exe"                                set "DUMP_CMD=%INSTALL_DIR%mysql\bin\mysqldump.exe"
if "%DUMP_CMD%"=="" ( where mysqldump >nul 2>&1 && set "DUMP_CMD=mysqldump" )

if "%DUMP_CMD%"=="" (
    echo [ERROR] mysqldump not found. Cannot backup database.
    exit /b 1
)

echo [Backup] Dumping database to %BACKUP_DIR%\database.sql ...
if "%DB_PASS%"=="" (
    "%DUMP_CMD%" -h %DB_HOST% -P %DB_PORT% -u %DB_USER% --single-transaction --routines --triggers %DB_NAME% > "%BACKUP_DIR%\database.sql"
) else (
    "%DUMP_CMD%" -h %DB_HOST% -P %DB_PORT% -u %DB_USER% -p%DB_PASS% --single-transaction --routines --triggers %DB_NAME% > "%BACKUP_DIR%\database.sql"
)

if %errorlevel% neq 0 (
    echo [ERROR] Database backup failed!
    exit /b 1
)

:: Backup uploads folder
echo [Backup] Copying uploads...
if exist "%INSTALL_DIR%backend\uploads" (
    xcopy /E /Y /Q "%INSTALL_DIR%backend\uploads\*" "%BACKUP_DIR%\uploads\" >nul 2>&1
)

:: Write backup info
echo Backup Date: %date% %time%> "%BACKUP_DIR%\backup-info.txt"
echo Database: %DB_NAME%>> "%BACKUP_DIR%\backup-info.txt"
echo Host: %DB_HOST%:%DB_PORT%>> "%BACKUP_DIR%\backup-info.txt"
echo Version: 1.0.0>> "%BACKUP_DIR%\backup-info.txt"

echo.
echo [Backup] SUCCESS! Backup saved to:
echo   %BACKUP_DIR%
echo.
exit /b 0
