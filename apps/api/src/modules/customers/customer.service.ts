import type { Knex } from 'knex';
import { ErrorCode, type CoordSource, type LatLng } from '@sme/shared-contracts';
import { AppError } from '../../common/errors.js';
import { withTenantTx, type TenantUserContext } from '../../config/db.js';
import type { CreateCustomerAddressBody, ListCustomersQuery } from './customer.schema.js';

export interface CustomerAddressDto {
  id: string;
  customerId: string;
  label: string;
  addressText: string;
  location: LatLng;
  coordSource: CoordSource;
  deliveryNote: string | null;
  isDefault: boolean;
  updatedAt: string;
}

export interface CustomerDto {
  id: string;
  phone: string;
  fullName: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

interface AddressRow {
  id: string;
  customer_id: string;
  label: string;
  address_text: string;
  lat: number;
  lng: number;
  coord_source: CoordSource;
  delivery_note: string | null;
  is_default: boolean;
  updated_at: Date;
}

function mapAddressRow(row: AddressRow): CustomerAddressDto {
  return {
    id: row.id,
    customerId: row.customer_id,
    label: row.label,
    addressText: row.address_text,
    location: { lat: Number(row.lat), lng: Number(row.lng) },
    coordSource: row.coord_source,
    deliveryNote: row.delivery_note,
    isDefault: row.is_default,
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export async function listCustomers(
  user: TenantUserContext,
  query: ListCustomersQuery,
): Promise<{ items: CustomerDto[]; total: number }> {
  return withTenantTx(user, async (trx) => {
    const baseQuery = trx('customers');
    if (query.search) {
      const pattern = `%${query.search}%`;
      baseQuery.where((qb) => {
        qb.whereILike('phone', pattern).orWhereILike('full_name', pattern);
      });
    }

    const countRow = await baseQuery.clone().count<{ count: number }>('* as count').first();
    const rows = await baseQuery
      .clone()
      .select<
        {
          id: string;
          phone: string;
          full_name: string | null;
          notes: string | null;
          created_at: Date;
          updated_at: Date;
        }[]
      >('id', 'phone', 'full_name', 'notes', 'created_at', 'updated_at')
      .orderBy('updated_at', 'desc')
      .limit(query.limit)
      .offset((query.page - 1) * query.limit);

    return {
      items: rows.map((row) => ({
        id: row.id,
        phone: row.phone,
        fullName: row.full_name,
        notes: row.notes,
        createdAt: new Date(row.created_at).toISOString(),
        updatedAt: new Date(row.updated_at).toISOString(),
      })),
      total: Number(countRow?.count ?? 0),
    };
  });
}

export async function listCustomerAddresses(
  user: TenantUserContext,
  customerId: string,
): Promise<CustomerAddressDto[]> {
  return withTenantTx(user, async (trx) => {
    const exists = await trx('customers').where({ id: customerId }).first('id');
    if (!exists) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Customer not found');
    }

    const rows = await trx('customer_addresses')
      .where({ customer_id: customerId })
      .select<AddressRow[]>(
        'id',
        'customer_id',
        'label',
        'address_text',
        trx.raw('ST_Y(location::geometry) AS lat'),
        trx.raw('ST_X(location::geometry) AS lng'),
        'coord_source',
        'delivery_note',
        'is_default',
        'updated_at',
      )
      .orderBy('is_default', 'desc')
      .orderBy('updated_at', 'desc');

    return rows.map(mapAddressRow);
  });
}

export async function createCustomerAddress(
  user: TenantUserContext,
  customerId: string,
  input: CreateCustomerAddressBody,
): Promise<CustomerAddressDto> {
  return withTenantTx(user, async (trx) => {
    const customer = await trx('customers')
      .where({ id: customerId })
      .first<{ id: string; shop_id: string }>('id', 'shop_id');
    if (!customer) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Customer not found');
    }

    if (input.isDefault) {
      await trx('customer_addresses')
        .where({ customer_id: customerId, is_default: true })
        .update({ is_default: false });
    }

    const [inserted] = await trx('customer_addresses')
      .insert({
        shop_id: customer.shop_id,
        customer_id: customerId,
        label: input.label,
        address_text: input.addressText,
        location: trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [
          input.location.lng,
          input.location.lat,
        ]),
        coord_source: input.coordSource,
        delivery_note: input.deliveryNote ?? null,
        is_default: input.isDefault,
      })
      .returning<{ id: string }[]>('id');

    const row = await trx('customer_addresses')
      .where({ id: inserted!.id })
      .select<AddressRow>(
        'id',
        'customer_id',
        'label',
        'address_text',
        trx.raw('ST_Y(location::geometry) AS lat'),
        trx.raw('ST_X(location::geometry) AS lng'),
        'coord_source',
        'delivery_note',
        'is_default',
        'updated_at',
      )
      .first();

    return mapAddressRow(row!);
  });
}

