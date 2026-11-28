import type {
  ApiErrorResponse,
  ApiMeta,
  ApiSuccessResponse,
  ErrorCode,
  PaginationMeta,
} from '@sme/shared-contracts';

export function ok<T, M extends ApiMeta = ApiMeta>(
  data: T,
  meta?: M,
): ApiSuccessResponse<T, M> {
  if (meta !== undefined) {
    return { success: true, data, meta };
  }
  return { success: true, data };
}

export function fail(
  code: ErrorCode,
  message: string,
  details?: unknown,
): ApiErrorResponse {
  return {
    success: false,
    error: details !== undefined ? { code, message, details } : { code, message },
  };
}

export function paginated<T>(
  data: T[],
  page: number,
  limit: number,
  total: number,
): ApiSuccessResponse<T[], PaginationMeta> {
  return {
    success: true,
    data,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}
