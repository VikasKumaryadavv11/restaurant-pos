import Redis from 'ioredis';
import { env } from './env';
import { logger } from '../utils/logger';

let redisAvailable = false;

export const redis = new Redis(env.REDIS_URL, {
  retryStrategy: (times) => {
    if (times > 3) {
      redisAvailable = false;
      return null; // stop retrying, prevents spam
    }
    return Math.min(times * 200, 2000);
  },
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
  lazyConnect: true,
});

redis.on('connect', () => {
  redisAvailable = true;
  logger.info('✅ Redis connected');
});

redis.on('error', (err) => {
  if (redisAvailable || err.message?.includes('ECONNREFUSED')) {
    redisAvailable = false;
    logger.warn('Redis unavailable — caching disabled, falling back to no-cache mode');
  }
});

// Attempt initial connection without blocking startup
redis.connect().catch(() => {
  logger.warn('Redis not reachable on startup — continuing without cache');
});

export const cache = {
  get: async <T>(key: string): Promise<T | null> => {
    if (!redisAvailable) return null;
    try {
      const data = await redis.get(key);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  },
  set: async (key: string, value: unknown, ttlSeconds = 300): Promise<void> => {
    if (!redisAvailable) return;
    try {
      await redis.setex(key, ttlSeconds, JSON.stringify(value));
    } catch {
      // silently skip cache write
    }
  },
  del: async (...keys: string[]): Promise<void> => {
    if (!redisAvailable || !keys.length) return;
    try {
      await redis.del(...keys);
    } catch {
      // silently skip
    }
  },
  invalidatePattern: async (pattern: string): Promise<void> => {
    if (!redisAvailable) return;
    try {
      const keys = await redis.keys(pattern);
      if (keys.length) await redis.del(...keys);
    } catch {
      // silently skip
    }
  },
};
