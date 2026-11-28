import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { Role } from '@sme/shared-contracts';
import { useAuth } from './AuthContext';

export function getHomePathForRole(role: Role): string {
  return role === Role.SUPER_ADMIN ? '/admin/shops' : '/dispatch';
}

export function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: Role[];
  children: ReactNode;
}) {
  const { user, isAuthenticated } = useAuth();

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  return <>{children}</>;
}
