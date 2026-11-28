import { z } from 'zod';

export const Role = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  SHOP_OWNER: 'SHOP_OWNER',
  SHIPPER: 'SHIPPER',
} as const;

export type Role = (typeof Role)[keyof typeof Role];

export const ROLES = [Role.SUPER_ADMIN, Role.SHOP_OWNER, Role.SHIPPER] as const;
export const roleSchema = z.enum(ROLES);

export const OrderStatus = {
  CREATED: 'CREATED',
  ASSIGNED: 'ASSIGNED',
  PICKED_UP: 'PICKED_UP',
  DELIVERED: 'DELIVERED',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
} as const;

export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

export const ORDER_STATUSES = [
  OrderStatus.CREATED,
  OrderStatus.ASSIGNED,
  OrderStatus.PICKED_UP,
  OrderStatus.DELIVERED,
  OrderStatus.FAILED,
  OrderStatus.CANCELLED,
] as const;
export const orderStatusSchema = z.enum(ORDER_STATUSES);

export const ShopPlanTier = {
  FREE: 'FREE',
  BASIC: 'BASIC',
  PRO: 'PRO',
} as const;

export type ShopPlanTier = (typeof ShopPlanTier)[keyof typeof ShopPlanTier];
export const shopPlanTierSchema = z.enum([
  ShopPlanTier.FREE,
  ShopPlanTier.BASIC,
  ShopPlanTier.PRO,
]);

export const ShopStatus = {
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
} as const;

export type ShopStatus = (typeof ShopStatus)[keyof typeof ShopStatus];
export const shopStatusSchema = z.enum([ShopStatus.ACTIVE, ShopStatus.SUSPENDED]);

export const CoordSource = {
  ZALO_LINK: 'ZALO_LINK',
  ZALO_OA: 'ZALO_OA',
  SHIPPER_VERIFIED: 'SHIPPER_VERIFIED',
  GEOCODED: 'GEOCODED',
  MANUAL_PIN: 'MANUAL_PIN',
} as const;

export type CoordSource = (typeof CoordSource)[keyof typeof CoordSource];
export const coordSourceSchema = z.enum([
  CoordSource.ZALO_LINK,
  CoordSource.ZALO_OA,
  CoordSource.SHIPPER_VERIFIED,
  CoordSource.GEOCODED,
  CoordSource.MANUAL_PIN,
]);

export const RouteStatus = {
  PLANNED: 'PLANNED',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
} as const;

export type RouteStatus = (typeof RouteStatus)[keyof typeof RouteStatus];
export const routeStatusSchema = z.enum([
  RouteStatus.PLANNED,
  RouteStatus.IN_PROGRESS,
  RouteStatus.COMPLETED,
]);

export const ShippingPayer = {
  SENDER: 'SENDER',
  RECEIVER: 'RECEIVER',
} as const;

export type ShippingPayer = (typeof ShippingPayer)[keyof typeof ShippingPayer];
export const shippingPayerSchema = z.enum([
  ShippingPayer.SENDER,
  ShippingPayer.RECEIVER,
]);

export const CodSettlementStatus = {
  SHIPPER_SUBMITTED: 'SHIPPER_SUBMITTED',
  SHOP_CONFIRMED: 'SHOP_CONFIRMED',
  DISPUTED: 'DISPUTED',
} as const;

export type CodSettlementStatus =
  (typeof CodSettlementStatus)[keyof typeof CodSettlementStatus];
export const codSettlementStatusSchema = z.enum([
  CodSettlementStatus.SHIPPER_SUBMITTED,
  CodSettlementStatus.SHOP_CONFIRMED,
  CodSettlementStatus.DISPUTED,
]);

export const HazardType = {
  FLOOD: 'FLOOD',
  TRAFFIC: 'TRAFFIC',
  ROAD_BLOCK: 'ROAD_BLOCK',
} as const;

export type HazardType = (typeof HazardType)[keyof typeof HazardType];
export const hazardTypeSchema = z.enum([
  HazardType.FLOOD,
  HazardType.TRAFFIC,
  HazardType.ROAD_BLOCK,
]);
