import type { Knex } from 'knex';
import {
  CoordSource,
  ErrorCode,
  OrderStatus,
  Role,
  RouteStatus,
  type ShippingPayer,
  type LatLng,
} from '@sme/shared-contracts';
import { AppError } from '../../common/errors.js';
import { applyOrderPiiMask } from '../../common/pii-masker.js';
import { withTenantTx, type TenantUserContext } from '../../config/db.js';
import { writeAuditLog } from '../audit/audit.service.js';
import { upsertCustomerAndAddressInTx } from '../customers/customer.service.js';
import type {
  CreateOrderBody,
  ListOrdersQuery,
  ReassignOrderBody,
  SyncBatchEvent,
  UpdateOrderStatusBody,
} from './order.schema.js';

interface OrderJoinRow {
  id: string;
  shop_id: string;
  customer_id: string;
  address_id: string | null;
  assigned_shipper_id: string | null;
  route_id: string | null;
  idempotency_key: string;
  status: OrderStatus;
  cod_amount: number;
  shipping_fee: number;
  shipping_payer: ShippingPayer;
  time_window_start: Date | null;
  time_window_end: Date | null;
  delivery_address_text: string;
  lat: number;
  lng: number;
  delivery_note: string | null;
  pod_photo_key: string | null;
  fail_reason: string | null;
  sync_conflict_flag: boolean;
  delivered_at: Date | null;
  created_at: Date;
  updated_at: Date;
  customer_phone: string;
  customer_name: string | null;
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

function mapOrderRow(row: OrderJoinRow): OrderDto {
  return {
    id: row.id,
    shopId: row.shop_id,
    customerId: row.customer_id,
    customerPhone: row.customer_phone,
    customerName: row.customer_name,
    addressId: row.address_id,
    assignedShipperId: row.assigned_shipper_id,
    routeId: row.route_id,
    idempotencyKey: row.idempotency_key,
    status: row.status,
    codAmount: Number(row.cod_amount),
    shippingFee: Number(row.shipping_fee),
    shippingPayer: row.shipping_payer,
    timeWindowStart: row.time_window_start ? new Date(row.time_window_start).toISOString() : null,
    timeWindowEnd: row.time_window_end ? new Date(row.time_window_end).toISOString() : null,
    deliveryAddressText: row.delivery_address_text,
    deliveryLocation: { lat: Number(row.lat), lng: Number(row.lng) },
    deliveryNote: row.delivery_note,
    podPhotoKey: row.pod_photo_key,
    failReason: row.fail_reason,
    syncConflictFlag: row.sync_conflict_flag,
    deliveredAt: row.delivered_at ? new Date(row.delivered_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function selectOrderJoined(trx: Knex.Transaction) {
  return trx('orders as o')
    .join('customers as c', 'o.customer_id', 'c.id')
    .select<OrderJoinRow[]>(
      'o.id',
      'o.shop_id',
      'o.customer_id',
      'o.address_id',
      'o.assigned_shipper_id',
      'o.route_id',
      'o.idempotency_key',
      'o.status',
      'o.cod_amount',
      'o.shipping_fee',
      'o.shipping_payer',
      'o.time_window_start',
      'o.time_window_end',
      'o.delivery_address_text',
      trx.raw('ST_Y(o.delivery_location::geometry) AS lat'),
      trx.raw('ST_X(o.delivery_location::geometry) AS lng'),
      'o.delivery_note',
      'o.pod_photo_key',
      'o.fail_reason',
      'o.sync_conflict_flag',
      'o.delivered_at',
      'o.created_at',
      'o.updated_at',
      'c.phone as customer_phone',
      'c.full_name as customer_name',
    );
}

function isPgUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === '23505';
}

export async function createOrder(
  user: TenantUserContext,
  idempotencyKey: string,
  input: CreateOrderBody,
): Promise<{ order: OrderDto; created: boolean }> {
  const shopId = user.shopId!;

  try {
    return await withTenantTx(user, async (trx) => {
      const existing = await selectOrderJoined(trx)
        .where('o.idempotency_key', idempotencyKey)
        .first();

      if (existing) {
        return { order: mapOrderRow(existing), created: false };
      }

      const { customerId, addressId } = await upsertCustomerAndAddressInTx(trx, {
        shopId,
        customerPhone: input.customerPhone,
        customerName: input.customerName,
        addressId: input.addressId,
        addressLabel: input.addressLabel,
        addressText: input.addressText,
        location: input.location,
        coordSource: input.coordSource,
        deliveryNote: input.deliveryNote,
        saveAddressMode: input.saveAddressMode,
      });

      const [inserted] = await trx('orders')
        .insert({
          shop_id: shopId,
          customer_id: customerId,
          address_id: addressId,
          idempotency_key: idempotencyKey,
          status: OrderStatus.CREATED,
          cod_amount: input.codAmount,
          shipping_fee: input.shippingFee,
          shipping_payer: input.shippingPayer,
          time_window_start: input.timeWindowStart ?? null,
          time_window_end: input.timeWindowEnd ?? null,
          delivery_address_text: input.addressText,
          delivery_location: trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [
            input.location.lng,
            input.location.lat,
          ]),
          delivery_note: input.deliveryNote ?? null,
        })
        .returning<{ id: string }[]>('id');

      const createdRow = await selectOrderJoined(trx).where('o.id', inserted!.id).first();
      return { order: mapOrderRow(createdRow!), created: true };
    });
  } catch (err) {
    // Handle concurrent duplicate Idempotency-Key race safely by returning existing order
    if (isPgUniqueViolation(err)) {
      const existing = await withTenantTx(user, async (trx) => {
        return selectOrderJoined(trx).where('o.id', trx.raw('o.id')).where('o.idempotency_key', idempotencyKey).first();
      });
      if (existing) {
        return { order: mapOrderRow(existing), created: false };
      }
    }
    throw err;
  }
}

export async function listOrders(
  user: TenantUserContext,
  query: ListOrdersQuery,
): Promise<{ items: OrderDto[]; total: number }> {
  return withTenantTx(user, async (trx) => {
    const filterBuilder = (qb: Knex.QueryBuilder) => {
      if (user.role === Role.SHIPPER) {
        qb.where('o.assigned_shipper_id', user.id);
      } else if (query.shipperId) {
        qb.where('o.assigned_shipper_id', query.shipperId);
      }
      if (query.status) {
        qb.where('o.status', query.status);
      }
    };

    const countRow = await trx('orders as o')
      .modify(filterBuilder)
      .count<{ count: number }>('* as count')
      .first();

    const rows = (await selectOrderJoined(trx)
      .modify(filterBuilder)
      .orderBy('o.created_at', 'desc')
      .limit(query.limit)
      .offset((query.page - 1) * query.limit)) as OrderJoinRow[];

    const now = new Date();
    return {
      items: rows.map((row) => applyOrderPiiMask(mapOrderRow(row), user.role, now)),
      total: Number(countRow?.count ?? 0),
    };
  });
}

export async function getOrderById(user: TenantUserContext, orderId: string): Promise<OrderDto> {
  return withTenantTx(user, async (trx) => {
    const query = selectOrderJoined(trx).where('o.id', orderId);
    if (user.role === Role.SHIPPER) {
      query.where('o.assigned_shipper_id', user.id);
    }

    const row = await query.first();
    if (!row) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Order not found');
    }

    return applyOrderPiiMask(mapOrderRow(row), user.role);
  });
}

export async function updateOrderStatus(
  user: TenantUserContext,
  orderId: string,
  input: UpdateOrderStatusBody,
): Promise<{ id: string; status: OrderStatus; syncConflictFlag: boolean }> {
  return withTenantTx(user, async (trx) => {
    const existing = await trx('orders')
      .where({ id: orderId })
      .forUpdate()
      .first<{
        id: string;
        shop_id: string;
        address_id: string | null;
        assigned_shipper_id: string | null;
        status: OrderStatus;
        pod_photo_key: string | null;
        fail_reason: string | null;
        sync_conflict_flag: boolean;
        delivered_at: Date | null;
      }>();

    if (!existing) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Order not found');
    }

    if (user.role === Role.SHIPPER) {
      if (existing.assigned_shipper_id !== user.id) {
        throw new AppError(403, ErrorCode.FORBIDDEN, 'Order is not assigned to this shipper');
      }
      if (
        existing.status === OrderStatus.DELIVERED ||
        existing.status === OrderStatus.CANCELLED
      ) {
        throw new AppError(
          409,
          ErrorCode.INVALID_ORDER_TRANSITION,
          `Cannot transition order from ${existing.status} to ${input.status}`,
        );
      }
    }

    const patch: Record<string, unknown> = {
      status: input.status,
      updated_at: trx.fn.now(),
    };
    if (input.podPhotoKey !== undefined) {
      patch.pod_photo_key = input.podPhotoKey;
    }
    if (input.failReason !== undefined) {
      patch.fail_reason = input.failReason;
    }
    if (input.status === OrderStatus.DELIVERED && !existing.delivered_at) {
      patch.delivered_at = input.clientTimestamp ? new Date(input.clientTimestamp) : trx.fn.now();
    }

    await trx('orders').where({ id: orderId }).update(patch);

    if (input.updateCustomerCoord && input.verifiedLocation && existing.address_id) {
      await trx('customer_addresses')
        .where({ id: existing.address_id })
        .update({
          location: trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [
            input.verifiedLocation.lng,
            input.verifiedLocation.lat,
          ]),
          coord_source: CoordSource.SHIPPER_VERIFIED,
          updated_at: trx.fn.now(),
        });
    }

    // Per AGENTS.md 3.3.5: log mutations of already-delivered orders or cancellations
    if (
      existing.status === OrderStatus.DELIVERED ||
      input.status === OrderStatus.CANCELLED
    ) {
      await writeAuditLog(trx, {
        shopId: existing.shop_id,
        actorId: user.id ?? null,
        action: 'ORDER_STATUS_OVERRIDDEN',
        entityType: 'ORDER',
        entityId: existing.id,
        oldValue: {
          status: existing.status,
          podPhotoKey: existing.pod_photo_key,
          failReason: existing.fail_reason,
        },
        newValue: {
          status: input.status,
          podPhotoKey: input.podPhotoKey ?? existing.pod_photo_key,
          failReason: input.failReason ?? existing.fail_reason,
        },
      });
    }

    return {
      id: existing.id,
      status: input.status,
      syncConflictFlag: existing.sync_conflict_flag,
    };
  });
}

