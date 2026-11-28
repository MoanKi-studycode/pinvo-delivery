import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ShieldAlert, ShieldOff, UserPlus, Users, X } from 'lucide-react';
import { getApiErrorMessage } from '../../api/client';
import { createShipperApi, fetchShippersApi, revokeShipperApi } from '../../api/endpoints';
import { formatVnDateTime } from '../../utils/format';

export function ShippersPage() {
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const shippersQuery = useQuery({
    queryKey: ['shippers'],
    queryFn: fetchShippersApi,
  });

  const createMutation = useMutation({
    mutationFn: createShipperApi,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['shippers'] });
      setFullName('');
      setPhone('');
      setPassword('');
      setFeedback({
        type: 'success',
        text: `Đã tạo tài khoản Shipper "${created.fullName}" (${created.phone}).`,
      });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: getApiErrorMessage(err) });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: revokeShipperApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shippers'] });
      setFeedback({
        type: 'success',
        text: 'Đã khóa tài khoản Shipper, hủy toàn bộ Redis tokens và kích hoạt xóa trắng Drift SQLite trên thiết bị.',
      });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: getApiErrorMessage(err) });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    createMutation.mutate({
      fullName: fullName.trim(),
      phone: phone.trim(),
      password,
    });
  };

  const shippers = shippersQuery.data ?? [];

  return (
    <div className="max-w-6xl w-full mx-auto px-4 lg:px-8 py-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Quản lý Đội ngũ Shipper</h1>
        <p className="text-sm text-slate-500">
          Cấp tài khoản SĐT + Mật khẩu cho shipper và thu hồi phiên ngay lập tức khi nghỉ việc (UC-02).
        </p>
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
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Create Shipper Form */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 shadow-sm h-fit">
          <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2 mb-4">
            <UserPlus className="h-4 w-4 text-blue-600" />
            Cấp tài khoản Shipper mới
          </h2>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Họ và tên *</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="VD: Lê Văn Hùng"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Số điện thoại *
              </label>
              <input
                required
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0905xxxxxx"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mật khẩu đăng nhập *
              </label>
              <input
                required
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={createMutation.isPending}
              className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold"
            >
              {createMutation.isPending ? 'Đang tạo...' : 'Tạo tài khoản Shipper'}
            </button>
          </form>
        </div>

        {/* Shippers Table */}
        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
            <Users className="h-4 w-4 text-slate-500" />
            <h2 className="font-bold text-sm text-slate-900">
              Danh sách Shipper ({shippers.length})
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Shipper</th>
                  <th className="px-4 py-3">SĐT</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3">Ngày tạo</th>
                  <th className="px-4 py-3 text-right">Thu hồi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shippersQuery.isLoading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      Đang tải danh sách shipper...
                    </td>
                  </tr>
                ) : shippers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      Chưa có tài khoản shipper nào.
                    </td>
                  </tr>
                ) : (
                  shippers.map((shipper) => (
                    <tr key={shipper.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">{shipper.fullName}</td>
                      <td className="px-4 py-3 font-mono text-slate-700">{shipper.phone}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            shipper.isActive
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                              : 'bg-rose-100 text-rose-800 border-rose-200'
                          }`}
                        >
                          {shipper.isActive ? 'Đang hoạt động' : 'Đã khóa'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatVnDateTime(shipper.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {shipper.isActive ? (
                          <button
                            type="button"
                            disabled={revokeMutation.isPending}
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Khóa ngay tài khoản "${shipper.fullName}"? App trên máy shipper sẽ lập tức bị đăng xuất và xóa trắng dữ liệu offline.`,
                                )
                              ) {
                                revokeMutation.mutate(shipper.id);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold"
                          >
                            <ShieldOff className="h-3.5 w-3.5" />
                            Khóa ngay
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">Đã thu hồi</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
