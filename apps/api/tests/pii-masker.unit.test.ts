import { describe, expect, it } from 'vitest';
import { OrderStatus, Role } from '@sme/shared-contracts';
import { applyOrderPiiMask, maskPhoneNumber } from '../src/common/pii-masker.js';

describe('pii-masker — Law 91/2025/QH15 Compliance', () => {
  const baseNow = new Date('2026-11-28T12:00:00.000Z');

  it('masks Vietnamese phone into 0905***456 format', () => {
    expect(maskPhoneNumber('0905123456')).toBe('0905***456');
    expect(maskPhoneNumber('0905999123')).toBe('0905***123');
  });

  it('masks customerPhone and sets deliveryLocation to null for SHIPPER after 24h post-delivery', () => {
    const delivered25HoursAgo = new Date(baseNow.getTime() - 25 * 60 * 60 * 1000).toISOString();
    const order = {
      id: 'ord-1',
      status: OrderStatus.DELIVERED,
      deliveredAt: delivered25HoursAgo,
      customerPhone: '0905123123',
      deliveryLocation: { lat: 12.2388, lng: 109.1967 },
    };

    const maskedForShipper = applyOrderPiiMask(order, Role.SHIPPER, baseNow, 24);
    expect(maskedForShipper.customerPhone).toBe('0905***123');
    expect(maskedForShipper.deliveryLocation).toBeNull();

    // SHOP_OWNER and SUPER_ADMIN keep full unmasked PII
    const unmaskedForOwner = applyOrderPiiMask(order, Role.SHOP_OWNER, baseNow, 24);
    expect(unmaskedForOwner.customerPhone).toBe('0905123123');
    expect(unmaskedForOwner.deliveryLocation).toEqual({ lat: 12.2388, lng: 109.1967 });

    const unmaskedForAdmin = applyOrderPiiMask(order, Role.SUPER_ADMIN, baseNow, 24);
    expect(unmaskedForAdmin.customerPhone).toBe('0905123123');
    expect(unmaskedForAdmin.deliveryLocation).toEqual({ lat: 12.2388, lng: 109.1967 });
  });

  it('does NOT mask for SHIPPER within 24h of delivery or for non-DELIVERED orders', () => {
    const delivered23HoursAgo = new Date(baseNow.getTime() - 23 * 60 * 60 * 1000).toISOString();
    const recentOrder = {
      id: 'ord-2',
      status: OrderStatus.DELIVERED,
      deliveredAt: delivered23HoursAgo,
      customerPhone: '0905123123',
      deliveryLocation: { lat: 12.2388, lng: 109.1967 },
    };

    const resultRecent = applyOrderPiiMask(recentOrder, Role.SHIPPER, baseNow, 24);
    expect(resultRecent.customerPhone).toBe('0905123123');
    expect(resultRecent.deliveryLocation).toEqual({ lat: 12.2388, lng: 109.1967 });

    const activeOrder = {
      id: 'ord-3',
      status: OrderStatus.ASSIGNED,
      deliveredAt: null,
      customerPhone: '0905123123',
      deliveryLocation: { lat: 12.2388, lng: 109.1967 },
    };

    const resultActive = applyOrderPiiMask(activeOrder, Role.SHIPPER, baseNow, 24);
    expect(resultActive.customerPhone).toBe('0905123123');
    expect(resultActive.deliveryLocation).toEqual({ lat: 12.2388, lng: 109.1967 });
  });
});
