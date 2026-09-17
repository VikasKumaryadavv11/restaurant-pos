/// <reference types="electron" />
/**
 * Electron Main Process — Restaurant POS
 * Responsibilities:
 *   1. Run first-launch DB setup (migrate + seed)
 *   2. Spawn the Express/Node backend as a child process
 *   3. Create the BrowserWindow and load the frontend
 *   4. Handle app lifecycle (quit, update, crash recovery)
 */

import {
  app,
  BrowserWindow,
  shell,
  dialog,
  ipcMain,
  IpcMainInvokeEvent,
  Menu,
  Tray,
  nativeImage,
  WebContents,
  Event as ElectronEvent,
} from 'electron';
import { spawn, ChildProcess } from 'child_process';
import path from 'path';
import fs from 'fs';
import http from 'http';
import { runDatabaseSetup } from './dbSetup';

// ── Constants ─────────────────────────────────────────────────────────────────

const BACKEND_PORT = 5000;
const BACKEND_URL  = `http://localhost:${BACKEND_PORT}`;
const IS_DEV       = process.env.NODE_ENV === 'development';
const IS_PACKAGED  = app.isPackaged;

// In packaged app, resources live in process.resourcesPath
// In dev, they live relative to this file
// process.resourcesPath is injected by Electron at runtime; cast via any for TS
const RESOURCES_PATH = IS_PACKAGED
  ? (process as NodeJS.Process & { resourcesPath: string }).resourcesPath
  : path.join(__dirname, '..', 'resources');

const BACKEND_DIST = IS_PACKAGED
  ? path.join(RESOURCES_PATH, 'backend')
  : path.join(__dirname, '..', 'apps', 'backend');

const FRONTEND_DIST = IS_PACKAGED
  ? path.join(RESOURCES_PATH, 'frontend')
  : null; // dev uses Vite dev server

// User-data paths (survive updates, never deleted by uninstaller)
const USER_DATA_PATH = app.getPath('userData'); // %APPDATA%\Restaurant POS
const LOGS_PATH      = path.join(USER_DATA_PATH, 'logs');
const UPLOADS_PATH   = path.join(USER_DATA_PATH, 'uploads');
const ENV_FILE_PATH  = path.join(USER_DATA_PATH, 'app.env');

// ── State ─────────────────────────────────────────────────────────────────────

let mainWindow:    BrowserWindow | null = null;
let splashWindow:  BrowserWindow | null = null;
let backendProcess: ChildProcess | null = null;
let tray:          Tray | null = null;
let backendReady   = false;

// ── Logging ───────────────────────────────────────────────────────────────────

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function log(msg: string) {
  ensureDir(LOGS_PATH);
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  fs.appendFileSync(path.join(LOGS_PATH, 'electron.log'), line);
  if (IS_DEV) process.stdout.write(line);
}

// ── Environment file ──────────────────────────────────────────────────────────

/**
 * Write a production .env into userData on first launch.
 * On subsequent launches the file already exists — we only update
 * fields that must be dynamic (paths).
 */
