// ── Electron-aware env loading ────────────────────────────────────────────
// When running inside Electron, DOTENV_CONFIG_PATH points to the user-data
// .env file written by the main process. Fall back to the local .env in dev.
// This MUST be the very first thing that runs — before env.ts is imported.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const dotenvLib = require('dotenv') as typeof import('dotenv');
const _envPath = process.env.DOTENV_CONFIG_PATH;
if (_envPath) {
  dotenvLib.config({ path: _envPath });
} else {
  dotenvLib.config();
}

import 'express-async-errors';
import express from 'express';
import http from 'http';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import path from 'path';
import fs from 'fs';
import { Server } from 'socket.io';

import { env } from './config/env';
import { logger } from './utils/logger';
import { errorHandler } from './middleware/errorHandler';
import { rateLimiter } from './middleware/rateLimiter';
import { setupSwagger } from './config/swagger';
import { setupSocketIO } from './sockets';
import { router } from './router';

const app = express();
const httpServer = http.createServer(app);

// ── Socket.IO ──────────────────────────────────────────────────────────────
const allowedOrigins = env.NODE_ENV === 'production'
  ? ['http://localhost:5000', 'http://127.0.0.1:5000', `http://localhost:${env.PORT}`]
  : [env.FRONTEND_URL, 'http://localhost:5173'];

const io = new Server(httpServer, {
  cors: { origin: allowedOrigins, credentials: true },
});
setupSocketIO(io);

// ── Security ───────────────────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: env.NODE_ENV === 'production' ? false : undefined,
}));
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(rateLimiter);

// ── Request parsing ────────────────────────────────────────────────────────
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

if (env.NODE_ENV !== 'production') {
  app.use(morgan('combined', { stream: { write: (msg) => logger.http(msg.trim()) } }));
} else {
  app.use(morgan('tiny', { stream: { write: (msg) => logger.http(msg.trim()) } }));
}

// ── Static uploads ─────────────────────────────────────────────────────────
// In Electron production, UPLOAD_DIR is set to %APPDATA%\Restaurant POS\uploads
const uploadsDir = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

// ── API Documentation (dev only) ───────────────────────────────────────────
if (env.NODE_ENV !== 'production') {
  setupSwagger(app);
}

// ── API Routes ─────────────────────────────────────────────────────────────
app.use('/api/v1', router);

// ── Health check ───────────────────────────────────────────────────────────
app.get('/health',     (_req, res) => res.json({ status: 'ok', version: '1.0.0', timestamp: new Date().toISOString() }));
app.get('/api/health', (_req, res) => res.json({ status: 'ok', version: '1.0.0', timestamp: new Date().toISOString() }));

// ── Serve React frontend in production ─────────────────────────────────────
if (env.NODE_ENV === 'production') {
  const publicDir = path.resolve(process.cwd(), 'public');
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir));
    // All non-API routes → React app
    app.get('*', (req, res) => {
      if (!req.path.startsWith('/api') && !req.path.startsWith('/uploads')) {
        res.sendFile(path.join(publicDir, 'index.html'));
      }
    });
  }
}

// ── Error handler (must be last) ───────────────────────────────────────────
app.use(errorHandler);

// ── Start server ───────────────────────────────────────────────────────────
httpServer.listen(env.PORT, '0.0.0.0', () => {
  logger.info(`🚀 Restaurant POS Server running on port ${env.PORT} [${env.NODE_ENV}]`);
  if (env.NODE_ENV === 'production') {
    logger.info(`🌐 Open in browser: http://localhost:${env.PORT}`);
  }
});

httpServer.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    logger.error(`❌ Port ${env.PORT} is already in use.`);
    process.exit(1);
  } else {
    throw err;
  }
});

export { app, io };
