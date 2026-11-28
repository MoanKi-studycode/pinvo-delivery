import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CheckCircle2,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  Unlock,
  X,
} from 'lucide-react';
import { ShopPlanTier, ShopStatus } from '@sme/shared-contracts';
import { getApiErrorMessage } from '../../api/client';
import { createShopApi, fetchShopsApi, updateShopApi } from '../../api/endpoints';
import { formatVnDateTime, SHOP_STATUS_META } from '../../utils/format';

export function SuperAdminShopsPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<ShopStatus | 'ALL'>('ALL');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Create shop form state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [addressText, setAddressText] = useState('');
  const [planTier, setPlanTier] = useState<ShopPlanTier>(ShopPlanTier.BASIC);
  const [ownerFullName, setOwnerFullName] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [depotLat, setDepotLat] = useState('12.2388');
  const [depotLng, setDepotLng] = useState('109.1967');

  const shopsQuery = useQuery({
    queryKey: ['shops', statusFilter],
    queryFn: () =>
      fetchShopsApi({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        limit: 100,
      }),
  });

  const createMutation = useMutation({
    mutationFn: createShopApi,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['shops'] });
      setShowCreateModal(false);
      setName('');
      setPhone('');
      setAddressText('');
      setOwnerFullName('');
      setOwnerPassword('');
      setFeedback({
        type: 'success',
        text: `Đã tạo hộ kinh doanh "${res.shop.name}" và tài khoản Chủ Shop thành công.`,
      });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: getApiErrorMessage(err) });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: { planTier?: ShopPlanTier; status?: ShopStatus };
    }) => updateShopApi(id, payload),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['shops'] });
      setFeedback({
        type: 'success',
        text: `Đã cập nhật shop "${updated.name}" (${updated.planTier} — ${SHOP_STATUS_META[updated.status].label}).`,
      });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: getApiErrorMessage(err) });
    },
  });

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    const lat = Number(depotLat);
    const lng = Number(depotLng);
    createMutation.mutate({
      name: name.trim(),
      phone: phone.trim(),
      addressText: addressText.trim() || undefined,
      planTier,
      ownerFullName: ownerFullName.trim(),
      ownerPhone: phone.trim(),
      ownerPassword,
      depotLocation:
        Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : undefined,
    });
  };

  const shops = shopsQuery.data?.data ?? [];
  const activeCount = shops.filter((s) => s.status === ShopStatus.ACTIVE).length;
  const suspendedCount = shops.filter((s) => s.status === ShopStatus.SUSPENDED).length;
  const proCount = shops.filter((s) => s.planTier === ShopPlanTier.PRO).length;

  return (
    <div className="max-w-7xl w-full mx-auto px-4 lg:px-8 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Quản trị Hộ kinh doanh (Tenants)</h1>
          <p className="text-sm text-slate-500">
            Cấp tài khoản Chủ Shop, nâng cấp gói cước và khóa/mở khóa truy cập tức thì.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shopsQuery.refetch()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700"
          >
            <RefreshCw className={`h-4 w-4 ${shopsQuery.isFetching ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Tạo Hộ kinh doanh
          </button>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Tổng số Shop</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{shops.length}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-emerald-600">Đang hoạt động</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">{activeCount}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-rose-600">Đang tạm khóa</p>
          <p className="text-2xl font-bold text-rose-700 mt-1">{suspendedCount}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-blue-600">Gói PRO</p>
          <p className="text-2xl font-bold text-blue-700 mt-1">{proCount}</p>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-sm flex items-center justify-between border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <ShieldAlert className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="p-1">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filter bar */}
      <div className="flex items-center gap-2">
        {(['ALL', ShopStatus.ACTIVE, ShopStatus.SUSPENDED] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              statusFilter === status
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
            }`}
          >
            {status === 'ALL' ? 'Tất cả' : SHOP_STATUS_META[status].label}
          </button>
        ))}
      </div>

      {/* Shops table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Hộ kinh doanh</th>
                <th className="px-4 py-3">SĐT liên hệ</th>
                <th className="px-4 py-3">Gói dịch vụ</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Ngày tạo</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shopsQuery.isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Đang tải danh sách hộ kinh doanh...
                  </td>
                </tr>
              ) : shops.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Chưa có hộ kinh doanh nào phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                shops.map((shop) => {
                  const statusMeta = SHOP_STATUS_META[shop.status];
                  const isSuspended = shop.status === ShopStatus.SUSPENDED;
                  return (
                    <tr key={shop.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                            <Building2 className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">{shop.name}</p>
                            <p className="text-xs text-slate-500">
                              {shop.addressText || 'Chưa cập nhật địa chỉ kho'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-700">{shop.phone}</td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Đổi gói cho ${shop.name}`}
                          value={shop.planTier}
                          disabled={updateMutation.isPending}
                          onChange={(e) =>
                            updateMutation.mutate({
                              id: shop.id,
                              payload: { planTier: e.target.value as ShopPlanTier },
                            })
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          <option value={ShopPlanTier.FREE}>FREE</option>
                          <option value={ShopPlanTier.BASIC}>BASIC</option>
                          <option value={ShopPlanTier.PRO}>PRO</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {formatVnDateTime(shop.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={updateMutation.isPending}
                          onClick={() =>
                            updateMutation.mutate({
                              id: shop.id,
                              payload: {
                                status: isSuspended ? ShopStatus.ACTIVE : ShopStatus.SUSPENDED,
                              },
                            })
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                            isSuspended
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                          }`}
                        >
                          {isSuspended ? (
                            <>
                              <Unlock className="h-3.5 w-3.5" />
                              Mở khóa
                            </>
                          ) : (
                            <>
                              <Lock className="h-3.5 w-3.5" />
                              Khóa Shop
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Shop Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-bold text-slate-900">Tạo Hộ kinh doanh & Chủ Shop mới</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tên hộ kinh doanh / Shop *
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="VD: Cửa hàng Nước Suối Bình Minh"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    SĐT Chủ Shop (đăng nhập) *
                  </label>
                  <input
                    required
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0905xxxxxx"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Gói dịch vụ</label>
                  <select
                    value={planTier}
                    onChange={(e) => setPlanTier(e.target.value as ShopPlanTier)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value={ShopPlanTier.FREE}>FREE</option>
                    <option value={ShopPlanTier.BASIC}>BASIC</option>
                    <option value={ShopPlanTier.PRO}>PRO</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Họ tên Chủ Shop *
                  </label>
                  <input
                    required
                    value={ownerFullName}
                    onChange={(e) => setOwnerFullName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mật khẩu khởi tạo *
                  </label>
                  <input
                    required
                    type="password"
                    minLength={6}
                    value={ownerPassword}
                    onChange={(e) => setOwnerPassword(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Địa chỉ kho xuất phát
                  </label>
                  <input
                    value={addressText}
                    onChange={(e) => setAddressText(e.target.value)}
                    placeholder="45 Lê Thánh Tôn, Nha Trang"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Vĩ độ kho (lat)
                  </label>
                  <input
                    value={depotLat}
                    onChange={(e) => setDepotLat(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kinh độ kho (lng)
                  </label>
                  <input
                    value={depotLng}
                    onChange={(e) => setDepotLng(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold"
                >
                  {createMutation.isPending ? 'Đang tạo...' : 'Tạo Shop & Chủ Shop'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
