/**
 * Restaurant POS - Windows Auto-Start via Task Scheduler
 * This script is registered as a scheduled task to run at Windows startup.
 * It starts the backend server and opens the browser.
 */

const { spawn, execSync } = require('child_process');
const path = require('path');
const fs   = require('fs');
const http = require('http');

const INSTALL_DIR = path.dirname(__filename);
const BACKEND_DIR = path.join(INSTALL_DIR, 'backend');
const PORT        = 5000;
const LOG_FILE    = path.join(INSTALL_DIR, 'logs', 'service.log');

// Ensure logs dir
const logsDir = path.join(INSTALL_DIR, 'logs');
if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true });

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  fs.appendFileSync(LOG_FILE, line);
  process.stdout.write(line);
}

function isPortInUse(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://localhost:${port}/health`, (res) => {
      resolve(true);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(2000, () => { req.destroy(); resolve(false); });
  });
}

async function main() {
  log('Restaurant POS Service starting...');

  const alreadyRunning = await isPortInUse(PORT);
  if (alreadyRunning) {
    log(`Server already running on port ${PORT}`);
    return;
  }

  // Ensure required directories
  ['uploads/menu', 'uploads/logos', 'logs'].forEach(dir => {
    const full = path.join(BACKEND_DIR, dir);
    if (!fs.existsSync(full)) fs.mkdirSync(full, { recursive: true });
  });

  const serverScript = path.join(BACKEND_DIR, 'dist', 'server.js');
  if (!fs.existsSync(serverScript)) {
    log(`ERROR: server.js not found at ${serverScript}`);
    process.exit(1);
  }

  log(`Starting server: node ${serverScript}`);

  const child = spawn(process.execPath, [serverScript], {
    cwd: BACKEND_DIR,
    env: { ...process.env },
    detached: true,
    stdio: ['ignore',
      fs.openSync(path.join(logsDir, 'stdout.log'), 'a'),
      fs.openSync(path.join(logsDir, 'stderr.log'), 'a')
    ],
  });

  child.unref();
  log(`Server process started with PID ${child.pid}`);

  // Wait for server to be ready then open browser
  let attempts = 0;
  const maxAttempts = 30;
  const checkInterval = setInterval(async () => {
    attempts++;
    const ready = await isPortInUse(PORT);
    if (ready) {
      clearInterval(checkInterval);
      log(`Server ready on port ${PORT}`);
      // Open default browser
      try {
        execSync(`start http://localhost:${PORT}`, { shell: true });
      } catch (e) {
        log(`Could not open browser: ${e.message}`);
      }
    } else if (attempts >= maxAttempts) {
      clearInterval(checkInterval);
      log('Server did not start within 30 seconds.');
    }
  }, 1000);
}

main().catch(err => {
  log(`FATAL: ${err.message}`);
  process.exit(1);
});