export interface UpsertCustomerAddressInput {
  shopId: string;
  customerPhone: string;
  customerName?: string;
  addressId?: string;
  addressLabel?: string;
  addressText: string;
  location: LatLng;
  coordSource: CoordSource;
  deliveryNote?: string;
  saveAddressMode?: 'NEW' | 'UPDATE_EXISTING';
}

/**
 * Transaction helper used during order creation to reuse or cache customer coordinates.
 */
export async function upsertCustomerAndAddressInTx(
  trx: Knex.Transaction,
  input: UpsertCustomerAddressInput,
): Promise<{ customerId: string; addressId: string }> {
  let customer = await trx('customers')
    .where({ shop_id: input.shopId, phone: input.customerPhone })
    .first<{ id: string; full_name: string | null }>('id', 'full_name');

  if (!customer) {
    const [insertedCustomer] = await trx('customers')
      .insert({
        shop_id: input.shopId,
        phone: input.customerPhone,
        full_name: input.customerName ?? null,
      })
      .returning<{ id: string; full_name: string | null }[]>(['id', 'full_name']);
    customer = insertedCustomer!;
  } else if (input.customerName && !customer.full_name) {
    await trx('customers').where({ id: customer.id }).update({
      full_name: input.customerName,
      updated_at: trx.fn.now(),
    });
  }

  // Case 1: Explicit addressId provided
  if (input.addressId) {
    const existingAddr = await trx('customer_addresses')
      .where({ id: input.addressId, customer_id: customer.id })
      .first<{ id: string }>('id');
    if (!existingAddr) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Specified customer address not found');
    }

    if (input.saveAddressMode === 'UPDATE_EXISTING') {
      await trx('customer_addresses')
        .where({ id: existingAddr.id })
        .update({
          address_text: input.addressText,
          location: trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [
            input.location.lng,
            input.location.lat,
          ]),
          coord_source: input.coordSource,
          delivery_note: input.deliveryNote ?? null,
          updated_at: trx.fn.now(),
        });
    }

    return { customerId: customer.id, addressId: existingAddr.id };
  }

  const defaultAddr = await trx('customer_addresses')
    .where({ customer_id: customer.id })
    .orderBy('is_default', 'desc')
    .orderBy('updated_at', 'desc')
    .first<{ id: string }>('id');

  // Case 2: Update existing default address
  if (defaultAddr && input.saveAddressMode === 'UPDATE_EXISTING') {
    await trx('customer_addresses')
      .where({ id: defaultAddr.id })
      .update({
        address_text: input.addressText,
        location: trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [
          input.location.lng,
          input.location.lat,
        ]),
        coord_source: input.coordSource,
        delivery_note: input.deliveryNote ?? null,
        updated_at: trx.fn.now(),
      });
    return { customerId: customer.id, addressId: defaultAddr.id };
  }

  // Case 3: Reuse existing default address unless caller asked for NEW or customer has none
  if (defaultAddr && input.saveAddressMode !== 'NEW') {
    return { customerId: customer.id, addressId: defaultAddr.id };
  }

  // Case 4: Create a new cached address
  const [insertedAddr] = await trx('customer_addresses')
    .insert({
      shop_id: input.shopId,
      customer_id: customer.id,
      label: input.addressLabel ?? 'Nhà riêng',
      address_text: input.addressText,
      location: trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [
        input.location.lng,
        input.location.lat,
      ]),
      coord_source: input.coordSource,
      delivery_note: input.deliveryNote ?? null,
      is_default: !defaultAddr,
    })
    .returning<{ id: string }[]>('id');

  return { customerId: customer.id, addressId: insertedAddr!.id };
}