function ensureEnvFile() {
  ensureDir(USER_DATA_PATH);
  ensureDir(LOGS_PATH);
  ensureDir(UPLOADS_PATH);

  // Read existing env or start fresh
  let existing: Record<string, string> = {};
  if (fs.existsSync(ENV_FILE_PATH)) {
    fs.readFileSync(ENV_FILE_PATH, 'utf8')
      .split('\n')
      .forEach(line => {
        const [k, ...v] = line.split('=');
        if (k && k.trim()) existing[k.trim()] = v.join('=').trim();
      });
  }

  // Generate secrets once, persist forever
  const jwtSecret = existing['JWT_SECRET'] || generateSecret(48);
  const jwtRefresh = existing['JWT_REFRESH_SECRET'] || generateSecret(48);

  // MySQL connection — user may have customised this
  const dbUrl = existing['DATABASE_URL'] || 'mysql://root:@localhost:3306/restaurant_pos';

  const envContent = [
    `NODE_ENV=production`,
    `PORT=${BACKEND_PORT}`,
    `APP_NAME=Restaurant POS`,
    `APP_URL=${BACKEND_URL}`,
    `FRONTEND_URL=${BACKEND_URL}`,
    `DATABASE_URL=${dbUrl}`,
    `JWT_SECRET=${jwtSecret}`,
    `JWT_EXPIRES_IN=15m`,
    `JWT_REFRESH_SECRET=${jwtRefresh}`,
    `JWT_REFRESH_EXPIRES_IN=7d`,
    `UPLOAD_DIR=${UPLOADS_PATH.replace(/\\/g, '/')}`,
    `MAX_FILE_SIZE=5242880`,
    `RATE_LIMIT_WINDOW_MS=900000`,
    `RATE_LIMIT_MAX=200`,
    `LOG_LEVEL=warn`,
    `LOG_DIR=${LOGS_PATH.replace(/\\/g, '/')}`,
  ].join('\n');

  fs.writeFileSync(ENV_FILE_PATH, envContent, 'utf8');
  log(`Env file written to ${ENV_FILE_PATH}`);
}

function generateSecret(len: number): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  let result = '';
  for (let i = 0; i < len; i++) result += chars[Math.floor(Math.random() * chars.length)];
  return result;
}

// ── Splash Window ─────────────────────────────────────────────────────────────

function createSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 480,
    height: 300,
    frame: false,
    transparent: true,
    resizable: false,
    center: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    webPreferences: { nodeIntegration: false, contextIsolation: true },
  });

  const splashHtml = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body {
    width:480px; height:300px;
    background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
    display:flex; flex-direction:column; align-items:center; justify-content:center;
    font-family: 'Segoe UI', system-ui, sans-serif;
    color:#fff; border-radius:16px; overflow:hidden;
    -webkit-app-region: drag;
  }
  .logo { font-size:48px; margin-bottom:12px; }
  h1 { font-size:22px; font-weight:700; letter-spacing:1px; margin-bottom:4px; }
  p  { font-size:13px; color:rgba(255,255,255,0.6); margin-bottom:28px; }
  .bar-wrap { width:280px; height:4px; background:rgba(255,255,255,0.15); border-radius:4px; overflow:hidden; }
  .bar { height:100%; width:0%; background:linear-gradient(90deg,#e94560,#f5a623); border-radius:4px;
         animation: load 3s ease-in-out forwards; }
  @keyframes load { 0%{width:0%} 40%{width:55%} 70%{width:75%} 90%{width:90%} 100%{width:95%} }
  .status { margin-top:14px; font-size:12px; color:rgba(255,255,255,0.5); }
</style>
</head>
<body>
  <div class="logo">🍽️</div>
  <h1>Restaurant POS</h1>
  <p>Enterprise Billing & Management System</p>
  <div class="bar-wrap"><div class="bar"></div></div>
  <div class="status" id="s">Initialising services…</div>
  <script>
    const msgs = ['Connecting to database…','Starting backend server…','Loading application…'];
    let i=0;
    setInterval(()=>{ if(i<msgs.length) document.getElementById('s').textContent=msgs[i++]; },900);
  </script>
</body>
</html>`;

  const tmpHtml = path.join(app.getPath('temp'), 'pos-splash.html');
  fs.writeFileSync(tmpHtml, splashHtml);
  splashWindow.loadFile(tmpHtml);
  splashWindow.on('closed', () => { splashWindow = null; });
}

// ── Main Window ───────────────────────────────────────────────────────────────

function createMainWindow() {
  const iconPath = path.join(RESOURCES_PATH, 'icons', 'icon.png');

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    center: true,
    title: 'Restaurant POS',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  // Remove default menu bar in production
  if (IS_PACKAGED) {
    Menu.setApplicationMenu(null);
  } else {
    // Keep dev tools accessible in development
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }

  // Open external links in the OS browser, not in Electron
  mainWindow.webContents.setWindowOpenHandler(({ url }: { url: string }) => {
    if (url.startsWith('http')) shell.openExternal(url);
    return { action: 'deny' as const };
  });

  mainWindow.once('ready-to-show', () => {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
    }
    mainWindow!.show();
    mainWindow!.focus();
    log('Main window shown');
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
    stopBackend();
    app.quit();
  });

  // Intercept navigation away from our app
  mainWindow.webContents.on('will-navigate', (event: ElectronEvent, url: string) => {
    if (!url.startsWith(BACKEND_URL) && !url.startsWith('file://')) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  return mainWindow;
}

// ── System Tray ───────────────────────────────────────────────────────────────

function createTray() {
  const iconPath = path.join(RESOURCES_PATH, 'icons', 'tray.png');
  const trayIcon = fs.existsSync(iconPath)
    ? nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 })
    : nativeImage.createEmpty();

  tray = new Tray(trayIcon);
  tray.setToolTip('Restaurant POS');

  const menu = Menu.buildFromTemplate([
    { label: 'Open Restaurant POS', click: () => { mainWindow?.show(); mainWindow?.focus(); } },
    { type: 'separator' },
    { label: 'Quit', click: () => { app.quit(); } },
  ]);

  tray.setContextMenu(menu);
  tray.on('double-click', () => { mainWindow?.show(); mainWindow?.focus(); });
}

// ── Backend Process ───────────────────────────────────────────────────────────

function startBackend(): Promise<void> {
  return new Promise((resolve, reject) => {
    const serverJs = path.join(BACKEND_DIST, 'dist', 'server.js');

    if (!fs.existsSync(serverJs)) {
      const msg = `Backend not found at: ${serverJs}`;
      log(`ERROR: ${msg}`);
      reject(new Error(msg));
      return;
    }

    // Determine node executable
    const nodeExe = IS_PACKAGED
      ? path.join(RESOURCES_PATH, 'node', 'node.exe')
      : process.execPath; // use system node in dev

    const nodeToUse = (IS_PACKAGED && fs.existsSync(nodeExe)) ? nodeExe : 'node';

    log(`Starting backend: ${nodeToUse} ${serverJs}`);

    backendProcess = spawn(nodeToUse, [serverJs], {
      cwd: BACKEND_DIST,
      env: {
        ...process.env,
        NODE_ENV: 'production',
        // Load our persisted env file
        DOTENV_CONFIG_PATH: ENV_FILE_PATH,
        // Override critical vars directly so they take effect even if dotenv
        // hasn't loaded yet (server.ts calls dotenv.config() internally)
        PORT: String(BACKEND_PORT),
        LOG_DIR: LOGS_PATH,
        UPLOAD_DIR: UPLOADS_PATH,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    backendProcess.stdout?.on('data', (data: Buffer) => {
      const msg = data.toString().trim();
      log(`[backend] ${msg}`);
      if (msg.includes('running on port') || msg.includes('Server running')) {
        backendReady = true;
        resolve();
      }
    });

    backendProcess.stderr?.on('data', (data: Buffer) => {
      log(`[backend:err] ${data.toString().trim()}`);
    });

    backendProcess.on('error', (err) => {
      log(`Backend spawn error: ${err.message}`);
      reject(err);
    });

    backendProcess.on('exit', (code, signal) => {
      log(`Backend exited — code=${code} signal=${signal}`);
      backendReady = false;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('backend-crashed', { code, signal });
      }
    });

    // Timeout fallback — poll the health endpoint
    const deadline = Date.now() + 30_000;
    const poll = setInterval(() => {
      if (backendReady) { clearInterval(poll); return; }
      if (Date.now() > deadline) {
        clearInterval(poll);
        reject(new Error('Backend did not start within 30 seconds'));
        return;
      }
      http.get(`${BACKEND_URL}/health`, (res) => {
        if (res.statusCode === 200) {
          backendReady = true;
          clearInterval(poll);
          resolve();
        }
      }).on('error', () => { /* still starting */ });
    }, 1000);
  });
}

function stopBackend() {
  if (backendProcess && !backendProcess.killed) {
    log('Stopping backend process…');
    backendProcess.kill('SIGTERM');
    backendProcess = null;
  }
}

// ── IPC Handlers ──────────────────────────────────────────────────────────────

function registerIpcHandlers() {
  // Renderer can ask for app version
  ipcMain.handle('get-app-version', () => app.getVersion());

  // Renderer can ask for userData path (for showing log location in UI)
  ipcMain.handle('get-user-data-path', () => USER_DATA_PATH);

  // Open logs folder in Explorer
  ipcMain.handle('open-logs-folder', () => shell.openPath(LOGS_PATH));

  // Graceful restart
  ipcMain.handle('restart-app', () => {
    app.relaunch();
    app.exit(0);
  });

  // DB connection string update (from settings page)
  ipcMain.handle('update-db-url', (_event: IpcMainInvokeEvent, dbUrl: string) => {
    try {
      let content = fs.readFileSync(ENV_FILE_PATH, 'utf8');
      content = content.replace(/^DATABASE_URL=.*/m, `DATABASE_URL=${dbUrl}`);
      fs.writeFileSync(ENV_FILE_PATH, content, 'utf8');
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  });
}

// ── App Lifecycle ─────────────────────────────────────────────────────────────

app.whenReady().then(async () => {
  log(`=== Restaurant POS starting (v${app.getVersion()}) ===`);
  log(`userData: ${USER_DATA_PATH}`);
  log(`resourcesPath: ${RESOURCES_PATH}`);

  // Prevent multiple instances
  const gotLock = app.requestSingleInstanceLock();
  if (!gotLock) {
    log('Another instance is already running — quitting');
    app.quit();
    return;
  }

  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  registerIpcHandlers();
  createSplashWindow();

  try {
    // Step 1: Write/update env file
    ensureEnvFile();

    // Step 2: Run DB migrations + seed on first launch
    await runDatabaseSetup(BACKEND_DIST, ENV_FILE_PATH, LOGS_PATH, log);

    // Step 3: Start Express backend
    await startBackend();

    // Step 4: Create main window and load app
    const win = createMainWindow();
    createTray();

    if (IS_PACKAGED) {
      win.loadURL(BACKEND_URL);
    } else {
      // Dev: load Vite dev server
      win.loadURL('http://localhost:5173');
    }

  } catch (err: any) {
    log(`FATAL: ${err.message}`);
    if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();

    const choice = dialog.showMessageBoxSync({
      type: 'error',
      title: 'Restaurant POS — Startup Error',
      message: 'The application failed to start.',
      detail: [
        err.message,
        '',
        'Common causes:',
        '• MySQL is not running',
        '• Wrong database credentials',
        '• Port 5000 is already in use',
        '',
        `Log file: ${path.join(LOGS_PATH, 'electron.log')}`,
      ].join('\n'),
      buttons: ['Open Logs Folder', 'Quit'],
      defaultId: 1,
    });

    if (choice === 0) shell.openPath(LOGS_PATH);
    app.quit();
  }
});

app.on('window-all-closed', () => {
  stopBackend();
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  stopBackend();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createMainWindow();
  }
});

// Prevent navigation to arbitrary URLs
app.on('web-contents-created', (_event: ElectronEvent, contents: WebContents) => {
  contents.on('will-navigate', (event: ElectronEvent, url: string) => {
    const allowed = [BACKEND_URL, 'http://localhost:5173', 'file://'];
    if (!allowed.some((a: string) => url.startsWith(a))) {
      event.preventDefault();
    }
  });
});
