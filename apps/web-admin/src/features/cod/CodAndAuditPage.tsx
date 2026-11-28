import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  ShieldAlert,
  Wallet,
  X,
} from 'lucide-react';
import { CodSettlementStatus, Role } from '@sme/shared-contracts';
import { getApiErrorMessage } from '../../api/client';
import {
  confirmCodSettlementApi,
  fetchAuditLogsApi,
  fetchCodSettlementsApi,
  fetchShippersApi,
} from '../../api/endpoints';
import { useAuth } from '../auth/AuthContext';
import { COD_STATUS_META, formatVnd, formatVnDateTime } from '../../utils/format';

export function CodAndAuditPage({ defaultTab = 'cod' }: { defaultTab?: 'cod' | 'audit' }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isSuperAdmin = user?.role === Role.SUPER_ADMIN;

  const [activeTab, setActiveTab] = useState<'cod' | 'audit'>(
    isSuperAdmin ? 'audit' : defaultTab,
  );
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const codQuery = useQuery({
    queryKey: ['cod-settlements'],
    queryFn: () => fetchCodSettlementsApi({ limit: 50 }),
    enabled: !isSuperAdmin,
  });

  const shippersQuery = useQuery({
    queryKey: ['shippers'],
    queryFn: fetchShippersApi,
    enabled: !isSuperAdmin,
  });

  const auditQuery = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => fetchAuditLogsApi({ limit: 50 }),
  });

  const confirmMutation = useMutation({
    mutationFn: ({ id, note }: { id: string; note?: string }) =>
      confirmCodSettlementApi(id, note),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['cod-settlements'] });
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
      setFeedback({
        type: 'success',
        text: `Đã xác nhận phiếu đối soát ngày ${res.settlementDate} (${formatVnd(res.totalCodGoods + res.totalShippingCollected)}) và ghi Audit Log.`,
      });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: getApiErrorMessage(err) });
    },
  });

  const shipperMap = useMemo(
    () => new Map((shippersQuery.data ?? []).map((s) => [s.id, s.fullName])),
    [shippersQuery.data],
  );

  const settlements = codQuery.data?.data ?? [];
  const auditLogs = auditQuery.data?.data ?? [];

  return (
    <div className="max-w-7xl w-full mx-auto px-4 lg:px-8 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {isSuperAdmin ? 'Nhật ký Kiểm toán Hệ thống (Audit Logs)' : 'Đối soát COD 2 chiều & Audit Logs'}
          </h1>
          <p className="text-sm text-slate-500">
            {isSuperAdmin
              ? 'Dữ liệu chỉ ghi nối tiếp (Append-Only), được bảo vệ bởi PostgreSQL trigger.'
              : 'Tách bạch tiền hàng COD và phí ship thu khách (VNĐ nguyên), lưu vết Audit Log không thể chỉnh sửa.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!isSuperAdmin) codQuery.refetch();
            auditQuery.refetch();
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700"
        >
          <RefreshCw className="h-4 w-4" />
          Làm mới
        </button>
      </div>

      {!isSuperAdmin && (
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab('cod')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              activeTab === 'cod'
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Wallet className="h-4 w-4" />
            Đối soát COD ({settlements.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              activeTab === 'audit'
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            Audit Logs ({auditLogs.length})
          </button>
        </div>
      )}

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
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* COD Settlements Table */}
      {activeTab === 'cod' && !isSuperAdmin && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Ngày chốt</th>
                  <th className="px-4 py-3">Shipper</th>
                  <th className="px-4 py-3 text-right">Tiền hàng COD</th>
                  <th className="px-4 py-3 text-right">Phí ship thu khách</th>
                  <th className="px-4 py-3 text-right">Tổng thực nộp</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Xác nhận</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {codQuery.isLoading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      Đang tải phiếu đối soát COD...
                    </td>
                  </tr>
                ) : settlements.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      Chưa có phiếu chốt sổ COD nào từ shipper.
                    </td>
                  </tr>
                ) : (
                  settlements.map((item) => {
                    const meta = COD_STATUS_META[item.status];
                    const grandTotal = item.totalCodGoods + item.totalShippingCollected;
                    const isPending = item.status === CodSettlementStatus.SHIPPER_SUBMITTED;

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs text-slate-700">
                          <div>{item.settlementDate}</div>
                          <div className="text-[11px] text-slate-400">
                            {formatVnDateTime(item.submittedAt)}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {shipperMap.get(item.shipperId) || item.shipperId.slice(0, 8)}
                          {item.note && (
                            <p className="text-xs font-normal text-slate-500 mt-0.5">{item.note}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900">
                          {formatVnd(item.totalCodGoods)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-700">
                          {formatVnd(item.totalShippingCollected)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-blue-700">
                          {formatVnd(grandTotal)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {isPending ? (
                            <button
                              type="button"
                              disabled={confirmMutation.isPending}
                              onClick={() => confirmMutation.mutate({ id: item.id })}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Xác nhận đủ tiền
                            </button>
                          ) : (
                            <span className="text-xs text-slate-500">
                              {formatVnDateTime(item.confirmedAt)}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Append-Only Audit Logs Table */}
      {(activeTab === 'audit' || isSuperAdmin) && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Thời gian (VN)</th>
                  <th className="px-4 py-3">Hành động</th>
                  <th className="px-4 py-3">Đối tượng</th>
                  <th className="px-4 py-3">Người thực hiện</th>
                  <th className="px-4 py-3">Chi tiết thay đổi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditQuery.isLoading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      Đang tải Audit Logs...
                    </td>
                  </tr>
                ) : auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      Chưa có bản ghi Audit Log nào.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70 align-top">
                      <td className="px-4 py-3 font-mono whitespace-nowrap text-slate-600">
                        {formatVnDateTime(log.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-mono font-semibold">
                          {log.action}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600">
                        {log.entityType}
                        {log.entityId ? ` #${log.entityId.slice(0, 8)}` : ''}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">
                        {log.actorName || log.actorId?.slice(0, 8) || 'Hệ thống'}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-600 max-w-md break-all">
                        {log.newValue ? JSON.stringify(log.newValue) : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
