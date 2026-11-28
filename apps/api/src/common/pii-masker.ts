import { OrderStatus, Role, type LatLng } from '@sme/shared-contracts';
import { env } from '../config/env.js';

/**
 * Masks Vietnamese phone numbers into `0905***123` format per Law 91/2025/QH15.
 */
export function maskPhoneNumber(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.length <= 4) {
    return '***';
  }
  if (trimmed.length < 7) {
    return `${trimmed.slice(0, 2)}***${trimmed.slice(-1)}`;
  }
  return `${trimmed.slice(0, 4)}***${trimmed.slice(-3)}`;
}

export function shouldMaskOrderPii(
  role: Role,
  status: OrderStatus,
  deliveredAt: Date | string | null | undefined,
  now: Date = new Date(),
  maskAfterHours: number = env.PII_MASK_AFTER_HOURS,
): boolean {
  if (role !== Role.SHIPPER) return false;
  if (status !== OrderStatus.DELIVERED) return false;
  if (!deliveredAt) return false;

  const deliveredMs =
    deliveredAt instanceof Date ? deliveredAt.getTime() : new Date(deliveredAt).getTime();
  if (Number.isNaN(deliveredMs)) return false;

  const thresholdMs = maskAfterHours * 60 * 60 * 1000;
  return now.getTime() - deliveredMs > thresholdMs;
}

export interface MaskableOrderView {
  status: OrderStatus;
  deliveredAt: string | Date | null;
  customerPhone?: string | null;
  deliveryLocation: LatLng | null;
}

/**
 * Applies Law 91/2025/QH15 PII protection: for SHIPPER role, delivered orders older than 24h
 * have customer phone masked (`0905***123`) and `deliveryLocation` set to `null`.
 */
export function applyOrderPiiMask<T extends MaskableOrderView>(
  order: T,
  role: Role,
  now: Date = new Date(),
  maskAfterHours: number = env.PII_MASK_AFTER_HOURS,
): T {
  if (!shouldMaskOrderPii(role, order.status, order.deliveredAt, now, maskAfterHours)) {
    return order;
  }

  return {
    ...order,
    ...(order.customerPhone !== undefined
      ? {
          customerPhone: order.customerPhone ? maskPhoneNumber(order.customerPhone) : null,
        }
      : {}),
    deliveryLocation: null,
  };
}
