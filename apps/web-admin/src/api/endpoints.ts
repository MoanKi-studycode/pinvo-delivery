import type {
  ApiSuccessResponse,
  CodSettlementStatus,
  CoordSource,
  HazardType,
  LatLng,
  OrderStatus,
  PaginationMeta,
  ShippingPayer,
  ShopPlanTier,
  ShopStatus,
} from '@sme/shared-contracts';
import { apiClient } from './client';
import type {
  AuditLogDto,
  AutoAssignedRouteDto,
  CodSettlementDto,
  HazardZoneDto,
  LoginResponseDto,
  OrderDto,
  ParseZaloResultDto,
  ShipperDto,
  ShopDto,
} from './types';

// --- Auth ---
export async function loginApi(phone: string, password: string): Promise<LoginResponseDto> {
  const res = await apiClient.post<ApiSuccessResponse<LoginResponseDto>>('/auth/login', {
    phone,
    password,
  });
  return res.data.data;
}

export async function logoutApi(refreshToken: string): Promise<void> {
  await apiClient.post('/auth/logout', { refreshToken });
}

// --- Super Admin: Shops ---
export async function fetchShopsApi(params: {
  status?: ShopStatus;
  page?: number;
  limit?: number;
}): Promise<{ data: ShopDto[]; meta: PaginationMeta }> {
  const res = await apiClient.get<ApiSuccessResponse<ShopDto[], PaginationMeta>>('/shops', {
    params,
  });
  return {
    data: res.data.data,
    meta: res.data.meta ?? { page: 1, limit: 20, total: res.data.data.length, totalPages: 1 },
  };
}

export async function createShopApi(payload: {
  name: string;
  phone: string;
  addressText?: string;
  depotLocation?: LatLng;
  planTier: ShopPlanTier;
  ownerFullName: string;
  ownerPhone?: string;
  ownerPassword: string;
}): Promise<{ shop: ShopDto }> {
  const res = await apiClient.post<ApiSuccessResponse<{ shop: ShopDto }>>('/shops', payload);
  return res.data.data;
}

export async function updateShopApi(
  id: string,
  payload: {
    name?: string;
    addressText?: string | null;
    planTier?: ShopPlanTier;
    status?: ShopStatus;
  },
): Promise<ShopDto> {
  const res = await apiClient.patch<ApiSuccessResponse<ShopDto>>(`/shops/${id}`, payload);
  return res.data.data;
}

// --- Shop Owner: Shippers ---
export async function fetchShippersApi(): Promise<ShipperDto[]> {
  const res = await apiClient.get<ApiSuccessResponse<ShipperDto[]>>('/shops/shippers');
  return res.data.data;
}

export async function createShipperApi(payload: {
  fullName: string;
  phone: string;
  password: string;
}): Promise<ShipperDto> {
  const res = await apiClient.post<ApiSuccessResponse<ShipperDto>>('/shops/shippers', payload);
  return res.data.data;
}

export async function revokeShipperApi(id: string): Promise<{ revoked: true }> {
  const res = await apiClient.post<ApiSuccessResponse<{ revoked: true }>>(
    `/shops/shippers/${id}/revoke`,
    {},
  );
  return res.data.data;
}

// --- Zalo Parser & Orders ---
export async function parseZaloApi(rawText: string): Promise<ParseZaloResultDto> {
  const res = await apiClient.post<ApiSuccessResponse<ParseZaloResultDto>>('/orders/parse-zalo', {
    rawText,
  });
  return res.data.data;
}

export async function fetchOrdersApi(params: {
  status?: OrderStatus;
  shipperId?: string;
  page?: number;
  limit?: number;
}): Promise<{ data: OrderDto[]; meta: PaginationMeta }> {
  const res = await apiClient.get<ApiSuccessResponse<OrderDto[], PaginationMeta>>('/orders', {
    params,
  });
  return {
    data: res.data.data,
    meta: res.data.meta ?? { page: 1, limit: 50, total: res.data.data.length, totalPages: 1 },
  };
}

