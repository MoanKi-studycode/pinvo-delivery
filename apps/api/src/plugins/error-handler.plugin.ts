import type { FastifyError, FastifyInstance, FastifyPluginAsync } from 'fastify';
import { hasZodFastifySchemaValidationErrors } from 'fastify-type-provider-zod';
import { ZodError } from 'zod';
import { ErrorCode } from '@sme/shared-contracts';
import { AppError } from '../common/errors.js';
import { fail } from '../common/response.js';
import { env } from '../config/env.js';

const errorHandlerPluginImpl: FastifyPluginAsync = async (app: FastifyInstance) => {
  app.setNotFoundHandler((_request, reply) => {
    return reply.status(404).send(fail(ErrorCode.NOT_FOUND, 'Resource not found'));
  });

  app.setErrorHandler((error: FastifyError | Error, request, reply) => {
    if (error instanceof AppError) {
      return reply
        .status(error.statusCode)
        .send(fail(error.code, error.message, error.details));
    }

    if (hasZodFastifySchemaValidationErrors(error)) {
      const details = error.validation.map((issue) => ({
        path: issue.instancePath,
        message: issue.message,
      }));
      return reply
        .status(400)
        .send(fail(ErrorCode.VALIDATION_ERROR, 'Request validation failed', details));
    }

    if (error instanceof ZodError) {
      const details = error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return reply
        .status(400)
        .send(fail(ErrorCode.VALIDATION_ERROR, 'Request validation failed', details));
    }

    const fastifyErr = error as FastifyError;
    if (fastifyErr.statusCode === 429) {
      return reply
        .status(429)
        .send(fail(ErrorCode.RATE_LIMIT_EXCEEDED, 'Too many requests, please try again later'));
    }

    if (fastifyErr.statusCode && fastifyErr.statusCode >= 400 && fastifyErr.statusCode < 500) {
      const code =
        fastifyErr.statusCode === 401
          ? ErrorCode.UNAUTHORIZED
          : fastifyErr.statusCode === 403
            ? ErrorCode.FORBIDDEN
            : fastifyErr.statusCode === 404
              ? ErrorCode.NOT_FOUND
              : ErrorCode.BAD_REQUEST;
      return reply
        .status(fastifyErr.statusCode)
        .send(fail(code, fastifyErr.message || 'Bad request'));
    }

    request.log.error({ err: error }, 'Unhandled application error');

    // Never leak stack traces or raw SQL errors in production (and keep response sanitized everywhere)
    const message =
      env.NODE_ENV === 'production'
        ? 'Internal server error'
        : 'Internal server error';
    return reply.status(500).send(fail(ErrorCode.INTERNAL_ERROR, message));
  });
};

(errorHandlerPluginImpl as unknown as Record<symbol, unknown>)[Symbol.for('skip-override')] =
  true;

export const errorHandlerPlugin = errorHandlerPluginImpl;
