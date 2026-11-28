import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertOctagon,
  ArrowRightLeft,
  CheckSquare,
  CloudRain,
  Plus,
  RefreshCw,
  Route,
  Square,
  X,
} from 'lucide-react';
import { OrderStatus } from '@sme/shared-contracts';
import { getApiErrorMessage } from '../../api/client';
import {
  autoAssignRoutesApi,
  dismissHazardApi,
  fetchActiveHazardsApi,
  fetchOrdersApi,
  fetchShippersApi,
  reassignOrderApi,
} from '../../api/endpoints';
import type { AutoAssignedRouteDto, OrderDto } from '../../api/types';
import { MapLibreView } from '../../components/MapLibreView';
import {
  formatVnd,
  formatVnTime,
  getTodayVnDate,
  HAZARD_TYPE_LABELS,
  ORDER_STATUS_META,
} from '../../utils/format';
import { ZaloQuickOrderModal } from './ZaloQuickOrderModal';

const STATUS_TABS: Array<{ value: OrderStatus | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'Tất cả' },
  { value: OrderStatus.CREATED, label: 'Chờ giao' },
  { value: OrderStatus.ASSIGNED, label: 'Đã phân tuyến' },
  { value: OrderStatus.PICKED_UP, label: 'Đang giao' },
  { value: OrderStatus.DELIVERED, label: 'Đã giao' },
  { value: OrderStatus.FAILED, label: 'Thất bại' },
];