export async function createOrderApi(
  payload: {
    customerPhone: string;
    customerName?: string;
    addressLabel?: string;
    addressText: string;
    location: LatLng;
    coordSource: CoordSource;
    saveAddressMode?: 'NEW' | 'UPDATE_EXISTING';
    codAmount: number;
    shippingFee: number;
    shippingPayer: ShippingPayer;
    timeWindowStart?: string;
    timeWindowEnd?: string;
    deliveryNote?: string;
  },
  idempotencyKey: string,
): Promise<OrderDto> {
  const res = await apiClient.post<ApiSuccessResponse<OrderDto>>('/orders', payload, {
    headers: {
      'Idempotency-Key': idempotencyKey,
    },
  });
  return res.data.data;
}

export async function reassignOrderApi(
  orderId: string,
  payload: { toShipperId: string; reason?: string },
): Promise<{ orderId: string; fromShipperId: string | null; toShipperId: string }> {
  const res = await apiClient.post<
    ApiSuccessResponse<{ orderId: string; fromShipperId: string | null; toShipperId: string }>
  >(`/orders/${orderId}/reassign`, payload);
  return res.data.data;
}

// --- Routing & Hazards ---
export async function autoAssignRoutesApi(payload: {
  tripDate: string;
  orderIds: string[];
  shipperIds: string[];
}): Promise<{ routes: AutoAssignedRouteDto[] }> {
  const res = await apiClient.post<ApiSuccessResponse<{ routes: AutoAssignedRouteDto[] }>>(
    '/routes/auto-assign',
    payload,
  );
  return res.data.data;
}

export async function fetchActiveHazardsApi(): Promise<HazardZoneDto[]> {
  const res = await apiClient.get<ApiSuccessResponse<HazardZoneDto[]>>('/hazards/active');
  return res.data.data;
}

export async function reportHazardApi(payload: {
  hazardType: HazardType;
  location: LatLng;
  radiusMeters?: number;
  ttlMinutes?: number;
}): Promise<HazardZoneDto> {
  const res = await apiClient.post<ApiSuccessResponse<HazardZoneDto>>('/hazards', payload);
  return res.data.data;
}

export async function dismissHazardApi(
  hazardId: string,
): Promise<{ id: string; isActive: false; dismissedAt: string }> {
  const res = await apiClient.patch<
    ApiSuccessResponse<{ id: string; isActive: false; dismissedAt: string }>
  >(`/hazards/${hazardId}/dismiss`);
  return res.data.data;
}

// --- COD Settlements & Audit Logs ---
export async function fetchCodSettlementsApi(params: {
  status?: CodSettlementStatus;
  settlementDate?: string;
  page?: number;
  limit?: number;
}): Promise<{ data: CodSettlementDto[]; meta: PaginationMeta }> {
  const res = await apiClient.get<ApiSuccessResponse<CodSettlementDto[], PaginationMeta>>(
    '/cod/settlements',
    { params },
  );
  return {
    data: res.data.data,
    meta: res.data.meta ?? { page: 1, limit: 25, total: res.data.data.length, totalPages: 1 },
  };
}

export async function confirmCodSettlementApi(
  id: string,
  note?: string,
): Promise<CodSettlementDto> {
  const res = await apiClient.post<ApiSuccessResponse<CodSettlementDto>>(
    `/cod/settlements/${id}/confirm`,
    note ? { note } : {},
  );
  return res.data.data;
}

export async function fetchAuditLogsApi(params: {
  action?: string;
  entityType?: string;
  page?: number;
  limit?: number;
}): Promise<{ data: AuditLogDto[]; meta: PaginationMeta }> {
  const res = await apiClient.get<ApiSuccessResponse<AuditLogDto[], PaginationMeta>>(
    '/audit-logs',
    { params },
  );
  return {
    data: res.data.data,
    meta: res.data.meta ?? { page: 1, limit: 25, total: res.data.data.length, totalPages: 1 },
  };
}