export interface ReassignOrderResult {
  orderId: string;
  fromShipperId: string | null;
  toShipperId: string;
  updatedRoutes: string[];
}

export async function reassignOrder(
  user: TenantUserContext,
  orderId: string,
  input: ReassignOrderBody,
): Promise<ReassignOrderResult> {
  return withTenantTx(user, async (trx) => {
    const order = await trx('orders')
      .where({ id: orderId })
      .forUpdate()
      .first<{
        id: string;
        shop_id: string;
        status: OrderStatus;
        assigned_shipper_id: string | null;
        route_id: string | null;
      }>();

    if (!order) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Order not found');
    }

    if (order.status === OrderStatus.DELIVERED) {
      throw new AppError(
        409,
        ErrorCode.ORDER_ALREADY_DELIVERED,
        'Cannot reassign an already delivered order',
      );
    }

    if (order.status === OrderStatus.CANCELLED) {
      throw new AppError(
        409,
        ErrorCode.INVALID_ORDER_TRANSITION,
        'Cannot reassign a cancelled order',
      );
    }

    const targetShipper = await trx('users')
      .where({ id: input.toShipperId, role: Role.SHIPPER })
      .first<{ id: string; is_active: boolean }>('id', 'is_active');

    if (!targetShipper) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Target shipper not found');
    }

    if (!targetShipper.is_active) {
      throw new AppError(400, ErrorCode.BAD_REQUEST, 'Target shipper is inactive');
    }

    const updatedRoutes: string[] = [];
    const fromShipperId = order.assigned_shipper_id;
    const oldRouteId = order.route_id;

    // Remove order from previous shipper's route_stops
    if (oldRouteId) {
      await trx('route_stops').where({ route_id: oldRouteId, order_id: order.id }).del();
      updatedRoutes.push(oldRouteId);
    }

    // Attach order to target shipper's current active/planned route if one exists
    const targetRoute = await trx('routes')
      .where({ shipper_id: input.toShipperId })
      .whereIn('status', [RouteStatus.IN_PROGRESS, RouteStatus.PLANNED])
      .orderBy('created_at', 'desc')
      .first<{ id: string }>('id');

    let newRouteId: string | null = null;
    if (targetRoute) {
      newRouteId = targetRoute.id;
      const maxStopRow = await trx('route_stops')
        .where({ route_id: newRouteId })
        .max<{ max_order: number | null }>('stop_order as max_order')
        .first();
      const nextStopOrder = Number(maxStopRow?.max_order ?? 0) + 1;

      await trx('route_stops')
        .insert({
          shop_id: order.shop_id,
          route_id: newRouteId,
          order_id: order.id,
          stop_order: nextStopOrder,
        })
        .onConflict(['route_id', 'order_id'])
        .merge({ stop_order: nextStopOrder });

      if (!updatedRoutes.includes(newRouteId)) {
        updatedRoutes.push(newRouteId);
      }
    }

    const nextStatus =
      order.status === OrderStatus.CREATED ? OrderStatus.ASSIGNED : order.status;

    await trx('orders').where({ id: order.id }).update({
      assigned_shipper_id: input.toShipperId,
      route_id: newRouteId,
      status: nextStatus,
      updated_at: trx.fn.now(),
    });

    await trx('order_reassignments').insert({
      shop_id: order.shop_id,
      order_id: order.id,
      from_shipper_id: fromShipperId,
      to_shipper_id: input.toShipperId,
      reassigned_by: user.id!,
      reason: input.reason ?? null,
    });

    await writeAuditLog(trx, {
      shopId: order.shop_id,
      actorId: user.id ?? null,
      action: 'ORDER_REASSIGNED',
      entityType: 'ORDER',
      entityId: order.id,
      oldValue: {
        assignedShipperId: fromShipperId,
        routeId: oldRouteId,
        status: order.status,
      },
      newValue: {
        assignedShipperId: input.toShipperId,
        routeId: newRouteId,
        status: nextStatus,
        reason: input.reason ?? null,
      },
    });

    return {
      orderId: order.id,
      fromShipperId,
      toShipperId: input.toShipperId,
      updatedRoutes,
    };
  });
}

