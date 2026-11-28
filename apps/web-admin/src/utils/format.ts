import {
  CodSettlementStatus,
  HazardType,
  OrderStatus,
  ShopStatus,
} from '@sme/shared-contracts';

const vndFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});

const vnDateTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  hour: '2-digit',
  minute: '2-digit',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour12: false,
});

const vnTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export function formatVnd(amount: number): string {
  return vndFormatter.format(Math.trunc(amount));
}

export function formatVnDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return vnDateTimeFormatter.format(date);
}

export function formatVnTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return vnTimeFormatter.format(date);
}

export function getTodayVnDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/**
 * Decodes Google Encoded Polyline (precision 5) to GeoJSON `[lng, lat][]` coordinates for MapLibre GL JS.
 */
export function decodePolylineToLngLat(encoded: string): [number, number][] {
  const coords: [number, number][] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    const dLat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dLat;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    const dLng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dLng;

    coords.push([lng / 1e5, lat / 1e5]);
  }

  return coords;
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string; markerColor: string }
> = {
  [OrderStatus.CREATED]: {
    label: 'Chờ giao',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    markerColor: '#d97706',
  },
  [OrderStatus.ASSIGNED]: {
    label: 'Đã phân tuyến',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
    markerColor: '#2563eb',
  },
  [OrderStatus.PICKED_UP]: {
    label: 'Đang giao',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    markerColor: '#4f46e5',
  },
  [OrderStatus.DELIVERED]: {
    label: 'Đã giao',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    markerColor: '#059669',
  },
  [OrderStatus.FAILED]: {
    label: 'Giao thất bại',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
    markerColor: '#e11d48',
  },
  [OrderStatus.CANCELLED]: {
    label: 'Đã hủy',
    badgeClass: 'bg-slate-200 text-slate-700 border-slate-300',
    markerColor: '#64748b',
  },
};

export const HAZARD_TYPE_LABELS: Record<HazardType, string> = {
  [HazardType.FLOOD]: 'Ngập lụt',
  [HazardType.TRAFFIC]: 'Kẹt xe nặng',
  [HazardType.ROAD_BLOCK]: 'Chặn đường / Rào chắn',
};

export const COD_STATUS_META: Record<
  CodSettlementStatus,
  { label: string; badgeClass: string }
> = {
  [CodSettlementStatus.SHIPPER_SUBMITTED]: {
    label: 'Shipper đã nộp — Chờ xác nhận',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  [CodSettlementStatus.SHOP_CONFIRMED]: {
    label: 'Shop đã xác nhận',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  [CodSettlementStatus.DISPUTED]: {
    label: 'Đang đối soát chênh lệch',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
  },
};

export const SHOP_STATUS_META: Record<ShopStatus, { label: string; badgeClass: string }> = {
  [ShopStatus.ACTIVE]: {
    label: 'Hoạt động',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  [ShopStatus.SUSPENDED]: {
    label: 'Đã tạm khóa',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
  },
};
