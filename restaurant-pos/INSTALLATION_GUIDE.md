# Restaurant POS — Windows Desktop Application
## Complete Installation & Build Guide

---

## Table of Contents

1. [System Requirements](#1-system-requirements)
2. [Prerequisites — Developer Build Machine](#2-prerequisites--developer-build-machine)
3. [Building the Installer](#3-building-the-installer)
4. [End-User Installation Guide](#4-end-user-installation-guide)
5. [First Launch & Database Setup](#5-first-launch--database-setup)
6. [Application Data & File Locations](#6-application-data--file-locations)
7. [Database Configuration](#7-database-configuration)
8. [Updating the Application](#8-updating-the-application)
9. [Uninstalling](#9-uninstalling)
10. [Troubleshooting](#10-troubleshooting)
11. [Architecture Overview](#11-architecture-overview)

---

## 1. System Requirements

### End-User Machine (where the app is installed)

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| OS | Windows 10 (64-bit) | Windows 11 (64-bit) |
| RAM | 4 GB | 8 GB |
| Disk | 2 GB free | 5 GB free |
| CPU | Dual-core 2 GHz | Quad-core 2.5 GHz |
| MySQL | 8.0+ | 8.0+ |
| Network | Not required | Not required |

> **Important:** MySQL must be installed separately. The installer checks for MySQL
> and warns if it is not found. See Section 5 for MySQL setup instructions.

---

## 2. Prerequisites — Developer Build Machine

Install these before running the build script:

### 2.1 Node.js 18+
```
https://nodejs.org/en/download/
```
Verify: `node --version` → should show v18.x.x or higher

### 2.2 npm 9+
Comes with Node.js. Verify: `npm --version`

### 2.3 Git (optional, for cloning)
```
https://git-scm.com/download/win
```

### 2.4 Windows Build Tools (for native modules)
Open PowerShell as Administrator and run:
```powershell
npm install --global windows-build-tools
```
Or install Visual Studio Build Tools 2022 from:
```
https://visualstudio.microsoft.com/visual-cpp-build-tools/
```

### 2.5 MySQL 8.0 (on the build machine, for testing)
```
https://dev.mysql.com/downloads/installer/
```

---

## 3. Building the Installer

### 3.1 One-Command Build

Open Command Prompt (not PowerShell) in the project root:

```cmd
cd "c:\path\to\restaurant-pos"
build-electron.bat
```

This script automatically:
1. Validates Node.js version
2. Cleans previous build artifacts
3. Installs all npm dependencies
4. Builds the React frontend with Vite
5. Compiles the Node.js backend TypeScript
6. Generates Prisma client
7. Copies frontend into backend/public
8. Generates application icons (ICO + PNG)
9. Compiles Electron main process TypeScript
10. Runs electron-builder to produce the installer

### 3.2 Output Files

After a successful build, find the installer in:
```
restaurant-pos\dist-electron\
├── Restaurant_POS_Setup_1.0.0.exe     ← Full NSIS installer (recommended)
└── Restaurant_POS_Portable_1.0.0.exe  ← Portable single-file executable
```

### 3.3 Manual Step-by-Step Build

If the batch script fails, run each step manually:

```cmd
:: Step 1 — Frontend
cd apps\frontend
npm install
npm run build

:: Step 2 — Backend
cd ..\backend
npm install
npm run build
npx prisma generate

:: Step 3 — Copy frontend to backend
xcopy /e /i /y "apps\frontend\dist\*" "apps\backend\public\"

:: Step 4 — Electron
cd ..\..\electron
npm install
npm install --save-dev sharp png-to-ico
node generate-icons.js
npx tsc --project tsconfig.json
npx electron-builder build --win --x64 --config electron-builder.yml
```

### 3.4 Custom Icons

Replace the SVG source before building:
```
electron\assets\icon.svg   ← Edit this file with your restaurant logo
```
Then run `node generate-icons.js` inside the `electron\` directory to regenerate
all ICO and PNG variants.

---

## 4. End-User Installation Guide

### 4.1 Step 1 — Install MySQL (if not already installed)

1. Download MySQL Installer from: https://dev.mysql.com/downloads/installer/
2. Run the installer and choose **"Server only"** or **"Developer Default"**
3. During setup:
   - Set root password (remember this — you'll need it)
   - Keep default port: **3306**
   - Enable **"Start MySQL Server at System Startup"**
4. Complete the installation

### 4.2 Step 2 — Run the Restaurant POS Installer

1. Double-click `Restaurant_POS_Setup_1.0.0.exe`
2. If Windows SmartScreen appears, click **"More info"** → **"Run anyway"**
   *(This appears because the installer is not code-signed with a paid certificate)*
3. Accept the UAC (User Account Control) prompt — admin rights are required
4. Follow the installation wizard:
   - **Welcome screen** → Click Next
   - **License Agreement** → Read and accept → Click Next
   - **Installation Directory** → Default: `C:\Program Files\Restaurant POS` → Click Next
   - **Start Menu Folder** → Default: `Restaurant POS` → Click Next
   - **Ready to Install** → Click Install
5. Wait for installation to complete (typically 1–3 minutes)
6. **"Launch Restaurant POS"** checkbox → Leave checked → Click Finish

### 4.3 Step 3 — First Launch

The application will:
1. Show a splash screen while initialising
2. Automatically create the database (`restaurant_pos`)
3. Run all database migrations
4. Seed the database with default data (admin user, sample menu, etc.)
5. Open the login screen

**Default Login Credentials:**
```
Email:    admin@restaurant.com
Password: Admin@123
```
> **Change the password immediately after first login via Settings → Profile**

---

## 5. First Launch & Database Setup

### 5.1 What Happens Automatically

On first launch, the Electron main process:

1. Creates `%APPDATA%\Restaurant POS\` directory structure:
   ```
   %APPDATA%\Restaurant POS\
   ├── app.env          ← Application configuration (auto-generated)
   ├── db-seeded.flag   ← Sentinel: prevents re-seeding on subsequent launches
   ├── logs\
   │   ├── electron.log ← Electron process log
   │   ├── error.log    ← Backend error log
   │   └── combined.log ← Backend combined log
   └── uploads\         ← User-uploaded images (logos, menu photos)
   ```

2. Generates secure random JWT secrets (stored in `app.env`)

3. Connects to MySQL and creates the `restaurant_pos` database if it doesn't exist

4. Runs `prisma migrate deploy` — applies all schema migrations

5. Runs the seed script — creates default restaurant, branch, admin user, and sample data

### 5.2 If MySQL is Not Running

The app shows an error dialog:
```
Cannot connect to MySQL at localhost:3306.
Please ensure MySQL is installed and running, then restart the application.
```

**Fix:**
1. Open Services (`Win + R` → `services.msc`)
2. Find **MySQL80** (or MySQL)
3. Right-click → **Start**
4. Restart Restaurant POS

### 5.3 Custom MySQL Credentials

If your MySQL uses a non-default password:

1. Open `%APPDATA%\Restaurant POS\app.env` in Notepad
2. Edit the `DATABASE_URL` line:
   ```
   DATABASE_URL=mysql://root:YOUR_PASSWORD@localhost:3306/restaurant_pos
   ```
3. Save the file
4. Restart Restaurant POS

---

## 6. Application Data & File Locations

| Location | Contents |
|----------|----------|
| `C:\Program Files\Restaurant POS\` | Application binaries (do not modify) |
| `%APPDATA%\Restaurant POS\` | User data — preserved across updates |
| `%APPDATA%\Restaurant POS\app.env` | Database URL, JWT secrets, config |
| `%APPDATA%\Restaurant POS\logs\` | Application logs |
| `%APPDATA%\Restaurant POS\uploads\` | Menu images, logos |
| `%APPDATA%\Restaurant POS\backups\` | Manual database backups |

> `%APPDATA%` expands to `C:\Users\YOUR_NAME\AppData\Roaming`

---

## 7. Database Configuration

### 7.1 Changing the Database Connection

**Method 1 — Edit app.env directly:**
1. Navigate to `%APPDATA%\Restaurant POS\`
2. Open `app.env` in Notepad
3. Edit `DATABASE_URL=mysql://user:password@host:port/database`
4. Restart the application

**Method 2 — From the application (if implemented in Settings):**
Settings → Database → Update Connection String → Restart

### 7.2 Database Backup

**Manual backup via MySQL Dump:**
```cmd
mysqldump -u root -p restaurant_pos > "%APPDATA%\Restaurant POS\backups\backup_%date%.sql"
```

**Restore from backup:**
```cmd
mysql -u root -p restaurant_pos < "%APPDATA%\Restaurant POS\backups\backup_DATE.sql"
```

### 7.3 Using a Remote MySQL Server

Edit `app.env`:
```
DATABASE_URL=mysql://username:password@192.168.1.100:3306/restaurant_pos
```
Ensure the remote MySQL server allows connections from this machine.

---

## 8. Updating the Application

1. Download the new installer (`Restaurant_POS_Setup_X.X.X.exe`)
2. Run it — it will automatically uninstall the old version and install the new one
3. Your data in `%APPDATA%\Restaurant POS\` is **never deleted** during updates
4. New database migrations run automatically on first launch of the new version

---

## 9. Uninstalling

**Method 1 — Windows Settings:**
1. Settings → Apps → Installed Apps
2. Search for "Restaurant POS"
3. Click → Uninstall

**Method 2 — Control Panel:**
1. Control Panel → Programs → Uninstall a program
2. Find "Restaurant POS" → Uninstall

**Method 3 — Start Menu:**
1. Start Menu → Restaurant POS folder
2. Right-click "Restaurant POS" → Uninstall

> **Note:** Uninstalling does NOT delete your data in `%APPDATA%\Restaurant POS\`.
> To completely remove all data, manually delete that folder after uninstalling.

---

## 10. Troubleshooting

### App won't start — "Backend did not start within 30 seconds"

**Cause:** MySQL is not running or port 5000 is in use.

**Fix:**
1. Start MySQL service (see Section 5.2)
2. Check if port 5000 is in use:
   ```cmd
   netstat -ano | findstr :5000
   ```
   If occupied, kill the process or change the port in `app.env` (`PORT=5001`)

### "Cannot connect to MySQL" error

**Fix:**
1. Verify MySQL is running: `sc query MySQL80`
2. Verify credentials in `%APPDATA%\Restaurant POS\app.env`
3. Test connection: `mysql -u root -p -h localhost`

### White screen / app loads but shows blank page

**Fix:**
1. Open logs: `%APPDATA%\Restaurant POS\logs\electron.log`
2. Look for errors after "Main window shown"
3. Common cause: backend crashed — check `combined.log`

### "Port 5000 is already in use"

**Fix:**
```cmd
:: Find what's using port 5000
netstat -ano | findstr :5000
:: Kill it (replace PID with the number shown)
taskkill /PID <PID> /F
```
Or change the port in `app.env`: `PORT=5001`

### Database migration failed

**Fix:**
1. Ensure MySQL is running
2. Ensure the user in DATABASE_URL has CREATE/ALTER privileges
3. Delete `%APPDATA%\Restaurant POS\db-seeded.flag` to force re-run
4. Check `%APPDATA%\Restaurant POS\logs\electron.log` for details

### Installer blocked by Windows SmartScreen

This happens because the installer is not signed with a commercial code-signing certificate.

**Fix:**
1. Click **"More info"** on the SmartScreen dialog
2. Click **"Run anyway"**

For production distribution, purchase an EV Code Signing Certificate from:
- DigiCert, Sectigo, or GlobalSign (~$300–500/year)
- Configure in `electron-builder.yml` under `win.certificateFile`

### Viewing Logs

```
%APPDATA%\Restaurant POS\logs\electron.log   ← Electron startup/crash log
%APPDATA%\Restaurant POS\logs\error.log      ← Backend errors only
%APPDATA%\Restaurant POS\logs\combined.log   ← All backend logs
```

---

## 11. Architecture Overview

```
Restaurant POS Desktop Application
│
├── Electron Main Process (electron/main.ts)
│   ├── Creates splash window
│   ├── Writes %APPDATA%\Restaurant POS\app.env
│   ├── Runs DB setup (migrate + seed)
│   ├── Spawns Node.js backend as child process
│   ├── Creates BrowserWindow → loads http://localhost:5000
│   └── Manages app lifecycle (tray, single-instance, quit)
│
├── Node.js Backend (apps/backend)
│   ├── Express HTTP server on port 5000
│   ├── Serves React frontend as static files (/public)
│   ├── REST API at /api/v1/*
│   ├── Socket.IO for real-time kitchen display
│   └── Prisma ORM → MySQL database
│
├── React Frontend (apps/frontend)
│   ├── Built by Vite → static HTML/JS/CSS
│   ├── Copied into backend/public during build
│   ├── Served by Express in production
│   └── All API calls go to same origin (localhost:5000)
│
└── MySQL Database
    ├── Runs as a Windows service (MySQL80)
    ├── Database: restaurant_pos
    └── Data persists independently of app updates
```

### Data Flow

```
User clicks button in React UI
  → Axios call to /api/v1/...
  → Express route handler
  → Prisma query
  → MySQL database
  → Response back to React
  → UI updates
```

### Print Flow

```
User clicks "Print Bill"
  → PrintModal opens with receipt preview
  → window.print() called
  → @media print CSS hides app shell
  → Only .print-only-receipt div is printed
  → System print dialog appears
  → Sent to thermal/A4 printer
```

---

*Restaurant POS v1.0.0 — Enterprise Billing & Management System*
*For support: support@restaurantpos.app*
