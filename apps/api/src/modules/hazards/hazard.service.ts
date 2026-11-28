import { ErrorCode, Role, type HazardType, type LatLng } from '@sme/shared-contracts';
import { AppError } from '../../common/errors.js';
import { withTenantTx, type TenantUserContext } from '../../config/db.js';
import { writeAuditLog } from '../audit/audit.service.js';
import { enqueuePushJob, type PushJobEnqueuer } from '../notifications/push.queue.js';
import type { CreateHazardBody } from './hazard.schema.js';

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

interface HazardRow {
  id: string;
  shop_id: string;
  reported_by: string;
  hazard_type: HazardType;
  lat: number;
  lng: number;
  area_geojson: string | GeoJsonPolygon;
  photo_key: string | null;
  is_active: boolean;
  expires_at: Date;
  dismissed_by: string | null;
  dismissed_at: Date | null;
  created_at: Date;
}

export interface HazardServiceDeps {
  enqueuePush?: PushJobEnqueuer;
}

function parseGeoJsonPolygon(raw: string | GeoJsonPolygon): GeoJsonPolygon {
  return typeof raw === 'string' ? (JSON.parse(raw) as GeoJsonPolygon) : raw;
}

function mapHazardRow(row: HazardRow): HazardZoneDto {
  return {
    id: row.id,
    shopId: row.shop_id,
    reportedBy: row.reported_by,
    hazardType: row.hazard_type,
    centerPoint: { lat: Number(row.lat), lng: Number(row.lng) },
    area: parseGeoJsonPolygon(row.area_geojson),
    photoKey: row.photo_key,
    isActive: row.is_active,
    expiresAt: new Date(row.expires_at).toISOString(),
    dismissedBy: row.dismissed_by,
    dismissedAt: row.dismissed_at ? new Date(row.dismissed_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export async function reportHazardZone(
  user: TenantUserContext,
  input: CreateHazardBody,
  deps: HazardServiceDeps = {},
): Promise<HazardZoneDto> {
  const shopId = user.shopId!;
  const reporterId = user.id!;

  const { hazard, peerTokens } = await withTenantTx(user, async (trx) => {
    const [inserted] = await trx('hazard_zones')
      .insert({
        shop_id: shopId,
        reported_by: reporterId,
        hazard_type: input.hazardType,
        center_point: trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [
          input.location.lng,
          input.location.lat,
        ]),
        // 8 quad_segs = clean 32-vertex geodesic buffer polygon suitable for PostGIS GiST & ORS avoid_polygons
        area: trx.raw(
          'ST_Buffer(ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography, ?, 8)',
          [input.location.lng, input.location.lat, input.radiusMeters],
        ),
        photo_key: input.photoKey ?? null,
        is_active: true,
        expires_at: trx.raw("NOW() + make_interval(mins => ?)", [input.ttlMinutes]),
      })
      .returning<{ id: string }[]>('id');

    const row = await trx('hazard_zones')
      .where({ id: inserted!.id })
      .select<HazardRow>(
        'id',
        'shop_id',
        'reported_by',
        'hazard_type',
        trx.raw('ST_Y(center_point::geometry) AS lat'),
        trx.raw('ST_X(center_point::geometry) AS lng'),
        trx.raw('ST_AsGeoJSON(area) AS area_geojson'),
        'photo_key',
        'is_active',
        'expires_at',
        'dismissed_by',
        'dismissed_at',
        'created_at',
      )
      .first();

    const shippers = await trx('users')
      .where({ role: Role.SHIPPER, is_active: true })
      .whereNot('id', reporterId)
      .whereNotNull('fcm_token')
      .select<{ fcm_token: string }[]>('fcm_token');

    return {
      hazard: mapHazardRow(row!),
      peerTokens: shippers.map((s) => s.fcm_token),
    };
  });

  const enqueue = deps.enqueuePush ?? enqueuePushJob;
  await enqueue({
    type: 'HAZARD_ALERT',
    shopId,
    hazardId: hazard.id,
    hazardType: hazard.hazardType,
    center: hazard.centerPoint,
    tokens: peerTokens,
  });

  return hazard;
}

export async function listActiveHazards(user: TenantUserContext): Promise<HazardZoneDto[]> {
  return withTenantTx(user, async (trx) => {
    const rows = await trx('hazard_zones')
      .where('is_active', true)
      .andWhere('expires_at', '>', trx.fn.now())
      .select<HazardRow[]>(
        'id',
        'shop_id',
        'reported_by',
        'hazard_type',
        trx.raw('ST_Y(center_point::geometry) AS lat'),
        trx.raw('ST_X(center_point::geometry) AS lng'),
        trx.raw('ST_AsGeoJSON(area) AS area_geojson'),
        'photo_key',
        'is_active',
        'expires_at',
        'dismissed_by',
        'dismissed_at',
        'created_at',
      )
      .orderBy('created_at', 'desc');

    return rows.map(mapHazardRow);
  });
}

export async function dismissHazardZone(
  user: TenantUserContext,
  hazardId: string,
): Promise<{ id: string; isActive: false; dismissedAt: string }> {
  return withTenantTx(user, async (trx) => {
    const existing = await trx('hazard_zones')
      .where({ id: hazardId })
      .forUpdate()
      .first<{ id: string; shop_id: string; is_active: boolean; hazard_type: HazardType }>();

    if (!existing) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Hazard zone not found');
    }

    const [updated] = await trx('hazard_zones')
      .where({ id: hazardId })
      .update({
        is_active: false,
        dismissed_by: user.id!,
        dismissed_at: trx.fn.now(),
      })
      .returning<{ id: string; dismissed_at: Date }[]>(['id', 'dismissed_at']);

    await writeAuditLog(trx, {
      shopId: existing.shop_id,
      actorId: user.id ?? null,
      action: 'HAZARD_DISMISSED',
      entityType: 'HAZARD_ZONE',
      entityId: existing.id,
      oldValue: { isActive: existing.is_active, hazardType: existing.hazard_type },
      newValue: { isActive: false, dismissedBy: user.id },
    });

    return {
      id: updated!.id,
      isActive: false,
      dismissedAt: new Date(updated!.dismissed_at).toISOString(),
    };
  });
}