export interface SyncBatchProcessedItem {
  idempotencyKey: string;
  orderId: string;
  status: OrderStatus;
}

export interface SyncBatchConflictItem {
  idempotencyKey: string;
  orderId: string;
  resolution: 'POD_WINS' | 'SERVER_WINS' | 'NOT_FOUND';
  syncConflictFlag: boolean;
}

export interface SyncBatchResult {
  processed: SyncBatchProcessedItem[];
  conflicts: SyncBatchConflictItem[];
}

/**
 * Processes offline shipper queue events with POD-wins conflict resolution (PRD UC-06):
 * If Shipper A delivered offline with a POD photo after the Shop Owner reassigned the order
 * to Shipper B, Shipper A's DELIVERED + POD wins, the stop is removed from Shipper B's route,
 * `sync_conflict_flag` is set to `true`, and an append-only `audit_logs` entry is recorded.
 */
export async function syncOrderBatch(
  user: TenantUserContext,
  events: SyncBatchEvent[],
): Promise<SyncBatchResult> {
  const shipperId = user.id!;

  return withTenantTx(user, async (trx) => {
    const processed: SyncBatchProcessedItem[] = [];
    const conflicts: SyncBatchConflictItem[] = [];

    for (const event of events) {
      const order = await trx('orders')
        .where({ id: event.orderId })
        .forUpdate()
        .first<{
          id: string;
          shop_id: string;
          address_id: string | null;
          assigned_shipper_id: string | null;
          route_id: string | null;
          status: OrderStatus;
          pod_photo_key: string | null;
          sync_conflict_flag: boolean;
          delivered_at: Date | null;
        }>();

      if (!order) {
        conflicts.push({
          idempotencyKey: event.idempotencyKey,
          orderId: event.orderId,
          resolution: 'NOT_FOUND',
          syncConflictFlag: false,
        });
        continue;
      }

      // Conflict path: order is currently assigned to a different shipper
      if (order.assigned_shipper_id !== shipperId) {
        const priorReassignment = await trx('order_reassignments')
          .where({ order_id: order.id, from_shipper_id: shipperId })
          .first<{ id: string }>('id');

        const canApplyPodWins =
          Boolean(priorReassignment) &&
          event.action === OrderStatus.DELIVERED &&
          Boolean(event.podPhotoKey) &&
          order.status !== OrderStatus.DELIVERED &&
          order.status !== OrderStatus.CANCELLED;

        if (canApplyPodWins) {
          const displacedShipperId = order.assigned_shipper_id;
          const displacedRouteId = order.route_id;

          // Remove stop from new shipper's route
          await trx('route_stops').where({ order_id: order.id }).del();

          await trx('orders').where({ id: order.id }).update({
            status: OrderStatus.DELIVERED,
            assigned_shipper_id: shipperId,
            route_id: null,
            pod_photo_key: event.podPhotoKey!,
            delivered_at: new Date(event.clientTimestamp),
            sync_conflict_flag: true,
            updated_at: trx.fn.now(),
          });

          if (event.updateCustomerCoord && event.verifiedLocation && order.address_id) {
            await trx('customer_addresses')
              .where({ id: order.address_id })
              .update({
                location: trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [
                  event.verifiedLocation.lng,
                  event.verifiedLocation.lat,
                ]),
                coord_source: CoordSource.SHIPPER_VERIFIED,
                updated_at: trx.fn.now(),
              });
          }

          await writeAuditLog(trx, {
            shopId: order.shop_id,
            actorId: shipperId,
            action: 'OFFLINE_SYNC_CONFLICT_POD_WINS',
            entityType: 'ORDER',
            entityId: order.id,
            oldValue: {
              assignedShipperId: displacedShipperId,
              routeId: displacedRouteId,
              status: order.status,
            },
            newValue: {
              assignedShipperId: shipperId,
              routeId: null,
              status: OrderStatus.DELIVERED,
              podPhotoKey: event.podPhotoKey,
              resolution: 'POD_WINS',
              idempotencyKey: event.idempotencyKey,
            },
          });

          conflicts.push({
            idempotencyKey: event.idempotencyKey,
            orderId: order.id,
            resolution: 'POD_WINS',
            syncConflictFlag: true,
          });
        } else {
          conflicts.push({
            idempotencyKey: event.idempotencyKey,
            orderId: order.id,
            resolution: 'SERVER_WINS',
            syncConflictFlag: order.sync_conflict_flag,
          });
        }
        continue;
      }

      // Normal offline sync path (order is assigned to this shipper)
      const isIdempotentReplay =
        order.status === event.action &&
        (event.action !== OrderStatus.DELIVERED ||
          order.pod_photo_key === (event.podPhotoKey ?? null));

      if (!isIdempotentReplay) {
        const patch: Record<string, unknown> = {
          status: event.action,
          updated_at: trx.fn.now(),
        };
        if (event.podPhotoKey !== undefined) {
          patch.pod_photo_key = event.podPhotoKey;
        }
        if (event.failReason !== undefined) {
          patch.fail_reason = event.failReason;
        }
        if (event.action === OrderStatus.DELIVERED) {
          patch.delivered_at = new Date(event.clientTimestamp);
        }

        await trx('orders').where({ id: order.id }).update(patch);

        if (event.updateCustomerCoord && event.verifiedLocation && order.address_id) {
          await trx('customer_addresses')
            .where({ id: order.address_id })
            .update({
              location: trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [
                event.verifiedLocation.lng,
                event.verifiedLocation.lat,
              ]),
              coord_source: CoordSource.SHIPPER_VERIFIED,
              updated_at: trx.fn.now(),
            });
        }
      }

      processed.push({
        idempotencyKey: event.idempotencyKey,
        orderId: order.id,
        status: event.action,
      });
    }

    return { processed, conflicts };
  });
}
