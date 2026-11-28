import fastifyJwt from '@fastify/jwt';
import type { FastifyInstance, FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { ErrorCode, Role, ShopStatus } from '@sme/shared-contracts';
import { AppError } from '../common/errors.js';
import { withSystemTx } from '../config/db.js';
import { env } from '../config/env.js';
import { redis, revokedUserKey } from '../config/redis.js';

export interface AccessTokenPayload {
  sub: string;
  role: Role;
  shopId: string | null;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  role: Role;
  shopId: string | null;
  jti: string;
  type: 'refresh';
}

export interface AuthUser {
  id: string;
  role: Role;
  shopId: string | null;
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: AccessTokenPayload | RefreshTokenPayload;
    user: AuthUser;
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireRoles: (
      ...roles: Role[]
    ) => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    signRefreshToken: (payload: RefreshTokenPayload) => string;
    verifyRefreshToken: (token: string) => RefreshTokenPayload;
  }
}

const authPluginImpl: FastifyPluginAsync = async (app: FastifyInstance) => {
  await app.register(fastifyJwt, {
    secret: env.JWT_ACCESS_SECRET,
    sign: {
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    },
  });

  await app.register(fastifyJwt, {
    secret: env.JWT_REFRESH_SECRET,
    namespace: 'refresh',
    sign: {
      expiresIn: env.JWT_REFRESH_EXPIRES_IN,
    },
  });

  app.decorate('signRefreshToken', (payload: RefreshTokenPayload): string => {
    return (
      app.jwt as unknown as {
        refresh: { sign: (p: RefreshTokenPayload, opts?: { expiresIn?: string }) => string };
      }
    ).refresh.sign(payload, { expiresIn: env.JWT_REFRESH_EXPIRES_IN });
  });

  app.decorate('verifyRefreshToken', (token: string): RefreshTokenPayload => {
    return (
      app.jwt as unknown as {
        refresh: { verify: (t: string) => RefreshTokenPayload };
      }
    ).refresh.verify(token);
  });

  app.decorate('authenticate', async (request: FastifyRequest): Promise<void> => {
    let payload: AccessTokenPayload;
    try {
      payload = await request.jwtVerify<AccessTokenPayload>();
    } catch (err) {
      const code =
        err instanceof Error && err.message.toLowerCase().includes('expired')
          ? ErrorCode.TOKEN_EXPIRED
          : ErrorCode.UNAUTHORIZED;
      throw new AppError(401, code, 'Invalid or expired access token');
    }

    if (payload.type !== 'access' || !payload.sub || !payload.role) {
      throw new AppError(401, ErrorCode.UNAUTHORIZED, 'Malformed access token');
    }

    // 1. Check immediate Redis revocation flag (set when Shop Owner revokes a shipper)
    const isRevoked = await redis.get(revokedUserKey(payload.sub));
    if (isRevoked) {
      throw new AppError(401, ErrorCode.TOKEN_REVOKED, 'User session has been revoked');
    }

    // 2. Verify active user & active tenant shop status (UC-01 & UC-02)
    const accountState = await withSystemTx(async (trx) => {
      return trx('users as u')
        .leftJoin('shops as s', 'u.shop_id', 's.id')
        .where('u.id', payload.sub)
        .select<{ is_active: boolean; shop_status: string | null } | undefined>(
          'u.is_active',
          's.status as shop_status',
        )
        .first();
    });

    if (!accountState || !accountState.is_active) {
      throw new AppError(401, ErrorCode.TOKEN_REVOKED, 'Account is inactive or revoked');
    }

    if (payload.role !== Role.SUPER_ADMIN && accountState.shop_status === ShopStatus.SUSPENDED) {
      throw new AppError(403, ErrorCode.SHOP_SUSPENDED, 'Shop account is suspended');
    }

    request.user = {
      id: payload.sub,
      role: payload.role,
      shopId: payload.shopId ?? null,
    };
  });

  app.decorate('requireRoles', (...roles: Role[]) => {
    return async (request: FastifyRequest): Promise<void> => {
      if (!request.user || !roles.includes(request.user.role)) {
        throw new AppError(403, ErrorCode.FORBIDDEN, 'Insufficient permissions');
      }
    };
  });
};

(authPluginImpl as unknown as Record<symbol, unknown>)[Symbol.for('skip-override')] = true;

export const authPlugin = authPluginImpl;
