/**
 * Database Setup — runs on every app launch before the backend starts.
 *
 * Strategy:
 *   1. Parse DATABASE_URL from the env file.
 *   2. Run `prisma migrate deploy` (idempotent — safe to run every time).
 *   3. On first launch (sentinel file absent), run the seed script.
 *   4. Write a sentinel file so seed never runs again.
 *
 * All operations are synchronous-style via execFileSync so the main
 * process can await them before spawning the backend.
 */

import { execFileSync, execSync } from 'child_process';
import path from 'path';
import fs from 'fs';

const SENTINEL_FILE = 'db-seeded.flag';

export async function runDatabaseSetup(
  backendDist: string,
  envFilePath: string,
  logsPath: string,
  log: (msg: string) => void
): Promise<void> {
  log('=== Database Setup Start ===');

  // ── 1. Parse env file ──────────────────────────────────────────────────────
  const envVars = parseEnvFile(envFilePath);
  const dbUrl = envVars['DATABASE_URL'];

  if (!dbUrl) {
    throw new Error('DATABASE_URL is not set in the env file. Cannot run database setup.');
  }

  log(`Database URL: ${maskPassword(dbUrl)}`);

  // ── 2. Verify MySQL is reachable ───────────────────────────────────────────
  await waitForMySQL(dbUrl, log);

  // ── 3. Locate prisma binary ────────────────────────────────────────────────
  const prismaBin = findPrismaBinary(backendDist);
  log(`Prisma binary: ${prismaBin}`);

  const schemaPath = path.join(backendDist, 'prisma', 'schema.prisma');
  if (!fs.existsSync(schemaPath)) {
    throw new Error(`Prisma schema not found at: ${schemaPath}`);
  }

  // ── 4. Run migrations (idempotent) ─────────────────────────────────────────
  log('Running prisma migrate deploy…');
  try {
    execFileSync(prismaBin, ['migrate', 'deploy', '--schema', schemaPath], {
      cwd: backendDist,
      env: { ...process.env, DATABASE_URL: dbUrl, NODE_ENV: 'production' },
      stdio: 'pipe',
      timeout: 60_000,
    });
    log('Migrations applied successfully');
  } catch (err: any) {
    const output = (err.stdout?.toString() || '') + (err.stderr?.toString() || '');
    log(`Migration error output: ${output}`);
    // If migrations fail because DB doesn't exist yet, create it
    if (output.includes("Unknown database") || output.includes("doesn't exist")) {
      log('Database does not exist — creating it…');
      await createDatabase(dbUrl, log);
      // Retry migration
      execFileSync(prismaBin, ['migrate', 'deploy', '--schema', schemaPath], {
        cwd: backendDist,
        env: { ...process.env, DATABASE_URL: dbUrl, NODE_ENV: 'production' },
        stdio: 'pipe',
        timeout: 60_000,
      });
      log('Migrations applied after DB creation');
    } else {
      throw new Error(`Prisma migrate failed: ${output.slice(0, 500)}`);
    }
  }

  // ── 5. Seed on first launch ────────────────────────────────────────────────
  const sentinelPath = path.join(path.dirname(envFilePath), SENTINEL_FILE);
  if (!fs.existsSync(sentinelPath)) {
    log('First launch detected — running database seed…');
    try {
      const seedScript = path.join(backendDist, 'dist', 'prisma', 'seed.js');
      const nodeExe = process.execPath;

      if (fs.existsSync(seedScript)) {
        execFileSync(nodeExe, [seedScript], {
          cwd: backendDist,
          env: { ...process.env, DATABASE_URL: dbUrl, NODE_ENV: 'production' },
          stdio: 'pipe',
          timeout: 120_000,
        });
        log('Database seeded successfully');
      } else {
        log(`Seed script not found at ${seedScript} — skipping seed`);
      }

      // Write sentinel regardless so we don't retry on next launch
      fs.writeFileSync(sentinelPath, new Date().toISOString(), 'utf8');
    } catch (err: any) {
      const output = (err.stdout?.toString() || '') + (err.stderr?.toString() || '');
      log(`Seed warning (non-fatal): ${output.slice(0, 500)}`);
      // Seed failure is non-fatal — app can still run, admin can seed manually
      fs.writeFileSync(sentinelPath, `FAILED:${new Date().toISOString()}`, 'utf8');
    }
  } else {
    log('Database already seeded — skipping');
  }

  log('=== Database Setup Complete ===');
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function parseEnvFile(filePath: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!fs.existsSync(filePath)) return result;
  fs.readFileSync(filePath, 'utf8').split('\n').forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const idx = trimmed.indexOf('=');
    if (idx === -1) return;
    const key = trimmed.slice(0, idx).trim();
    const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
    result[key] = val;
  });
  return result;
}

