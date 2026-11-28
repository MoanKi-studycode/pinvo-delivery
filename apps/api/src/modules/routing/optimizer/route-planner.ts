import type { LatLng } from '@sme/shared-contracts';
import type {
  GeoJsonMultiPolygon,
  IGeoAdapter,
  RouteResult,
} from '../adapters/geo-adapter.interface.js';
import { buildHaversineRouteFallback } from './geo-math.js';

export const HAZARD_FALLBACK_WARNING = 'Tuyến có thể đi qua vùng ngập/kẹt — chú ý quan sát';

export interface PlannedRouteOutput {
  route: RouteResult;
  hasHazardFallback: boolean;
  warning: string | null;
}

export interface RoutePlannerInput {
  coordinates: LatLng[];
  avoidPolygons: GeoJsonMultiPolygon | null;
  primaryHazardAdapter: IGeoAdapter;
  fallbackAdapter?: IGeoAdapter;
}

/**
 * Calculates road route geometry avoiding active hazard polygons via ORS.
 * If ORS fails, times out, or a hazard polygon encloses a delivery stop, automatically
 * falls back to standard non-avoid routing and raises `hasHazardFallback = true` + warning.
 */
export async function planRouteWithHazardFallback(
  input: RoutePlannerInput,
): Promise<PlannedRouteOutput> {
  const hasActiveHazards =
    input.avoidPolygons !== null && input.avoidPolygons.coordinates.length > 0;

  // Step 1: Attempt primary hazard-aware routing (ORS with avoid_polygons when hazards exist)
  try {
    const route = await input.primaryHazardAdapter.calculateRoute({
      coordinates: input.coordinates,
      avoidPolygons: hasActiveHazards ? input.avoidPolygons : null,
    });
    return {
      route,
      hasHazardFallback: false,
      warning: null,
    };
  } catch {
    // Fall through to standard route without avoid_polygons
  }

  // Step 2: Retry without avoid_polygons (via fallback provider or primary without avoid_polygons)
  const fallbackProviders: IGeoAdapter[] = [];
  if (input.fallbackAdapter) {
    fallbackProviders.push(input.fallbackAdapter);
  }
  if (hasActiveHazards && input.fallbackAdapter !== input.primaryHazardAdapter) {
    fallbackProviders.push(input.primaryHazardAdapter);
  }

  for (const adapter of fallbackProviders) {
    try {
      const route = await adapter.calculateRoute({
        coordinates: input.coordinates,
        avoidPolygons: null,
      });
      return {
        route,
        hasHazardFallback: hasActiveHazards,
        warning: hasActiveHazards ? HAZARD_FALLBACK_WARNING : null,
      };
    } catch {
      // Try next fallback adapter
    }
  }

  // Step 3: Deterministic Haversine polyline fallback when all external providers are unreachable
  const route = buildHaversineRouteFallback(input.coordinates);
  return {
    route,
    hasHazardFallback: hasActiveHazards,
    warning: hasActiveHazards ? HAZARD_FALLBACK_WARNING : null,
  };
}
