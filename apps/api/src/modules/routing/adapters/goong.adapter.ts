import { ErrorCode } from '@sme/shared-contracts';
import { AppError } from '../../../common/errors.js';
import { env } from '../../../config/env.js';
import type {
  GeocodeResult,
  IGeoAdapter,
  RouteRequest,
  RouteResult,
} from './geo-adapter.interface.js';

export interface GoongAdapterOptions {
  apiKey?: string;
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

interface GoongDirectionResponse {
  routes?: Array<{
    overview_polyline?: { points?: string };
    legs?: Array<{
      distance?: { value?: number };
      duration?: { value?: number };
    }>;
  }>;
}

interface GoongGeocodeResponse {
  results?: Array<{
    formatted_address?: string;
    geometry?: {
      location?: { lat?: number; lng?: number };
    };
  }>;
}

export class GoongAdapter implements IGeoAdapter {
  public readonly name = 'goong' as const;
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: GoongAdapterOptions = {}) {
    this.apiKey = options.apiKey ?? env.GOONG_API_KEY ?? '';
    this.baseUrl = (options.baseUrl ?? env.GOONG_BASE_URL).replace(/\/+$/, '');
    this.timeoutMs = options.timeoutMs ?? env.ORS_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  private assertConfigured(): void {
    if (!this.apiKey || this.apiKey.startsWith('dev_') || this.apiKey.startsWith('change_me')) {
      throw new AppError(502, ErrorCode.ROUTING_PROVIDER_ERROR, 'Goong API key is not configured');
    }
  }

  async calculateRoute(req: RouteRequest): Promise<RouteResult> {
    this.assertConfigured();

    if (req.coordinates.length < 2) {
      return {
        geometry: '',
        totalDistanceMeters: 0,
        totalDurationSeconds: 0,
        legDurationsSeconds: [],
        provider: 'goong',
      };
    }

    const origin = req.coordinates[0]!;
    const destination = req.coordinates[req.coordinates.length - 1]!;
    const waypoints = req.coordinates.slice(1, -1);

    const url = new URL(`${this.baseUrl}/Direction`);
    url.searchParams.set('origin', `${origin.lat},${origin.lng}`);
    url.searchParams.set('destination', `${destination.lat},${destination.lng}`);
    if (waypoints.length > 0) {
      url.searchParams.set(
        'waypoints',
        waypoints.map((pt) => `${pt.lat},${pt.lng}`).join(';'),
      );
    }
    url.searchParams.set('vehicle', 'bike');
    url.searchParams.set('api_key', this.apiKey);

    let response: Response;
    try {
      response = await this.fetchImpl(url.toString(), {
        method: 'GET',
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (err) {
      throw new AppError(
        502,
        ErrorCode.ROUTING_PROVIDER_ERROR,
        `Goong Direction request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    if (!response.ok) {
      throw new AppError(
        502,
        ErrorCode.ROUTING_PROVIDER_ERROR,
        `Goong Direction failed with HTTP ${response.status}`,
      );
    }

    const data = (await response.json()) as GoongDirectionResponse;
    const route = data.routes?.[0];
    if (!route) {
      throw new AppError(502, ErrorCode.ROUTING_PROVIDER_ERROR, 'Goong returned no route');
    }

    const legs = route.legs ?? [];
    const totalDistanceMeters = legs.reduce((sum, leg) => sum + (leg.distance?.value ?? 0), 0);
    const legDurationsSeconds = legs.map((leg) => Math.round(leg.duration?.value ?? 0));
    const totalDurationSeconds = legDurationsSeconds.reduce((sum, d) => sum + d, 0);

    return {
      geometry: route.overview_polyline?.points ?? '',
      totalDistanceMeters: Math.round(totalDistanceMeters),
      totalDurationSeconds,
      legDurationsSeconds,
      provider: 'goong',
    };
  }

  async geocodeAddress(address: string): Promise<GeocodeResult | null> {
    this.assertConfigured();

    const url = new URL(`${this.baseUrl}/geocode`);
    url.searchParams.set('address', address);
    url.searchParams.set('api_key', this.apiKey);

    const response = await this.fetchImpl(url.toString(), {
      method: 'GET',
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as GoongGeocodeResponse;
    const first = data.results?.[0];
    const loc = first?.geometry?.location;
    if (!first || loc?.lat === undefined || loc?.lng === undefined) {
      return null;
    }

    return {
      location: { lat: loc.lat, lng: loc.lng },
      formattedAddress: first.formatted_address ?? address,
      provider: 'goong',
    };
  }
}
