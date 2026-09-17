@echo off
setlocal enabledelayedexpansion

echo ============================================
echo  Restaurant POS - Full Setup Script
echo ============================================
echo.

set MYSQL_BIN=C:\Program Files\MySQL\MySQL Server 8.0\bin
set ROOT_DIR=%~dp0
set BACKEND_DIR=%ROOT_DIR%apps\backend

:: ── Step 1: Ask for MySQL password ──────────────────────────────────────────
echo [1/7] MySQL Configuration
echo.
set /p MYSQL_PASS=Enter your MySQL root password: 

:: Test connection
"%MYSQL_BIN%\mysql.exe" -u root -p%MYSQL_PASS% -e "SELECT 1;" >nul 2>&1
if %errorlevel% neq 0 (
    echo.
    echo ERROR: Cannot connect to MySQL with that password.
    echo.
    echo If you forgot your MySQL root password, run this as Administrator:
    echo   1. Open Services, stop MySQL80
    echo   2. Run: mysqld --skip-grant-tables --skip-networking
    echo   3. In another cmd: mysql -u root
    echo   4. Run: FLUSH PRIVILEGES; ALTER USER 'root'@'localhost' IDENTIFIED BY 'newpassword';
    echo   5. Restart MySQL80 service
    echo.
    pause
    exit /b 1
)
echo MySQL connection OK!

:: ── Step 2: Create database ──────────────────────────────────────────────────
echo.
echo [2/7] Creating database restaurant_pos...
"%MYSQL_BIN%\mysql.exe" -u root -p%MYSQL_PASS% -e "CREATE DATABASE IF NOT EXISTS restaurant_pos CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;" 2>&1
echo Database ready.

:: ── Step 3: Write .env ───────────────────────────────────────────────────────
echo.
echo [3/7] Writing apps\backend\.env ...
(
echo # Application
echo NODE_ENV=development
echo PORT=5000
echo APP_NAME="Restaurant POS"
echo APP_URL=http://localhost:5000
echo FRONTEND_URL=http://localhost:5173
echo.
echo # Database
echo DATABASE_URL="mysql://root:%MYSQL_PASS%@localhost:3306/restaurant_pos"
echo.
echo # JWT
echo JWT_SECRET=restaurant-pos-super-secret-jwt-key-32chars!!
echo JWT_EXPIRES_IN=15m
echo JWT_REFRESH_SECRET=restaurant-pos-refresh-secret-key-32chars
echo JWT_REFRESH_EXPIRES_IN=7d
echo.
echo # Redis ^(optional^)
echo REDIS_URL=redis://localhost:6379
echo.
echo # File Upload
echo UPLOAD_DIR=uploads
echo MAX_FILE_SIZE=5242880
echo.
echo # Rate Limiting
echo RATE_LIMIT_WINDOW_MS=900000
echo RATE_LIMIT_MAX=100
echo.
echo # Logging
echo LOG_LEVEL=info
echo LOG_DIR=logs
) > "%BACKEND_DIR%\.env"
echo .env written.

:: ── Step 4: Install dependencies ─────────────────────────────────────────────
echo.
echo [4/7] Installing dependencies (root workspace)...
cd /d "%ROOT_DIR%"
call npm install
if %errorlevel% neq 0 (
    echo ERROR: npm install failed.
    pause
    exit /b 1
)
echo Dependencies installed.

:: ── Step 5: Prisma generate + migrate ────────────────────────────────────────
echo.
echo [5/7] Running Prisma generate...
cd /d "%BACKEND_DIR%"
call npx prisma generate --schema=prisma/schema.prisma
if %errorlevel% neq 0 (
    echo ERROR: prisma generate failed.
    pause
    exit /b 1
)

echo.
echo Running Prisma migrate...
call npx prisma migrate dev --name init --schema=prisma/schema.prisma
if %errorlevel% neq 0 (
    echo Migration failed. Trying db push instead...
    call npx prisma db push --schema=prisma/schema.prisma
    if %errorlevel% neq 0 (
        echo ERROR: Both migrate and db push failed.
        pause
        exit /b 1
    )
)
echo Database schema applied.

:: ── Step 6: Seed database ────────────────────────────────────────────────────
echo.
echo [6/7] Seeding database...
call npx tsx prisma/seed.ts
if %errorlevel% neq 0 (
    echo WARNING: Seed had errors ^(may already be seeded^). Continuing...
)

:: ── Step 7: Done ─────────────────────────────────────────────────────────────
echo.
echo [7/7] Setup complete!
echo.
echo ============================================
echo  HOW TO START THE APPLICATION
echo ============================================
echo.
echo  Terminal 1 - Backend:
echo    cd apps\backend
echo    npm run dev
echo.
echo  Terminal 2 - Frontend:
echo    cd apps\frontend
echo    npm run dev
echo.
echo  Login at http://localhost:5173
echo    Email   : admin@restaurant.com
echo    Password: admin123
echo.
echo ============================================
pause
