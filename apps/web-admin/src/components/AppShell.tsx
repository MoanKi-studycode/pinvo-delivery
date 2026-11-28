import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Building2,
  ClipboardList,
  LogOut,
  MapPinned,
  ShieldCheck,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import { Role } from '@sme/shared-contracts';
import { useAuth } from '../features/auth/AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: typeof MapPinned;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const navItems: NavItem[] =
    user?.role === Role.SUPER_ADMIN
      ? [
          { to: '/admin/shops', label: 'Hộ kinh doanh', icon: Building2 },
          { to: '/admin/audit', label: 'Audit Logs', icon: ClipboardList },
        ]
      : [
          { to: '/dispatch', label: 'Điều phối & Bản đồ', icon: MapPinned },
          { to: '/shippers', label: 'Đội ngũ Shipper', icon: Users },
          { to: '/cod', label: 'Đối soát COD & Audit', icon: Wallet },
        ];

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="h-14 bg-slate-900 text-white border-b border-slate-800 px-4 lg:px-6 flex items-center justify-between shrink-0 sticky top-0 z-30">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-blue-600 flex items-center justify-center">
              <Truck className="h-4 w-4 text-white" />
            </div>
            <span className="font-bold text-sm tracking-tight">Pinvo Delivery</span>
          </div>

          <nav className="flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-800 text-blue-300 border border-slate-700 font-medium">
              <ShieldCheck className="h-3.5 w-3.5" />
              {user?.role === Role.SUPER_ADMIN ? 'Super Admin' : 'Chủ Shop'}
            </span>
            <span className="text-slate-200 font-medium">{user?.fullName}</span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-rose-600 text-slate-200 hover:text-white transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col min-h-0">{children}</main>
    </div>
  );
}
