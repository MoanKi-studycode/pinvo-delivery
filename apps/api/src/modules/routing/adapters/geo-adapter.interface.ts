import type { LatLng } from '@sme/shared-contracts';

export interface GeoJsonPolygon {
  type: 'Polygon';
  coordinates: number[][][];
}

export interface GeoJsonMultiPolygon {
  type: 'MultiPolygon';
  coordinates: number[][][][];
}

export interface RouteRequest {
  coordinates: LatLng[];
  avoidPolygons?: GeoJsonMultiPolygon | null;
}

export interface RouteResult {
  geometry: string;
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  legDurationsSeconds: number[];
  provider: 'ors' | 'goong' | 'vietmap' | 'haversine-fallback';
}

export interface GeocodeResult {
  location: LatLng;
  formattedAddress: string;
  provider: 'goong' | 'vietmap' | 'ors';
}

export interface IGeoAdapter {
  readonly name: 'goong' | 'vietmap' | 'ors';
  calculateRoute(req: RouteRequest): Promise<RouteResult>;
  geocodeAddress?(address: string): Promise<GeocodeResult | null>;
}
