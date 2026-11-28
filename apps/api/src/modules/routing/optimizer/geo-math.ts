import type { LatLng } from '@sme/shared-contracts';
import type {
  GeoJsonMultiPolygon,
  GeoJsonPolygon,
  RouteResult,
} from '../adapters/geo-adapter.interface.js';

const EARTH_RADIUS_METERS = 6_371_000;
const ROAD_TORTUOSITY_FACTOR = 1.25;
const DEFAULT_URBAN_MOTORBIKE_KMH = 25;

export function haversineDistanceMeters(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function estimateTravelSeconds(
  distanceMeters: number,
  avgSpeedKmh: number = DEFAULT_URBAN_MOTORBIKE_KMH,
): number {
  const speedMps = (avgSpeedKmh * 1000) / 3600;
  return Math.round(distanceMeters / speedMps);
}

function encodeSignedValue(value: number): string {
  let v = value < 0 ? ~(value << 1) : value << 1;
  let encoded = '';
  while (v >= 0x20) {
    encoded += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
    v >>= 5;
  }
  encoded += String.fromCharCode(v + 63);
  return encoded;
}

/**
 * Encodes an array of `{ lat, lng }` points into standard Google Encoded Polyline (precision 5).
 */
export function encodePolyline(points: LatLng[]): string {
  let prevLat = 0;
  let prevLng = 0;
  let result = '';

  for (const pt of points) {
    const latE5 = Math.round(pt.lat * 1e5);
    const lngE5 = Math.round(pt.lng * 1e5);
    result += encodeSignedValue(latE5 - prevLat);
    result += encodeSignedValue(lngE5 - prevLng);
    prevLat = latE5;
    prevLng = lngE5;
  }

  return result;
}

export function buildAvoidMultiPolygon(polygons: GeoJsonPolygon[]): GeoJsonMultiPolygon | null {
  if (polygons.length === 0) return null;
  return {
    type: 'MultiPolygon',
    coordinates: polygons.map((p) => p.coordinates),
  };
}

export function buildHaversineRouteFallback(coordinates: LatLng[]): RouteResult {
  if (coordinates.length < 2) {
    return {
      geometry: encodePolyline(coordinates),
      totalDistanceMeters: 0,
      totalDurationSeconds: 0,
      legDurationsSeconds: [],
      provider: 'haversine-fallback',
    };
  }

  const legDurationsSeconds: number[] = [];
  let totalDistanceMeters = 0;

  for (let i = 0; i < coordinates.length - 1; i += 1) {
    const legDist = Math.round(
      haversineDistanceMeters(coordinates[i]!, coordinates[i + 1]!) * ROAD_TORTUOSITY_FACTOR,
    );
    totalDistanceMeters += legDist;
    legDurationsSeconds.push(estimateTravelSeconds(legDist));
  }

  const totalDurationSeconds = legDurationsSeconds.reduce((sum, s) => sum + s, 0);

  return {
    geometry: encodePolyline(coordinates),
    totalDistanceMeters,
    totalDurationSeconds,
    legDurationsSeconds,
    provider: 'haversine-fallback',
  };
}
