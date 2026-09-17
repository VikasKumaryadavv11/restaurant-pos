@echo off
:: ============================================================
::  Restaurant POS - Restore Script
::  Usage: restore.bat <backup_folder_path>
:: ============================================================
setlocal EnableDelayedExpansion

set "INSTALL_DIR=%~dp0"
set "BACKUP_DIR=%~1"

if "%BACKUP_DIR%"=="" (
    echo [ERROR] Usage: restore.bat ^<backup_folder_path^>
    echo Example: restore.bat "C:\RestaurantPOS\backups\backup_20240101_1200"
    exit /b 1
)

if not exist "%BACKUP_DIR%\database.sql" (
    echo [ERROR] No database.sql found in: %BACKUP_DIR%
    exit /b 1
)

:: Load .env
for /f "usebackq tokens=1,* delims==" %%A in ("%INSTALL_DIR%backend\.env") do set "%%A=%%B"

:: Parse DATABASE_URL
for /f "tokens=3 delims=/" %%A in ("%DATABASE_URL%") do set "DB_CREDS_HOST=%%A"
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

:: Locate mysql
set "MYSQL_CMD="
if exist "C:\xampp\mysql\bin\mysql.exe"                          set "MYSQL_CMD=C:\xampp\mysql\bin\mysql.exe"
if exist "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" set "MYSQL_CMD=C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe"
if exist "C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe" set "MYSQL_CMD=C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe"
if exist "%INSTALL_DIR%mysql\bin\mysql.exe"                      set "MYSQL_CMD=%INSTALL_DIR%mysql\bin\mysql.exe"
if "%MYSQL_CMD%"=="" ( where mysql >nul 2>&1 && set "MYSQL_CMD=mysql" )

if "%MYSQL_CMD%"=="" (
    echo [ERROR] mysql CLI not found.
    exit /b 1
)

echo.
echo [Restore] WARNING: This will OVERWRITE the current database!
echo [Restore] Backup source: %BACKUP_DIR%
echo.
set /p CONFIRM="Type YES to confirm restore: "
if /i not "%CONFIRM%"=="YES" ( echo Restore cancelled. & exit /b 0 )

echo [Restore] Restoring database...
if "%DB_PASS%"=="" (
    "%MYSQL_CMD%" -h %DB_HOST% -P %DB_PORT% -u %DB_USER% -e "CREATE DATABASE IF NOT EXISTS %DB_NAME% CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;" 2>nul
    "%MYSQL_CMD%" -h %DB_HOST% -P %DB_PORT% -u %DB_USER% %DB_NAME% < "%BACKUP_DIR%\database.sql"
) else (
    "%MYSQL_CMD%" -h %DB_HOST% -P %DB_PORT% -u %DB_USER% -p%DB_PASS% -e "CREATE DATABASE IF NOT EXISTS %DB_NAME% CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;" 2>nul
    "%MYSQL_CMD%" -h %DB_HOST% -P %DB_PORT% -u %DB_USER% -p%DB_PASS% %DB_NAME% < "%BACKUP_DIR%\database.sql"
)

if %errorlevel% neq 0 (
    echo [ERROR] Database restore failed!
    exit /b 1
)

:: Restore uploads
if exist "%BACKUP_DIR%\uploads" (
    echo [Restore] Restoring uploads...
    xcopy /E /Y /Q "%BACKUP_DIR%\uploads\*" "%INSTALL_DIR%backend\uploads\" >nul 2>&1
)

echo.
echo [Restore] SUCCESS! Database restored from %BACKUP_DIR%
echo.
exit /b 0
