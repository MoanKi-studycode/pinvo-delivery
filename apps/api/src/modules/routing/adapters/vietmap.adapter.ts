import { ErrorCode } from '@sme/shared-contracts';
import { AppError } from '../../../common/errors.js';
import { env } from '../../../config/env.js';
import type {
  GeocodeResult,
  IGeoAdapter,
  RouteRequest,
  RouteResult,
} from './geo-adapter.interface.js';

export interface VietmapAdapterOptions {
  apiKey?: string;
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

interface VietmapRouteResponse {
  paths?: Array<{
    distance?: number;
    time?: number;
    points?: string;
  }>;
}

interface VietmapSearchItem {
  display?: string;
  lat?: number;
  lng?: number;
}

export class VietmapAdapter implements IGeoAdapter {
  public readonly name = 'vietmap' as const;
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: VietmapAdapterOptions = {}) {
    this.apiKey = options.apiKey ?? env.VIETMAP_API_KEY ?? '';
    this.baseUrl = (options.baseUrl ?? env.VIETMAP_BASE_URL).replace(/\/+$/, '');
    this.timeoutMs = options.timeoutMs ?? env.ORS_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  private assertConfigured(): void {
    if (!this.apiKey || this.apiKey.startsWith('dev_') || this.apiKey.startsWith('change_me')) {
      throw new AppError(502, ErrorCode.ROUTING_PROVIDER_ERROR, 'VIETMAP API key is not configured');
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
        provider: 'vietmap',
      };
    }

    const url = new URL(`${this.baseUrl}/route`);
    url.searchParams.set('api-version', '1.1');
    url.searchParams.set('apikey', this.apiKey);
    url.searchParams.set('vehicle', 'motorcycle');
    url.searchParams.set('points_encoded', 'true');
    for (const pt of req.coordinates) {
      url.searchParams.append('point', `${pt.lat},${pt.lng}`);
    }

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
        `VIETMAP Route request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    if (!response.ok) {
      throw new AppError(
        502,
        ErrorCode.ROUTING_PROVIDER_ERROR,
        `VIETMAP Route failed with HTTP ${response.status}`,
      );
    }

    const data = (await response.json()) as VietmapRouteResponse;
    const path = data.paths?.[0];
    if (!path) {
      throw new AppError(502, ErrorCode.ROUTING_PROVIDER_ERROR, 'VIETMAP returned no route');
    }

    const totalDistanceMeters = Math.round(path.distance ?? 0);
    const totalDurationSeconds = Math.round((path.time ?? 0) / 1000);
    const legCount = req.coordinates.length - 1;
    const perLegSeconds = legCount > 0 ? Math.round(totalDurationSeconds / legCount) : 0;

    return {
      geometry: path.points ?? '',
      totalDistanceMeters,
      totalDurationSeconds,
      legDurationsSeconds: Array<number>(legCount).fill(perLegSeconds),
      provider: 'vietmap',
    };
  }

  async geocodeAddress(address: string): Promise<GeocodeResult | null> {
    this.assertConfigured();

    const url = new URL(`${this.baseUrl}/search/v3`);
    url.searchParams.set('apikey', this.apiKey);
    url.searchParams.set('text', address);

    const response = await this.fetchImpl(url.toString(), {
      method: 'GET',
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (!response.ok) {
      return null;
    }

    const items = (await response.json()) as VietmapSearchItem[];
    const first = items[0];
    if (!first || first.lat === undefined || first.lng === undefined) {
      return null;
    }

    return {
      location: { lat: first.lat, lng: first.lng },
      formattedAddress: first.display ?? address,
      provider: 'vietmap',
    };
  }
}
