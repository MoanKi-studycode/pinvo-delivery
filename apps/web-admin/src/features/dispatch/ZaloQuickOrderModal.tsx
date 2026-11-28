import { useRef, useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { CoordSource, ShippingPayer, type LatLng } from '@sme/shared-contracts';
import { getApiErrorMessage } from '../../api/client';
import { createOrderApi, parseZaloApi } from '../../api/endpoints';
import type { ParseZaloResultDto } from '../../api/types';
import { MapLibreView } from '../../components/MapLibreView';

interface ZaloQuickOrderModalProps {
  onClose: () => void;
  onOrderCreated: () => void;
}

export function ZaloQuickOrderModal({ onClose, onOrderCreated }: ZaloQuickOrderModalProps) {
  const idempotencyKeyRef = useRef<string>(crypto.randomUUID());

  const [rawText, setRawText] = useState('');
  const [parseResult, setParseResult] = useState<ParseZaloResultDto | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Order fields
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [addressLabel, setAddressLabel] = useState('Nhà riêng');
  const [addressText, setAddressText] = useState('');
  const [location, setLocation] = useState<LatLng | null>(null);
  const [coordSource, setCoordSource] = useState<CoordSource>(CoordSource.MANUAL_PIN);
  const [saveAddressMode, setSaveAddressMode] = useState<'NEW' | 'UPDATE_EXISTING' | undefined>(
    undefined,
  );
  const [codAmount, setCodAmount] = useState('0');
  const [shippingFee, setShippingFee] = useState('20000');
  const [shippingPayer, setShippingPayer] = useState<ShippingPayer>(ShippingPayer.RECEIVER);
  const [deliveryNote, setDeliveryNote] = useState('');

  const parseMutation = useMutation({
    mutationFn: parseZaloApi,
    onSuccess: (data) => {
      setErrorMsg(null);
      setParseResult(data);
      if (data.phone) setCustomerPhone(data.phone);
      if (data.matchedCustomer?.fullName) {
        setCustomerName(data.matchedCustomer.fullName);
      }
      if (data.note) {
        setDeliveryNote(data.note);
        if (!addressText) {
          setAddressText(data.matchedCustomer?.defaultAddress?.addressText || data.note);
        }
      }
      if (data.location) {
        setLocation(data.location);
        setCoordSource(data.coordSource ?? CoordSource.ZALO_LINK);
      } else if (data.matchedCustomer?.defaultAddress?.location) {
        setLocation(data.matchedCustomer.defaultAddress.location);
        setCoordSource(CoordSource.MANUAL_PIN);
      } else {
        setLocation(null);
        setCoordSource(CoordSource.MANUAL_PIN);
      }
      if (data.distanceWarningMeters !== null && data.distanceWarningMeters > 200) {
        setSaveAddressMode('NEW');
      } else {
        setSaveAddressMode(undefined);
      }
    },
    onError: (err) => {
      setErrorMsg(getApiErrorMessage(err));
    },
  });

  const createOrderMutation = useMutation({
    mutationFn: () => {
      if (!location) {
        throw new Error('Vui lòng chấm ghim tọa độ giao hàng trên bản đồ mini trước khi tạo đơn.');
      }
      return createOrderApi(
        {
          customerPhone: customerPhone.trim(),
          customerName: customerName.trim() || undefined,
          addressLabel: addressLabel.trim() || 'Nhà riêng',
          addressText: addressText.trim(),
          location,
          coordSource,
          saveAddressMode,
          codAmount: Math.max(0, Math.trunc(Number(codAmount) || 0)),
          shippingFee: Math.max(0, Math.trunc(Number(shippingFee) || 0)),
          shippingPayer,
          deliveryNote: deliveryNote.trim() || undefined,
        },
        idempotencyKeyRef.current,
      );
    },
    onSuccess: () => {
      idempotencyKeyRef.current = crypto.randomUUID();
      onOrderCreated();
      onClose();
    },
    onError: (err) => {
      setErrorMsg(getApiErrorMessage(err));
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    createOrderMutation.mutate();
  };

  const hasDistanceWarning =
    parseResult?.distanceWarningMeters !== null &&
    parseResult?.distanceWarningMeters !== undefined &&
    parseResult.distanceWarningMeters > 200;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl overflow-hidden my-auto">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-blue-400" />
            <h2 className="font-bold text-base">Smart Paste Zalo & Tạo đơn nhanh</h2>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[85vh] overflow-y-auto">
          {/* Step 1: Smart Paste Zalo */}
          <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 space-y-3">
            <label className="block text-xs font-bold uppercase tracking-wide text-blue-900">
              1. Dán tin nhắn Zalo (chứa SĐT & link Google Maps)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <textarea
                rows={2}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="VD: Anh Hùng 0905123456 2 thùng nước https://maps.app.goo.gl/xyz"
                className="flex-1 rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                disabled={!rawText.trim() || parseMutation.isPending}
                onClick={() => parseMutation.mutate(rawText)}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm shrink-0 self-stretch sm:self-auto"
              >
                {parseMutation.isPending ? 'Đang tách...' : 'Tách SĐT & Tọa độ'}
              </button>
            </div>

            {parseResult && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {parseResult.matchedCustomer && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                    <UserCheck className="h-3.5 w-3.5" />
                    Khách quen: {parseResult.matchedCustomer.fullName || parseResult.phone}
                  </span>
                )}
                {parseResult.location ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 font-mono font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {parseResult.location.lat.toFixed(5)}, {parseResult.location.lng.toFixed(5)}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-semibold">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Không tách được tọa độ từ link — vui lòng bấm chấm ghim trên bản đồ bên phải
                  </span>
                )}
              </div>
            )}

            {/* UC-03 Distance > 200m dialog */}
            {hasDistanceWarning && (
              <div className="rounded-lg bg-amber-50 border border-amber-300 p-3 text-xs text-amber-900 space-y-2">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <span>
                    Tọa độ mới lệch {parseResult.distanceWarningMeters}m (&gt; 200m) so với địa chỉ
                    mặc định cũ của khách!
                  </span>
                </div>
                <div className="flex flex-wrap gap-4">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="saveAddressMode"
                      checked={saveAddressMode === 'NEW'}
                      onChange={() => setSaveAddressMode('NEW')}
                    />
                    <span>Lưu thành địa chỉ mới (VD: Công ty)</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="saveAddressMode"
                      checked={saveAddressMode === 'UPDATE_EXISTING'}
                      onChange={() => setSaveAddressMode('UPDATE_EXISTING')}
                    />
                    <span>Cập nhật đè địa chỉ cũ</span>
                  </label>
                </div>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Step 2: Order Form + Mini Map */}
          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    SĐT khách hàng *
                  </label>
                  <input
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="0905123456"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tên khách hàng
                  </label>
                  <input
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Anh Hùng"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nhãn địa chỉ
                  </label>
                  <input
                    value={addressLabel}
                    onChange={(e) => setAddressLabel(e.target.value)}
                    placeholder="Nhà riêng / Công ty"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Địa chỉ giao hàng *
                  </label>
                  <input
                    required
                    value={addressText}
                    onChange={(e) => setAddressText(e.target.value)}
                    placeholder="Số nhà, đường, hẻm..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tiền hàng COD (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={codAmount}
                    onChange={(e) => setCodAmount(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phí ship (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={shippingFee}
                    onChange={(e) => setShippingFee(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bên trả ship
                  </label>
                  <select
                    value={shippingPayer}
                    onChange={(e) => setShippingPayer(e.target.value as ShippingPayer)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
                  >
                    <option value={ShippingPayer.RECEIVER}>Khách trả</option>
                    <option value={ShippingPayer.SENDER}>Shop trả</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ghi chú giao hàng
                </label>
                <input
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value)}
                  placeholder="2 thùng nước, hẻm xe máy..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-[11px] font-mono text-slate-400">
                  Idempotency-Key: {idempotencyKeyRef.current.slice(0, 12)}…
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Đóng
                  </button>
                  <button
                    type="submit"
                    disabled={createOrderMutation.isPending}
                    className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold shadow-sm"
                  >
                    {createOrderMutation.isPending ? 'Đang lưu đơn...' : 'Tạo đơn hàng'}
                  </button>
                </div>
              </div>
            </div>

            {/* Interactive Mini-Map for Manual Pinning */}
            <div className="lg:col-span-5 flex flex-col">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-rose-600" />
                  Bản đồ chấm ghim thủ công *
                </span>
                {location && (
                  <span className="text-[11px] font-mono text-slate-500">
                    {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
                  </span>
                )}
              </div>
              <div className="h-64 lg:flex-1 min-h-[240px] rounded-xl overflow-hidden border border-slate-300 relative">
                <MapLibreView
                  pickedLocation={location}
                  onPickLocation={(loc) => {
                    setLocation(loc);
                    setCoordSource(CoordSource.MANUAL_PIN);
                  }}
                  initialZoom={14}
                />
                {!location && (
                  <div className="pointer-events-none absolute bottom-2 left-2 right-2 bg-slate-900/80 text-white text-xs px-3 py-1.5 rounded-lg text-center">
                    Nhấp trực tiếp lên bản đồ để chấm ghim vị trí giao hàng
                  </div>
                )}
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
