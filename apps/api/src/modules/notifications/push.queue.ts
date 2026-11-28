import { Queue, Worker, type ConnectionOptions, type Job } from 'bullmq';
import { cert, getApps, initializeApp, type App as FirebaseApp } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import type { HazardType, LatLng } from '@sme/shared-contracts';
import { env } from '../../config/env.js';

export const PUSH_QUEUE_NAME = 'fcm-notifications';

export interface RouteAssignedPushPayload {
  type: 'ROUTE_ASSIGNED';
  shopId: string;
  shipperId: string;
  routeId: string;
  stopCount: number;
  hasHazardFallback: boolean;
  tokens: string[];
}

export interface HazardAlertPushPayload {
  type: 'HAZARD_ALERT';
  shopId: string;
  hazardId: string;
  hazardType: HazardType;
  center: LatLng;
  tokens: string[];
}

export type PushJobPayload = RouteAssignedPushPayload | HazardAlertPushPayload;

export type PushJobEnqueuer = (payload: PushJobPayload) => Promise<void>;

let pushQueue: Queue<PushJobPayload> | null = null;
let pushWorker: Worker<PushJobPayload> | null = null;
let firebaseApp: FirebaseApp | null = null;

function parseBullMqConnection(): ConnectionOptions {
  const url = new URL(env.REDIS_URL);
  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : 6379,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    username: url.username ? decodeURIComponent(url.username) : undefined,
    db: url.pathname && url.pathname !== '/' ? Number(url.pathname.slice(1)) : 0,
    maxRetriesPerRequest: null,
  };
}

export function isFcmConfigured(): boolean {
  const projectId = env.FIREBASE_PROJECT_ID?.trim() ?? '';
  const clientEmail = env.FIREBASE_CLIENT_EMAIL?.trim() ?? '';
  const privateKey = env.FIREBASE_PRIVATE_KEY?.trim() ?? '';

  if (!projectId || !clientEmail || !privateKey) return false;
  if (
    projectId.startsWith('dev-') ||
    projectId.startsWith('change_me') ||
    privateKey.includes('dev_placeholder_key') ||
    privateKey.includes('change_me')
  ) {
    return false;
  }

  return privateKey.includes('BEGIN PRIVATE KEY');
}

function getOrInitFirebaseApp(): FirebaseApp | null {
  if (!isFcmConfigured()) return null;
  if (firebaseApp) return firebaseApp;

  const existing = getApps()[0];
  if (existing) {
    firebaseApp = existing;
    return firebaseApp;
  }

  firebaseApp = initializeApp({
    credential: cert({
      projectId: env.FIREBASE_PROJECT_ID!,
      clientEmail: env.FIREBASE_CLIENT_EMAIL!,
      privateKey: env.FIREBASE_PRIVATE_KEY!.replace(/\\n/g, '\n'),
    }),
  });
  return firebaseApp;
}

function buildNotificationMessage(payload: PushJobPayload): {
  title: string;
  body: string;
  data: Record<string, string>;
} {
  if (payload.type === 'ROUTE_ASSIGNED') {
    return {
      title: 'Chuyến giao mới đã được phân công',
      body: payload.hasHazardFallback
        ? `Bạn có ${payload.stopCount} điểm giao (lưu ý: tuyến có thể đi qua vùng ngập/kẹt).`
        : `Bạn có ${payload.stopCount} điểm giao mới. Mở app để bắt đầu ca giao.`,
      data: {
        type: payload.type,
        routeId: payload.routeId,
        hasHazardFallback: String(payload.hasHazardFallback),
      },
    };
  }

  return {
    title: 'Cảnh báo vùng ngập / kẹt xe mới',
    body: `Đồng nghiệp vừa báo ${payload.hazardType} trên khu vực giao hàng.`,
    data: {
      type: payload.type,
      hazardId: payload.hazardId,
      hazardType: payload.hazardType,
      lat: String(payload.center.lat),
      lng: String(payload.center.lng),
    },
  };
}

export async function processPushJob(
  payload: PushJobPayload,
): Promise<{ sent: number; skipped: boolean }> {
  const validTokens = payload.tokens.filter((t) => t.trim().length > 0);
  if (validTokens.length === 0) {
    return { sent: 0, skipped: true };
  }

  const fbApp = getOrInitFirebaseApp();
  if (!fbApp) {
    // Graceful no-op when FCM credentials are not configured (dev/test environments)
    return { sent: 0, skipped: true };
  }

  const msg = buildNotificationMessage(payload);
  const response = await getMessaging(fbApp).sendEachForMulticast({
    tokens: validTokens,
    notification: {
      title: msg.title,
      body: msg.body,
    },
    data: msg.data,
  });

  return { sent: response.successCount, skipped: false };
}

export function getPushQueue(): Queue<PushJobPayload> {
  if (!pushQueue) {
    pushQueue = new Queue<PushJobPayload>(PUSH_QUEUE_NAME, {
      connection: parseBullMqConnection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
        removeOnComplete: 100,
        removeOnFail: 200,
      },
    });
  }
  return pushQueue;
}

export async function enqueuePushJob(payload: PushJobPayload): Promise<void> {
  const queue = getPushQueue();
  await queue.add(payload.type, payload);
}

export function startPushWorker(): Worker<PushJobPayload> {
  if (!pushWorker) {
    pushWorker = new Worker<PushJobPayload>(
      PUSH_QUEUE_NAME,
      async (job: Job<PushJobPayload>) => {
        return processPushJob(job.data);
      },
      {
        connection: parseBullMqConnection(),
        concurrency: 5,
      },
    );
  }
  return pushWorker;
}

export async function closePushQueue(): Promise<void> {
  if (pushWorker) {
    await pushWorker.close();
    pushWorker = null;
  }
  if (pushQueue) {
    await pushQueue.close();
    pushQueue = null;
  }
}
