import { buildApp } from './app.js';
import { closeDb } from './config/db.js';
import { env } from './config/env.js';
import { closeRedis, redis } from './config/redis.js';
import { closePushQueue, startPushWorker } from './modules/notifications/push.queue.js';

async function start(): Promise<void> {
  await redis.connect();
  startPushWorker();
  const app = await buildApp();

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'Shutting down server gracefully...');
    try {
      await app.close();
      await closePushQueue();
      await closeRedis();
      await closeDb();
      process.exit(0);
    } catch (err) {
      app.log.error({ err }, 'Error during graceful shutdown');
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ host: env.HOST, port: env.PORT });
}

void start();