export function DesktopDispatchPage() {
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'ALL'>('ALL');
  const [selectedOrderIds, setSelectedOrderIds] = useState<Set<string>>(new Set());
  const [selectedShipperIds, setSelectedShipperIds] = useState<Set<string>>(new Set());
  const [tripDate, setTripDate] = useState<string>(getTodayVnDate);
  const [computedRoutes, setComputedRoutes] = useState<AutoAssignedRouteDto[]>([]);
  const [showZaloModal, setShowZaloModal] = useState(false);

  // Reassign modal state
  const [reassignTarget, setReassignTarget] = useState<OrderDto | null>(null);
  const [reassignToShipperId, setReassignToShipperId] = useState('');
  const [reassignReason, setReassignReason] = useState('');

  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const ordersQuery = useQuery({
    queryKey: ['orders', statusFilter],
    queryFn: () =>
      fetchOrdersApi({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        limit: 100,
      }),
  });

  const shippersQuery = useQuery({
    queryKey: ['shippers'],
    queryFn: fetchShippersApi,
  });

  const hazardsQuery = useQuery({
    queryKey: ['hazards-active'],
    queryFn: fetchActiveHazardsApi,
    refetchInterval: 30_000,
  });

  const autoAssignMutation = useMutation({
    mutationFn: autoAssignRoutesApi,
    onSuccess: (res) => {
      setComputedRoutes(res.routes);
      setSelectedOrderIds(new Set());
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      const totalStops = res.routes.reduce((sum, r) => sum + r.stops.length, 0);
      setBanner({
        type: 'success',
        text: `Đã phân tuyến thành công ${totalStops} đơn cho ${res.routes.length} shipper.`,
      });
    },
    onError: (err) => {
      setBanner({ type: 'error', text: getApiErrorMessage(err) });
    },
  });

  const reassignMutation = useMutation({
    mutationFn: ({
      orderId,
      toShipperId,
      reason,
    }: {
      orderId: string;
      toShipperId: string;
      reason?: string;
    }) => reassignOrderApi(orderId, { toShipperId, reason }),
    onSuccess: () => {
      setReassignTarget(null);
      setReassignToShipperId('');
      setReassignReason('');
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      setBanner({ type: 'success', text: 'Đã chuyển đơn cho shipper mới & ghi Audit Log.' });
    },
    onError: (err) => {
      setBanner({ type: 'error', text: getApiErrorMessage(err) });
    },
  });

  const dismissHazardMutation = useMutation({
    mutationFn: dismissHazardApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hazards-active'] });
      setBanner({ type: 'success', text: 'Đã tắt sớm vùng ngập/kẹt & ghi Audit Log.' });
    },
    onError: (err) => {
      setBanner({ type: 'error', text: getApiErrorMessage(err) });
    },
  });

  const orders = ordersQuery.data?.data ?? [];
  const activeShippers = useMemo(
    () => (shippersQuery.data ?? []).filter((s) => s.isActive),
    [shippersQuery.data],
  );
  const shipperNameMap = useMemo(
    () => new Map((shippersQuery.data ?? []).map((s) => [s.id, s.fullName])),
    [shippersQuery.data],
  );
  const activeHazards = hazardsQuery.data ?? [];

  const fallbackWarningRoute = computedRoutes.find((r) => r.hasHazardFallback);

  const toggleOrder = (orderId: string) => {
    setSelectedOrderIds((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) next.delete(orderId);
      else next.add(orderId);
      return next;
    });
  };

  const toggleShipper = (shipperId: string) => {
    setSelectedShipperIds((prev) => {
      const next = new Set(prev);
      if (next.has(shipperId)) next.delete(shipperId);
      else next.add(shipperId);
      return next;
    });
  };

  const handleAutoAssign = () => {
    if (selectedOrderIds.size === 0 || selectedShipperIds.size === 0) {
      setBanner({
        type: 'error',
        text: 'Vui lòng chọn ít nhất 1 đơn hàng (Chờ giao/Đã phân tuyến) và 1 shipper đang hoạt động.',
      });
      return;
    }
    setBanner(null);
    autoAssignMutation.mutate({
      tripDate,
      orderIds: Array.from(selectedOrderIds),
      shipperIds: Array.from(selectedShipperIds),
    });
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Top Dispatch Control Bar */}
      <div className="bg-white border-b border-slate-200 px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowZaloModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Lên đơn Zalo nhanh
          </button>

          <input
            type="date"
            value={tripDate}
            onChange={(e) => setTripDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700"
          />

          <button
            type="button"
            onClick={() => {
              ordersQuery.refetch();
              hazardsQuery.refetch();
              shippersQuery.refetch();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Làm mới
          </button>
        </div>

        {/* Shipper selection pills + Auto-assign button */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Shipper trực:</span>
          {activeShippers.length === 0 ? (
            <span className="text-xs text-slate-400">Chưa có shipper hoạt động</span>
          ) : (
            activeShippers.map((s) => {
              const selected = selectedShipperIds.has(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleShipper(s.id)}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
                    selected
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {s.fullName}
                </button>
              );
            })
          )}

          <button
            type="button"
            disabled={autoAssignMutation.isPending}
            onClick={handleAutoAssign}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold shadow-sm"
          >
            <Route className="h-4 w-4" />
            {autoAssignMutation.isPending
              ? 'Đang tối ưu tuyến...'
              : `Tự động chia tuyến (${selectedOrderIds.size} đơn)`}
          </button>
        </div>
      </div>

      {/* Red Hazard Fallback Banner (UC-04) */}
      {fallbackWarningRoute && (
        <div className="bg-rose-600 text-white px-4 lg:px-6 py-2.5 text-sm font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertOctagon className="h-5 w-5 shrink-0" />
            <span>
              {fallbackWarningRoute.warning ||
                'Tuyến có thể đi qua vùng ngập/kẹt — chú ý quan sát'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setComputedRoutes([])}
            className="text-rose-100 hover:text-white text-xs underline"
          >
            Ẩn tuyến vẽ
          </button>
        </div>
      )}

      {banner && (
        <div
          className={`px-4 lg:px-6 py-2 text-xs font-medium flex items-center justify-between border-b ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Split-Screen Workspace: Left Orders List | Right MapLibre GL JS + Hazards */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-[calc(100vh-8rem)]">
        {/* Left Pane: Orders List */}
        <section className="lg:col-span-5 xl:col-span-5 bg-white border-r border-slate-200 flex flex-col min-h-0">
          <div className="p-3 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  statusFilter === tab.value
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {ordersQuery.isLoading ? (
              <div className="p-6 text-center text-sm text-slate-500">Đang tải đơn hàng...</div>
            ) : orders.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Chưa có đơn hàng nào. Bấm <strong>Lên đơn Zalo nhanh</strong> để tạo đơn mới.
              </div>
            ) : (
              orders.map((order) => {
                const statusMeta = ORDER_STATUS_META[order.status];
                const canSelect =
                  order.status === OrderStatus.CREATED || order.status === OrderStatus.ASSIGNED;
                const canReassign =
                  order.status !== OrderStatus.DELIVERED &&
                  order.status !== OrderStatus.CANCELLED;
                const isSelected = selectedOrderIds.has(order.id);
                const assignedName = order.assignedShipperId
                  ? shipperNameMap.get(order.assignedShipperId)
                  : null;

                return (
                  <div
                    key={order.id}
                    className={`p-3.5 transition-colors ${
                      isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <button
                        type="button"
                        disabled={!canSelect}
                        onClick={() => toggleOrder(order.id)}
                        className="mt-0.5 text-slate-500 hover:text-blue-600 disabled:opacity-30"
                        title={
                          canSelect
                            ? 'Chọn để phân tuyến'
                            : 'Chỉ đơn Chờ giao/Đã phân tuyến mới chọn được'
                        }
                      >
                        {isSelected ? (
                          <CheckSquare className="h-4 w-4 text-blue-600" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-semibold text-sm text-slate-900 truncate">
                              {order.customerName || 'Khách lẻ'}
                            </span>
                            <span className="text-xs font-mono text-slate-500">
                              {order.customerPhone}
                            </span>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                          {order.deliveryAddressText}
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-2 mt-2 text-xs">
                          <div className="flex items-center gap-3">
                            <span className="font-semibold text-slate-800">
                              COD: {formatVnd(order.codAmount)}
                            </span>
                            <span className="text-slate-500">
                              Ship: {formatVnd(order.shippingFee)} (
                              {order.shippingPayer === 'RECEIVER' ? 'Khách' : 'Shop'})
                            </span>
                            {order.syncConflictFlag && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold text-[10px]">
                                POD-wins
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {assignedName && (
                              <span className="text-[11px] font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                                {assignedName}
                              </span>
                            )}
                            {canReassign && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReassignTarget(order);
                                  setReassignToShipperId('');
                                  setReassignReason('');
                                }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-700"
                              >
                                <ArrowRightLeft className="h-3 w-3" />
                                Chuyển shipper
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right Pane: MapLibre GL JS + Active Hazards Overlay */}
        <section className="lg:col-span-7 xl:col-span-7 relative min-h-[460px]">
          <MapLibreView
            orders={orders}
            hazards={activeHazards}
            routes={computedRoutes}
            selectedOrderIds={selectedOrderIds}
          />

          {/* Floating Active Hazards Panel */}
          <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:w-80 bg-white/95 backdrop-blur rounded-xl shadow-lg border border-slate-200 overflow-hidden z-10">
            <div className="px-3.5 py-2.5 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <CloudRain className="h-4 w-4 text-rose-400" />
                <span>Vùng ngập / kẹt đang hoạt động ({activeHazards.length})</span>
              </div>
            </div>

            <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
              {activeHazards.length === 0 ? (
                <p className="p-3 text-xs text-slate-500">
                  Không có vùng ngập hay kẹt xe nào đang hoạt động.
                </p>
              ) : (
                activeHazards.map((hazard) => (
                  <div
                    key={hazard.id}
                    className="p-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-rose-700">
                        {HAZARD_TYPE_LABELS[hazard.hazardType]}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Hết hạn lúc {formatVnTime(hazard.expiresAt)} •{' '}
                        {hazard.centerPoint.lat.toFixed(4)}, {hazard.centerPoint.lng.toFixed(4)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={dismissHazardMutation.isPending}
                      onClick={() => dismissHazardMutation.mutate(hazard.id)}
                      className="px-2.5 py-1 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold whitespace-nowrap"
                    >
                      Tắt sớm
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Smart Paste Zalo Quick Order Modal */}
      {showZaloModal && (
        <ZaloQuickOrderModal
          onClose={() => setShowZaloModal(false)}
          onOrderCreated={() => {
            queryClient.invalidateQueries({ queryKey: ['orders'] });
            setBanner({ type: 'success', text: 'Đã tạo đơn hàng mới thành công.' });
          }}
        />
      )}

      {/* Reassign Shipper Modal */}
      {reassignTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">Chuyển đơn giữa ca cho Shipper</h3>
              <button
                type="button"
                onClick={() => setReassignTarget(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="bg-slate-50 rounded-lg p-3 text-xs text-slate-700">
                <p className="font-semibold text-slate-900">
                  {reassignTarget.customerName || 'Khách lẻ'} — {reassignTarget.customerPhone}
                </p>
                <p className="mt-0.5">{reassignTarget.deliveryAddressText}</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Chọn Shipper nhận đơn *
                </label>
                <select
                  value={reassignToShipperId}
                  onChange={(e) => setReassignToShipperId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="">-- Chọn shipper --</option>
                  {activeShippers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Lý do chuyển đơn
                </label>
                <input
                  value={reassignReason}
                  onChange={(e) => setReassignReason(e.target.value)}
                  placeholder="VD: Shipper cũ xe hư / quá tải"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReassignTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-700"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={!reassignToShipperId || reassignMutation.isPending}
                  onClick={() =>
                    reassignMutation.mutate({
                      orderId: reassignTarget.id,
                      toShipperId: reassignToShipperId,
                      reason: reassignReason.trim() || undefined,
                    })
                  }
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold"
                >
                  {reassignMutation.isPending ? 'Đang chuyển...' : 'Xác nhận chuyển'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
