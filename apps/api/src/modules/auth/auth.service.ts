import crypto from 'node:crypto';
import argon2 from 'argon2';
import type { FastifyInstance } from 'fastify';
import { ErrorCode, Role, ShopStatus } from '@sme/shared-contracts';
import { AppError } from '../../common/errors.js';
import { withSystemTx } from '../../config/db.js';
import { env } from '../../config/env.js';
import {
  parseDurationToSeconds,
  redis,
  refreshTokenKey,
  revokedUserKey,
} from '../../config/redis.js';
import type { AccessTokenPayload, RefreshTokenPayload } from '../../plugins/auth.plugin.js';

interface AuthLookupRow {
  id: string;
  shop_id: string | null;
  role: Role;
  full_name: string;
  phone: string;
  password_hash: string;
  is_active: boolean;
  shop_status: string | null;
}

export interface LoginResult {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    role: Role;
    shopId: string | null;
    fullName: string;
  };
}

export interface RefreshResult {
  accessToken: string;
  refreshToken: string;
}

async function issueTokenPair(
  app: FastifyInstance,
  user: { id: string; role: Role; shopId: string | null },
): Promise<{ accessToken: string; refreshToken: string }> {
  const jti = crypto.randomUUID();

  const accessPayload: AccessTokenPayload = {
    sub: user.id,
    role: user.role,
    shopId: user.shopId,
    type: 'access',
  };

  const refreshPayload: RefreshTokenPayload = {
    sub: user.id,
    role: user.role,
    shopId: user.shopId,
    jti,
    type: 'refresh',
  };

  const accessToken = app.jwt.sign(accessPayload, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  });
  const refreshToken = app.signRefreshToken(refreshPayload);

  const refreshTtlSeconds = parseDurationToSeconds(env.JWT_REFRESH_EXPIRES_IN);
  await redis.set(refreshTokenKey(user.id, jti), '1', 'EX', refreshTtlSeconds);

  return { accessToken, refreshToken };
}

export async function loginWithPhonePassword(
  app: FastifyInstance,
  phone: string,
  password: string,
): Promise<LoginResult> {
  // Lookup by phone requires system-scoped RLS bypass strictly inside login flow
  const user = await withSystemTx(async (trx) => {
    return trx('users as u')
      .leftJoin('shops as s', 'u.shop_id', 's.id')
      .where('u.phone', phone)
      .select<AuthLookupRow | undefined>(
        'u.id',
        'u.shop_id',
        'u.role',
        'u.full_name',
        'u.phone',
        'u.password_hash',
        'u.is_active',
        's.status as shop_status',
      )
      .first();
  });

  if (!user) {
    throw new AppError(401, ErrorCode.INVALID_CREDENTIALS, 'Invalid phone or password');
  }

  const validPassword = await argon2.verify(user.password_hash, password);
  if (!validPassword) {
    throw new AppError(401, ErrorCode.INVALID_CREDENTIALS, 'Invalid phone or password');
  }

  if (!user.is_active) {
    throw new AppError(401, ErrorCode.TOKEN_REVOKED, 'User account has been deactivated');
  }

  if (user.role !== Role.SUPER_ADMIN && user.shop_status === ShopStatus.SUSPENDED) {
    throw new AppError(403, ErrorCode.SHOP_SUSPENDED, 'Shop account is suspended');
  }

  const tokens = await issueTokenPair(app, {
    id: user.id,
    role: user.role,
    shopId: user.shop_id,
  });

  return {
    ...tokens,
    user: {
      id: user.id,
      role: user.role,
      shopId: user.shop_id,
      fullName: user.full_name,
    },
  };
}

export async function refreshAccessToken(
  app: FastifyInstance,
  refreshToken: string,
): Promise<RefreshResult> {
  let payload: RefreshTokenPayload;
  try {
    payload = app.verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError(401, ErrorCode.TOKEN_REVOKED, 'Invalid or expired refresh token');
  }

  if (payload.type !== 'refresh' || !payload.sub || !payload.jti) {
    throw new AppError(401, ErrorCode.TOKEN_REVOKED, 'Malformed refresh token');
  }

  const isRevoked = await redis.get(revokedUserKey(payload.sub));
  if (isRevoked) {
    throw new AppError(401, ErrorCode.TOKEN_REVOKED, 'User session has been revoked');
  }

  const storedKey = refreshTokenKey(payload.sub, payload.jti);
  const exists = await redis.get(storedKey);
  if (!exists) {
    throw new AppError(401, ErrorCode.TOKEN_REVOKED, 'Refresh token has been revoked or rotated');
  }

  const user = await withSystemTx(async (trx) => {
    return trx('users as u')
      .leftJoin('shops as s', 'u.shop_id', 's.id')
      .where('u.id', payload.sub)
      .select<
        { id: string; shop_id: string | null; role: Role; is_active: boolean; shop_status: string | null } | undefined
      >('u.id', 'u.shop_id', 'u.role', 'u.is_active', 's.status as shop_status')
      .first();
  });

  if (!user || !user.is_active) {
    await redis.del(storedKey);
    throw new AppError(401, ErrorCode.TOKEN_REVOKED, 'User account is inactive');
  }

  if (user.role !== Role.SUPER_ADMIN && user.shop_status === ShopStatus.SUSPENDED) {
    throw new AppError(403, ErrorCode.SHOP_SUSPENDED, 'Shop account is suspended');
  }

  // Rotate refresh token
  await redis.del(storedKey);
  return issueTokenPair(app, {
    id: user.id,
    role: user.role,
    shopId: user.shop_id,
  });
}

export async function logoutSession(
  app: FastifyInstance,
  userId: string,
  refreshToken: string,
): Promise<void> {
  try {
    const payload = app.verifyRefreshToken(refreshToken);
    if (payload.type === 'refresh' && payload.sub === userId && payload.jti) {
      await redis.del(refreshTokenKey(userId, payload.jti));
    }
  } catch {
    // Logout stays idempotent even if refresh token is already expired or invalid
  }
}
