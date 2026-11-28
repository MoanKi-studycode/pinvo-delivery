import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Role } from '@sme/shared-contracts';
import { AUTH_FORCED_LOGOUT_EVENT, tokenStorage } from '../../api/client';
import { loginApi, logoutApi } from '../../api/endpoints';
import type { AuthUserDto } from '../../api/types';

export class ShipperWebBlockedError extends Error {
  constructor() {
    super(
      'Tài khoản Shipper chỉ hỗ trợ trên Ứng dụng Android Pinvo Delivery. Web Admin chỉ dành cho Quản trị viên và Chủ Shop.',
    );
    this.name = 'ShipperWebBlockedError';
  }
}

interface AuthContextValue {
  user: AuthUserDto | null;
  isAuthenticated: boolean;
  login: (phone: string, password: string) => Promise<AuthUserDto>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function loadInitialAllowedUser(): AuthUserDto | null {
  const token = tokenStorage.getAccessToken();
  const stored = tokenStorage.getUser();
  if (!token || !stored) return null;
  if (stored.role === Role.SHIPPER) {
    tokenStorage.clear();
    return null;
  }
  return stored;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUserDto | null>(loadInitialAllowedUser);

  useEffect(() => {
    const handleForcedLogout = () => {
      tokenStorage.clear();
      setUser(null);
    };
    window.addEventListener(AUTH_FORCED_LOGOUT_EVENT, handleForcedLogout);
    return () => window.removeEventListener(AUTH_FORCED_LOGOUT_EVENT, handleForcedLogout);
  }, []);

  const login = useCallback(async (phone: string, password: string): Promise<AuthUserDto> => {
    const data = await loginApi(phone, password);

    // Web Admin strictly permits SUPER_ADMIN and SHOP_OWNER; block SHIPPER and immediately log out
    if (data.user.role === Role.SHIPPER) {
      tokenStorage.setSession(data.accessToken, data.refreshToken);
      await logoutApi(data.refreshToken).catch(() => undefined);
      tokenStorage.clear();
      setUser(null);
      throw new ShipperWebBlockedError();
    }

    tokenStorage.setSession(data.accessToken, data.refreshToken, data.user);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    if (refreshToken) {
      await logoutApi(refreshToken).catch(() => undefined);
    }
    tokenStorage.clear();
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      login,
      logout,
    }),
    [user, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
