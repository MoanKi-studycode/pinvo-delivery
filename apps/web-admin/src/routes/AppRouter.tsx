import { Navigate, Route, Routes } from 'react-router-dom';
import { Role } from '@sme/shared-contracts';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../features/auth/AuthContext';
import { LoginPage } from '../features/auth/LoginPage';
import { getHomePathForRole, ProtectedRoute } from '../features/auth/ProtectedRoute';
import { CodAndAuditPage } from '../features/cod/CodAndAuditPage';
import { DesktopDispatchPage } from '../features/dispatch/DesktopDispatchPage';
import { ShippersPage } from '../features/dispatch/ShippersPage';
import { SuperAdminShopsPage } from '../features/super-admin/SuperAdminShopsPage';

function RootRedirect() {
  const { user, isAuthenticated } = useAuth();
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={getHomePathForRole(user.role)} replace />;
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<RootRedirect />} />

      {/* SUPER_ADMIN Routes */}
      <Route
        path="/admin/shops"
        element={
          <ProtectedRoute allowedRoles={[Role.SUPER_ADMIN]}>
            <AppShell>
              <SuperAdminShopsPage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/audit"
        element={
          <ProtectedRoute allowedRoles={[Role.SUPER_ADMIN]}>
            <AppShell>
              <CodAndAuditPage defaultTab="audit" />
            </AppShell>
          </ProtectedRoute>
        }
      />

      {/* SHOP_OWNER Routes */}
      <Route
        path="/dispatch"
        element={
          <ProtectedRoute allowedRoles={[Role.SHOP_OWNER]}>
            <AppShell>
              <DesktopDispatchPage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/shippers"
        element={
          <ProtectedRoute allowedRoles={[Role.SHOP_OWNER]}>
            <AppShell>
              <ShippersPage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/cod"
        element={
          <ProtectedRoute allowedRoles={[Role.SHOP_OWNER]}>
            <AppShell>
              <CodAndAuditPage defaultTab="cod" />
            </AppShell>
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}
