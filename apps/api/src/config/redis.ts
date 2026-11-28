import { Redis } from 'ioredis';
import { env } from './env.js';

export const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
  lazyConnect: true,
});

export function refreshTokenKey(userId: string, tokenId: string): string {
  return `refresh_token:${userId}:${tokenId}`;
}

export function revokedUserKey(userId: string): string {
  return `revoked_user:${userId}`;
}

/**
 * Converts JWT-style duration strings (`15m`, `30d`, `2h`, `45s`, `900`) into positive integer seconds.
 */
export function parseDurationToSeconds(duration: string): number {
  const trimmed = duration.trim();
  if (/^\d+$/.test(trimmed)) {
    const secs = Number(trimmed);
    if (secs > 0) return secs;
  }

  const match = /^(\d+)\s*([smhd])$/i.exec(trimmed);
  if (!match) {
    throw new Error(`Unsupported duration format: "${duration}"`);
  }

  const amount = Number(match[1]);
  const unit = match[2]!.toLowerCase();
  const multipliers: Record<string, number> = {
    s: 1,
    m: 60,
    h: 3600,
    d: 86400,
  };

  return amount * multipliers[unit]!;
}

/**
 * Safely deletes all keys matching a pattern using cursor-based SCAN (never blocks Redis with KEYS).
 */
export async function deleteKeysByPattern(pattern: string): Promise<number> {
  let cursor = '0';
  let deleted = 0;

  do {
    const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
    cursor = nextCursor;
    if (keys.length > 0) {
      deleted += await redis.del(...keys);
    }
  } while (cursor !== '0');

  return deleted;
}

export async function closeRedis(): Promise<void> {
  if (redis.status === 'ready' || redis.status === 'connecting' || redis.status === 'connect') {
    await redis.quit();
  } else {
    redis.disconnect();
  }
}
