@echo off
:: ============================================================
::  Restaurant POS - Database Setup Script
::  Called by installer with args: INSTALL_DIR DB_HOST DB_PORT DB_USER DB_PASS
:: ============================================================
setlocal EnableDelayedExpansion

set "INSTALL_DIR=%~1"
set "DB_HOST=%~2"
set "DB_PORT=%~3"
set "DB_USER=%~4"
set "DB_PASS=%~5"
set "DB_NAME=restaurant_pos"

if "%INSTALL_DIR%"=="" set "INSTALL_DIR=%~dp0.."
if "%DB_HOST%"=="" set "DB_HOST=localhost"
if "%DB_PORT%"=="" set "DB_PORT=3306"
if "%DB_USER%"=="" set "DB_USER=root"

echo [DB] Host=%DB_HOST%  Port=%DB_PORT%  User=%DB_USER%  DB=%DB_NAME%

:: Build DATABASE_URL
if "%DB_PASS%"=="" (
    set "DATABASE_URL=mysql://%DB_USER%:@%DB_HOST%:%DB_PORT%/%DB_NAME%"
) else (
    set "DATABASE_URL=mysql://%DB_USER%:%DB_PASS%@%DB_HOST%:%DB_PORT%/%DB_NAME%"
)

:: Write .env
(
echo NODE_ENV=production
echo PORT=5000
echo APP_NAME=Restaurant POS
echo APP_URL=http://localhost:5000
echo FRONTEND_URL=http://localhost:5000
echo DATABASE_URL=%DATABASE_URL%
echo JWT_SECRET=rpos-prod-jwt-secret-key-change-this-32c
echo JWT_EXPIRES_IN=8h
echo JWT_REFRESH_SECRET=rpos-prod-refresh-secret-key-change-32c
echo JWT_REFRESH_EXPIRES_IN=30d
echo REDIS_URL=redis://localhost:6379
echo UPLOAD_DIR=uploads
echo MAX_FILE_SIZE=5242880
echo RATE_LIMIT_WINDOW_MS=900000
echo RATE_LIMIT_MAX=500
echo LOG_LEVEL=warn
echo LOG_DIR=logs
) > "%INSTALL_DIR%\backend\.env"

echo [DB] .env written.

:: Locate MySQL CLI
set "MYSQL_CMD="
if exist "C:\xampp\mysql\bin\mysql.exe"                                    set "MYSQL_CMD=C:\xampp\mysql\bin\mysql.exe"
if exist "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe"           set "MYSQL_CMD=C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe"
if exist "C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe"           set "MYSQL_CMD=C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe"
if exist "C:\Program Files\MySQL\MySQL Server 5.7\bin\mysql.exe"           set "MYSQL_CMD=C:\Program Files\MySQL\MySQL Server 5.7\bin\mysql.exe"
if exist "%INSTALL_DIR%\mysql\bin\mysql.exe"                               set "MYSQL_CMD=%INSTALL_DIR%\mysql\bin\mysql.exe"
if "%MYSQL_CMD%"=="" ( where mysql >nul 2>&1 && set "MYSQL_CMD=mysql" )

if not "%MYSQL_CMD%"=="" (
    echo [DB] Creating database if not exists...
    if "%DB_PASS%"=="" (
        "%MYSQL_CMD%" -h %DB_HOST% -P %DB_PORT% -u %DB_USER% -e "CREATE DATABASE IF NOT EXISTS %DB_NAME% CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;" 2>nul
    ) else (
        "%MYSQL_CMD%" -h %DB_HOST% -P %DB_PORT% -u %DB_USER% -p%DB_PASS% -e "CREATE DATABASE IF NOT EXISTS %DB_NAME% CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;" 2>nul
    )
)

cd /d "%INSTALL_DIR%\backend"
set DATABASE_URL=%DATABASE_URL%

echo [DB] Running Prisma migrations...
node node_modules\.bin\prisma migrate deploy 2>nul
if %errorlevel% neq 0 (
    echo [DB] migrate deploy failed, trying db push...
    node node_modules\.bin\prisma db push --accept-data-loss
    if %errorlevel% neq 0 ( echo [ERROR] Migration failed! & exit /b 1 )
)

echo [DB] Seeding initial data...
node node_modules\.bin\tsx prisma\seed.ts 2>nul
if %errorlevel% neq 0 echo [INFO] Seed skipped - data may already exist.

echo [DB] Setup complete.
exit /b 0
