import winston from 'winston';
import path from 'path';
import { env } from '../config/env';

const { combine, timestamp, errors, json, colorize, simple } = winston.format;

const transports: winston.transport[] = [
  new winston.transports.File({
    filename: path.join(env.LOG_DIR, 'error.log'),
    level: 'error',
    maxsize: 10485760, // 10MB
    maxFiles: 5,
  }),
  new winston.transports.File({
    filename: path.join(env.LOG_DIR, 'combined.log'),
    maxsize: 10485760,
    maxFiles: 10,
  }),
];

if (env.NODE_ENV !== 'production') {
  transports.push(new winston.transports.Console({ format: combine(colorize(), simple()) }));
}

export const logger = winston.createLogger({
  level: env.LOG_LEVEL,
  format: combine(timestamp(), errors({ stack: true }), json()),
  transports,
});
