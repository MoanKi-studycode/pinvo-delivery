import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { ErrorCode, type ApiErrorResponse, type ApiSuccessResponse } from '@sme/shared-contracts';
import type { AuthUserDto } from './types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api/v1';

const ACCESS_TOKEN_KEY = 'sme_access_token';
const REFRESH_TOKEN_KEY = 'sme_refresh_token';
const USER_STORAGE_KEY = 'sme_user';

export const AUTH_FORCED_LOGOUT_EVENT = 'sme:forced-logout';

export const tokenStorage = {
  getAccessToken: (): string | null => localStorage.getItem(ACCESS_TOKEN_KEY),
  getRefreshToken: (): string | null => localStorage.getItem(REFRESH_TOKEN_KEY),
  getUser: (): AuthUserDto | null => {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthUserDto;
    } catch {
      return null;
    }
  },
  setSession: (accessToken: string, refreshToken: string, user?: AuthUserDto): void => {
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    if (user) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    }
  },
  clear: (): void => {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
  },
};

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = tokenStorage.getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let refreshPromise: Promise<string> | null = null;

async function performTokenRefresh(): Promise<string> {
  const refreshToken = tokenStorage.getRefreshToken();
  if (!refreshToken) {
    throw new Error('No refresh token available');
  }

  const response = await axios.post<
    ApiSuccessResponse<{ accessToken: string; refreshToken: string }>
  >(
    `${API_BASE_URL}/auth/refresh`,
    { refreshToken },
    { headers: { 'Content-Type': 'application/json' }, timeout: 10000 },
  );

  const { accessToken, refreshToken: nextRefreshToken } = response.data.data;
  tokenStorage.setSession(accessToken, nextRefreshToken);
  return accessToken;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status;
    const code = error.response?.data?.error?.code;

    const isAuthEndpoint =
      originalRequest?.url?.includes('/auth/login') ||
      originalRequest?.url?.includes('/auth/refresh');

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthEndpoint &&
      code !== ErrorCode.TOKEN_REVOKED
    ) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = performTokenRefresh().finally(() => {
            refreshPromise = null;
          });
        }
        const nextAccessToken = await refreshPromise;
        originalRequest.headers.Authorization = `Bearer ${nextAccessToken}`;
        return apiClient(originalRequest);
      } catch {
        tokenStorage.clear();
        window.dispatchEvent(new CustomEvent(AUTH_FORCED_LOGOUT_EVENT));
        return Promise.reject(error);
      }
    }

    if (status === 401 && code === ErrorCode.TOKEN_REVOKED && !isAuthEndpoint) {
      tokenStorage.clear();
      window.dispatchEvent(new CustomEvent(AUTH_FORCED_LOGOUT_EVENT));
    }

    return Promise.reject(error);
  },
);

const ERROR_CODE_VI_MESSAGES: Partial<Record<ErrorCode, string>> = {
  [ErrorCode.INVALID_CREDENTIALS]: 'Số điện thoại hoặc mật khẩu không chính xác.',
  [ErrorCode.TOKEN_REVOKED]: 'Phiên đăng nhập đã bị thu hồi hoặc hết hạn. Vui lòng đăng nhập lại.',
  [ErrorCode.SHOP_SUSPENDED]: 'Tài khoản hộ kinh doanh đang bị tạm khóa. Vui lòng liên hệ quản trị viên.',
  [ErrorCode.PHONE_EXISTS]: 'Số điện thoại đã tồn tại trong hệ thống.',
  [ErrorCode.SSRF_BLOCKED_URL]:
    'Đường link không nằm trong danh sách Google Maps hợp lệ hoặc trỏ tới địa chỉ nội bộ bị chặn (SSRF Guard).',
  [ErrorCode.ORDER_ALREADY_DELIVERED]: 'Đơn hàng đã giao xong, không thể chuyển cho shipper khác.',
  [ErrorCode.IDEMPOTENCY_KEY_REQUIRED]: 'Thiếu khóa chống trùng lặp Idempotency-Key.',
  [ErrorCode.FORBIDDEN]: 'Bạn không có quyền thực hiện thao tác này.',
  [ErrorCode.RATE_LIMIT_EXCEEDED]: 'Thao tác quá nhanh, vui lòng thử lại sau giây lát.',
};

export function getApiErrorCode(err: unknown): ErrorCode | null {
  if (axios.isAxiosError<ApiErrorResponse>(err)) {
    return err.response?.data?.error?.code ?? null;
  }
  return null;
}

export function getApiErrorMessage(err: unknown, fallback = 'Đã có lỗi xảy ra'): string {
  if (axios.isAxiosError<ApiErrorResponse>(err)) {
    const code = err.response?.data?.error?.code;
    if (code && ERROR_CODE_VI_MESSAGES[code]) {
      return ERROR_CODE_VI_MESSAGES[code]!;
    }
    if (err.response?.data?.error?.message) {
      return err.response.data.error.message;
    }
    if (!err.response) {
      return 'Không thể kết nối tới máy chủ API. Kiểm tra Backend đã chạy chưa.';
    }
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
