import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertTriangle, Lock, Phone, Smartphone, Truck } from 'lucide-react';
import { getApiErrorMessage } from '../../api/client';
import { ShipperWebBlockedError, useAuth } from './AuthContext';
import { getHomePathForRole } from './ProtectedRoute';

export function LoginPage() {
  const { user, isAuthenticated, login } = useAuth();
  const navigate = useNavigate();

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isShipperNotice, setIsShipperNotice] = useState(false);

  if (isAuthenticated && user) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsShipperNotice(false);
    setSubmitting(true);

    try {
      const loggedInUser = await login(phone.trim(), password);
      navigate(getHomePathForRole(loggedInUser.role), { replace: true });
    } catch (err) {
      if (err instanceof ShipperWebBlockedError) {
        setIsShipperNotice(true);
        setErrorMessage(err.message);
      } else {
        setErrorMessage(getApiErrorMessage(err, 'Đăng nhập thất bại'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 px-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-slate-900 px-8 py-6 text-white flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-blue-600 flex items-center justify-center shrink-0">
            <Truck className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight">Pinvo Delivery Admin</h1>
            <p className="text-xs text-slate-300">
              Hệ thống Điều phối, Né ngập & Đối soát COD cho SME
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-5">
          {errorMessage && (
            <div
              className={`rounded-xl p-4 text-sm flex items-start gap-3 border ${
                isShipperNotice
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {isShipperNotice ? (
                <Smartphone className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-semibold">
                  {isShipperNotice ? 'Tài khoản dành cho App Mobile' : 'Không thể đăng nhập'}
                </p>
                <p className="mt-0.5 leading-relaxed">{errorMessage}</p>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="phone" className="block text-sm font-medium text-slate-700 mb-1.5">
              Số điện thoại
            </label>
            <div className="relative">
              <Phone className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="phone"
                type="tel"
                required
                autoComplete="username"
                placeholder="0905100001"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1.5">
              Mật khẩu
            </label>
            <div className="relative">
              <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="Nhập mật khẩu"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm transition-colors shadow-sm"
          >
            {submitting ? 'Đang xác thực...' : 'Đăng nhập Web Admin'}
          </button>

          <p className="text-xs text-slate-500 text-center pt-1">
            Chỉ dành cho <strong>Quản trị viên (SUPER_ADMIN)</strong> và{' '}
            <strong>Chủ hộ kinh doanh (SHOP_OWNER)</strong>.
          </p>
        </form>
      </div>
    </div>
  );
}
