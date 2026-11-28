import { ErrorCode } from '@sme/shared-contracts';
import { AppError } from '../../../common/errors.js';
import { env } from '../../../config/env.js';
import type { IGeoAdapter, RouteRequest, RouteResult } from './geo-adapter.interface.js';

export interface OrsAdapterOptions {
  apiKey?: string;
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

interface OrsDirectionsResponse {
  routes?: Array<{
    geometry?: string;
    summary?: {
      distance?: number;
      duration?: number;
    };
    segments?: Array<{
      distance?: number;
      duration?: number;
    }>;
  }>;
  error?: {
    code?: number;
    message?: string;
  };
}

export class OrsAdapter implements IGeoAdapter {
  public readonly name = 'ors' as const;
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: OrsAdapterOptions = {}) {
    this.apiKey = options.apiKey ?? env.ORS_API_KEY ?? '';
    this.baseUrl = (options.baseUrl ?? env.ORS_BASE_URL).replace(/\/+$/, '');
    this.timeoutMs = options.timeoutMs ?? env.ORS_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async calculateRoute(req: RouteRequest): Promise<RouteResult> {
    if (!this.apiKey || this.apiKey.startsWith('dev_') || this.apiKey.startsWith('change_me')) {
      throw new AppError(
        502,
        ErrorCode.ROUTING_PROVIDER_ERROR,
        'OpenRouteService API key is not configured',
      );
    }

    if (req.coordinates.length < 2) {
      return {
        geometry: '',
        totalDistanceMeters: 0,
        totalDurationSeconds: 0,
        legDurationsSeconds: [],
        provider: 'ors',
      };
    }

    const body: Record<string, unknown> = {
      coordinates: req.coordinates.map((pt) => [pt.lng, pt.lat]),
      instructions: false,
      geometry: true,
    };

    if (req.avoidPolygons && req.avoidPolygons.coordinates.length > 0) {
      body.options = {
        avoid_polygons: req.avoidPolygons,
      };
    }

    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}/v2/directions/driving-car`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: this.apiKey,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (err) {
      throw new AppError(
        502,
        ErrorCode.ROUTING_PROVIDER_ERROR,
        `ORS request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    let payload: OrsDirectionsResponse;
    try {
      payload = (await response.json()) as OrsDirectionsResponse;
    } catch {
      throw new AppError(
        502,
        ErrorCode.ROUTING_PROVIDER_ERROR,
        `ORS returned invalid JSON (HTTP ${response.status})`,
      );
    }

    if (!response.ok || payload.error || !payload.routes?.[0]) {
      throw new AppError(
        502,
        ErrorCode.ROUTING_PROVIDER_ERROR,
        payload.error?.message ?? `ORS routing failed with HTTP ${response.status}`,
      );
    }

    const firstRoute = payload.routes[0];
    const legDurations = (firstRoute.segments ?? []).map((seg) => Math.round(seg.duration ?? 0));

    return {
      geometry: firstRoute.geometry ?? '',
      totalDistanceMeters: Math.round(firstRoute.summary?.distance ?? 0),
      totalDurationSeconds: Math.round(firstRoute.summary?.duration ?? 0),
      legDurationsSeconds: legDurations,
      provider: 'ors',
    };
  }
}
