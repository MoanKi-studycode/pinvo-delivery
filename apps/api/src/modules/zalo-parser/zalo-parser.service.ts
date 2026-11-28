import { CoordSource, type LatLng } from '@sme/shared-contracts';
import { AppError } from '../../common/errors.js';
import { assertUrlAllowedByAllowlist, resolveSafeMapUrl } from '../../common/ssrf-guard.js';
import { withTenantTx, type TenantUserContext } from '../../config/db.js';
import {
  cleanZaloNote,
  extractCoordinatesFromUrl,
  extractFirstUrl,
  extractVietnamesePhone,
} from './zalo-parser.utils.js';

export interface MatchedCustomerDto {
  id: string;
  fullName: string | null;
  defaultAddress: {
    id: string;
    label: string;
    addressText: string;
    location: LatLng;
  } | null;
}

export interface ParseZaloResult {
  phone: string | null;
  note: string;
  location: LatLng | null;
  coordSource: CoordSource | null;
  matchedCustomer: MatchedCustomerDto | null;
  distanceWarningMeters: number | null;
}

export interface ParseZaloDependencies {
  resolveUrl?: (url: string) => Promise<string>;
}

export async function parseZaloMessage(
  user: TenantUserContext,
  rawText: string,
  deps: ParseZaloDependencies = {},
): Promise<ParseZaloResult> {
  const resolveUrl = deps.resolveUrl ?? resolveSafeMapUrl;

  const phoneMatch = extractVietnamesePhone(rawText);
  const extractedUrl = extractFirstUrl(rawText);
  const phone = phoneMatch?.normalized ?? null;
  const note = cleanZaloNote(rawText, phoneMatch?.matchedRaw, extractedUrl);

  let location: LatLng | null = null;

  if (extractedUrl) {
    // Always enforce strict domain allowlist first (blocks evil domains & IP literals with 400 SSRF_BLOCKED_URL)
    assertUrlAllowedByAllowlist(extractedUrl);

    const directCoords = extractCoordinatesFromUrl(extractedUrl);
    if (directCoords) {
      location = directCoords;
    } else {
      try {
        const expandedUrl = await resolveUrl(extractedUrl);
        location = extractCoordinatesFromUrl(expandedUrl);
      } catch (err) {
        // Security violations (SSRF_BLOCKED_URL) MUST propagate as 400
        if (err instanceof AppError) {
          throw err;
        }
        // Broken / timed-out short links degrade gracefully to location: null while preserving phone & note
        location = null;
      }
    }
  }

  let matchedCustomer: MatchedCustomerDto | null = null;
  let distanceWarningMeters: number | null = null;

  if (phone) {
    await withTenantTx(user, async (trx) => {
      const customer = await trx('customers')
        .where({ phone })
        .select<{ id: string; full_name: string | null } | undefined>('id', 'full_name')
        .first();

      if (!customer) return;

      const addressQuery = trx('customer_addresses')
        .where({ customer_id: customer.id })
        .select<{
          id: string;
          label: string;
          address_text: string;
          lat: number;
          lng: number;
          distance_m: number | null;
        }>(
          'id',
          'label',
          'address_text',
          trx.raw('ST_Y(location::geometry) AS lat'),
          trx.raw('ST_X(location::geometry) AS lng'),
          location
            ? trx.raw(
                'ROUND(ST_Distance(location, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography))::int AS distance_m',
                [location.lng, location.lat],
              )
            : trx.raw('NULL::int AS distance_m'),
        )
        .orderBy('is_default', 'desc')
        .orderBy('updated_at', 'desc')
        .first();

      const addr = await addressQuery;

      matchedCustomer = {
        id: customer.id,
        fullName: customer.full_name,
        defaultAddress: addr
          ? {
              id: addr.id,
              label: addr.label,
              addressText: addr.address_text,
              location: { lat: Number(addr.lat), lng: Number(addr.lng) },
            }
          : null,
      };

      if (addr && addr.distance_m !== null) {
        distanceWarningMeters = Number(addr.distance_m);
      }
    });
  }

  return {
    phone,
    note,
    location,
    coordSource: location ? CoordSource.ZALO_LINK : null,
    matchedCustomer,
    distanceWarningMeters,
  };
}