function maskPassword(url: string): string {
  return url.replace(/:([^@/]+)@/, ':****@');
}

function findPrismaBinary(backendDist: string): string {
  const candidates = [
    path.join(backendDist, 'node_modules', '.bin', 'prisma.cmd'),
    path.join(backendDist, 'node_modules', '.bin', 'prisma'),
    path.join(backendDist, '..', '..', 'node_modules', '.bin', 'prisma.cmd'),
    path.join(backendDist, '..', '..', 'node_modules', '.bin', 'prisma'),
    'prisma', // system PATH fallback
  ];
  for (const c of candidates) {
    if (c === 'prisma') return c; // fallback
    if (fs.existsSync(c)) return c;
  }
  return 'prisma';
}

async function waitForMySQL(dbUrl: string, log: (m: string) => void): Promise<void> {
  // Parse host and port from mysql://user:pass@host:port/db
  const match = dbUrl.match(/@([^:/]+):?(\d+)?\//) ;
  const host = match?.[1] || 'localhost';
  const port = parseInt(match?.[2] || '3306', 10);

  log(`Waiting for MySQL at ${host}:${port}…`);

  const net = await import('net');
  const deadline = Date.now() + 20_000;

  while (Date.now() < deadline) {
    const ok = await new Promise<boolean>(resolve => {
      const sock = net.createConnection({ host, port });
      sock.once('connect', () => { sock.destroy(); resolve(true); });
      sock.once('error', () => { sock.destroy(); resolve(false); });
      sock.setTimeout(1000, () => { sock.destroy(); resolve(false); });
    });
    if (ok) { log('MySQL is reachable'); return; }
    await sleep(1000);
  }

  throw new Error(
    `Cannot connect to MySQL at ${host}:${port}.\n` +
    'Please ensure MySQL is installed and running, then restart the application.'
  );
}

async function createDatabase(dbUrl: string, log: (m: string) => void): Promise<void> {
  // Extract components from mysql://user:pass@host:port/dbname
  const match = dbUrl.match(/mysql:\/\/([^:]+):([^@]*)@([^:/]+):?(\d+)?\/(.+)/);
  if (!match) throw new Error('Cannot parse DATABASE_URL to create database');

  const [, user, pass, host, portStr, dbName] = match;
  const port = portStr || '3306';

  log(`Creating database '${dbName}' on ${host}:${port}…`);

  // Use mysql CLI if available, otherwise try mysqladmin
  const createCmd = pass
    ? `mysql -h ${host} -P ${port} -u ${user} -p${pass} -e "CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"`
    : `mysql -h ${host} -P ${port} -u ${user} -e "CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"`;

  try {
    execSync(createCmd, { stdio: 'pipe', timeout: 15_000 });
    log(`Database '${dbName}' created`);
  } catch (err: any) {
    throw new Error(
      `Failed to create database '${dbName}'. ` +
      `Please create it manually: CREATE DATABASE \`${dbName}\` CHARACTER SET utf8mb4;\n` +
      `Error: ${err.message}`
    );
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
