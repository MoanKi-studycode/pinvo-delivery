import type {
  CodSettlementStatus,
  CoordSource,
  HazardType,
  LatLng,
  OrderStatus,
  Role,
  RouteStatus,
  ShippingPayer,
  ShopPlanTier,
  ShopStatus,
} from '@sme/shared-contracts';

export interface AuthUserDto {
  id: string;
  role: Role;
  shopId: string | null;
  fullName: string;
}

export interface LoginResponseDto {
  accessToken: string;
  refreshToken: string;
  user: AuthUserDto;
}

export interface ShopDto {
  id: string;
  name: string;
  phone: string;
  addressText: string | null;
  depotLocation: LatLng | null;
  planTier: ShopPlanTier;
  status: ShopStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ShipperDto {
  id: string;
  fullName: string;
  phone: string;
  isActive: boolean;
  createdAt?: string;
}

export interface ParseZaloResultDto {
  phone: string | null;
  note: string;
  location: LatLng | null;
  coordSource: CoordSource | null;
  matchedCustomer: {
    id: string;
    fullName: string | null;
    defaultAddress: {
      id: string;
      label: string;
      addressText: string;
      location: LatLng;
    } | null;
  } | null;
  distanceWarningMeters: number | null;
}

export interface OrderDto {
  id: string;
  shopId: string;
  customerId: string;
  customerPhone: string;
  customerName: string | null;
  addressId: string | null;
  assignedShipperId: string | null;
  routeId: string | null;
  idempotencyKey: string;
  status: OrderStatus;
  codAmount: number;
  shippingFee: number;
  shippingPayer: ShippingPayer;
  timeWindowStart: string | null;
  timeWindowEnd: string | null;
  deliveryAddressText: string;
  deliveryLocation: LatLng | null;
  deliveryNote: string | null;
  podPhotoKey: string | null;
  failReason: string | null;
  syncConflictFlag: boolean;
  deliveredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AutoAssignedRouteDto {
  id: string;
  shipperId: string;
  tripDate: string;
  tripSequence: number;
  status: RouteStatus;
  hasHazardFallback: boolean;
  warning: string | null;
  routeGeometry: string;
  totalDistanceMeters: number;
  stops: Array<{
    orderId: string;
    stopOrder: number;
    eta: string;
  }>;
}

export interface GeoJsonPolygon {
  type: 'Polygon';
  coordinates: number[][][];
}

export interface HazardZoneDto {
  id: string;
  shopId: string;
  reportedBy: string;
  hazardType: HazardType;
  centerPoint: LatLng;
  area: GeoJsonPolygon;
  photoKey: string | null;
  isActive: boolean;
  expiresAt: string;
  dismissedBy: string | null;
  dismissedAt: string | null;
  createdAt: string;
}

export interface CodSettlementDto {
  id: string;
  shopId: string;
  shipperId: string;
  routeId: string | null;
  settlementDate: string;
  totalCodGoods: number;
  totalShippingCollected: number;
  status: CodSettlementStatus;
  submittedAt: string;
  confirmedBy: string | null;
  confirmedAt: string | null;
  note: string | null;
}

export interface AuditLogDto {
  id: number;
  shopId: string | null;
  actorId: string | null;
  actorName: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  oldValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  createdAt: string;
}
