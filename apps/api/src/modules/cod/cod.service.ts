import {
  CodSettlementStatus,
  ErrorCode,
  OrderStatus,
  Role,
  ShippingPayer,
} from '@sme/shared-contracts';
import { AppError } from '../../common/errors.js';
import { withTenantTx, type TenantUserContext } from '../../config/db.js';
import { writeAuditLog } from '../audit/audit.service.js';
import type {
  ConfirmCodSettlementBody,
  ListCodSettlementsQuery,
  SubmitCodSettlementBody,
} from './cod.schema.js';

interface CodSettlementRow {
  id: string;
  shop_id: string;
  shipper_id: string;
  route_id: string | null;
  settlement_date: Date | string;
  total_cod_goods: number;
  total_shipping_collected: number;
  status: CodSettlementStatus;
  submitted_at: Date;
  confirmed_by: string | null;
  confirmed_at: Date | null;
  note: string | null;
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

function formatDateOnly(value: Date | string): string {
  if (typeof value === 'string') return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

function getTodayHoChiMinhDate(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

function mapSettlementRow(row: CodSettlementRow): CodSettlementDto {
  return {
    id: row.id,
    shopId: row.shop_id,
    shipperId: row.shipper_id,
    routeId: row.route_id,
    settlementDate: formatDateOnly(row.settlement_date),
    totalCodGoods: Number(row.total_cod_goods),
    totalShippingCollected: Number(row.total_shipping_collected),
    status: row.status,
    submittedAt: new Date(row.submitted_at).toISOString(),
    confirmedBy: row.confirmed_by,
    confirmedAt: row.confirmed_at ? new Date(row.confirmed_at).toISOString() : null,
    note: row.note,
  };
}

export async function submitCodSettlement(
  user: TenantUserContext,
  input: SubmitCodSettlementBody,
): Promise<CodSettlementDto> {
  const shipperId = user.id!;
  const shopId = user.shopId!;

  return withTenantTx(user, async (trx) => {
    let settlementDate = input.settlementDate ?? getTodayHoChiMinhDate();

    if (input.routeId) {
      const route = await trx('routes')
        .where({ id: input.routeId, shipper_id: shipperId })
        .first<{ id: string; trip_date: Date | string }>('id', 'trip_date');
      if (!route) {
        throw new AppError(404, ErrorCode.NOT_FOUND, 'Route not found for this shipper');
      }
      if (!input.settlementDate) {
        settlementDate = formatDateOnly(route.trip_date);
      }
    }

    // Aggregate strictly in PostgreSQL BIGINT (VND integer) separating goods COD vs RECEIVER shipping fee
    const ordersQuery = trx('orders')
      .where({
        assigned_shipper_id: shipperId,
        status: OrderStatus.DELIVERED,
      });

    if (input.routeId) {
      ordersQuery.where('route_id', input.routeId);
    } else {
      ordersQuery.whereRaw(
        "(delivered_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = ?::date",
        [settlementDate],
      );
    }

    const totals = await ordersQuery
      .select<{
        total_cod_goods: number;
        total_shipping_collected: number;
        delivered_count: number;
      }>(
        trx.raw('COALESCE(SUM(cod_amount), 0)::bigint AS total_cod_goods'),
        trx.raw(
          `COALESCE(SUM(CASE WHEN shipping_payer = ? THEN shipping_fee ELSE 0 END), 0)::bigint AS total_shipping_collected`,
          [ShippingPayer.RECEIVER],
        ),
        trx.raw('COUNT(*)::bigint AS delivered_count'),
      )
      .first();

    const totalCodGoods = Number(totals?.total_cod_goods ?? 0);
    const totalShippingCollected = Number(totals?.total_shipping_collected ?? 0);
    const deliveredCount = Number(totals?.delivered_count ?? 0);

    const [inserted] = await trx('cod_settlements')
      .insert({
        shop_id: shopId,
        shipper_id: shipperId,
        route_id: input.routeId ?? null,
        settlement_date: settlementDate,
        total_cod_goods: totalCodGoods,
        total_shipping_collected: totalShippingCollected,
        status: CodSettlementStatus.SHIPPER_SUBMITTED,
        note: input.note ?? null,
      })
      .returning<CodSettlementRow[]>('*');

    await writeAuditLog(trx, {
      shopId,
      actorId: shipperId,
      action: 'COD_SETTLEMENT_SUBMITTED',
      entityType: 'COD_SETTLEMENT',
      entityId: inserted!.id,
      newValue: {
        routeId: input.routeId ?? null,
        settlementDate,
        totalCodGoods,
        totalShippingCollected,
        deliveredCount,
      },
    });

    return mapSettlementRow(inserted!);
  });
}

export async function confirmCodSettlement(
  user: TenantUserContext,
  settlementId: string,
  input?: ConfirmCodSettlementBody,
): Promise<CodSettlementDto> {
  return withTenantTx(user, async (trx) => {
    const existing = await trx('cod_settlements')
      .where({ id: settlementId })
      .forUpdate()
      .first<CodSettlementRow>();

    if (!existing) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'COD settlement not found');
    }

    if (existing.status === CodSettlementStatus.SHOP_CONFIRMED) {
      throw new AppError(409, ErrorCode.CONFLICT, 'COD settlement has already been confirmed');
    }

    const [updated] = await trx('cod_settlements')
      .where({ id: settlementId })
      .update({
        status: CodSettlementStatus.SHOP_CONFIRMED,
        confirmed_by: user.id!,
        confirmed_at: trx.fn.now(),
        ...(input?.note !== undefined ? { note: input.note } : {}),
      })
      .returning<CodSettlementRow[]>('*');

    await writeAuditLog(trx, {
      shopId: existing.shop_id,
      actorId: user.id ?? null,
      action: 'COD_SETTLEMENT_CONFIRMED',
      entityType: 'COD_SETTLEMENT',
      entityId: existing.id,
      oldValue: {
        status: existing.status,
      },
      newValue: {
        status: CodSettlementStatus.SHOP_CONFIRMED,
        totalCodGoods: Number(existing.total_cod_goods),
        totalShippingCollected: Number(existing.total_shipping_collected),
        confirmedBy: user.id,
        note: input?.note ?? existing.note,
      },
    });

    return mapSettlementRow(updated!);
  });
}

export async function listCodSettlements(
  user: TenantUserContext,
  query: ListCodSettlementsQuery,
): Promise<{ items: CodSettlementDto[]; total: number }> {
  return withTenantTx(user, async (trx) => {
    const base = trx('cod_settlements');
    if (user.role === Role.SHIPPER) {
      base.where('shipper_id', user.id);
    } else if (query.shipperId) {
      base.where('shipper_id', query.shipperId);
    }
    if (query.status) {
      base.where('status', query.status);
    }
    if (query.settlementDate) {
      base.where('settlement_date', query.settlementDate);
    }

    const countRow = await base.clone().count<{ count: number }>('* as count').first();
    const rows = (await base
      .clone()
      .select('*')
      .orderBy('submitted_at', 'desc')
      .limit(query.limit)
      .offset((query.page - 1) * query.limit)) as CodSettlementRow[];

    return {
      items: rows.map(mapSettlementRow),
      total: Number(countRow?.count ?? 0),
    };
  });
}
