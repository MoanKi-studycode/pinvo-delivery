import { describe, expect, it, vi } from 'vitest';
import { ErrorCode } from '@sme/shared-contracts';
import { AppError } from '../src/common/errors.js';
import type {
  GeoJsonMultiPolygon,
  IGeoAdapter,
  RouteResult,
} from '../src/modules/routing/adapters/geo-adapter.interface.js';
import { OrsAdapter } from '../src/modules/routing/adapters/ors.adapter.js';
import { balancedKMeansCluster } from '../src/modules/routing/optimizer/balanced-kmeans.js';
import {
  HAZARD_FALLBACK_WARNING,
  planRouteWithHazardFallback,
} from '../src/modules/routing/optimizer/route-planner.js';
import {
  evaluateSequenceCost,
  optimizeStopSequence,
} from '../src/modules/routing/optimizer/two-opt-tw.js';

const SAMPLE_AVOID_POLYGONS: GeoJsonMultiPolygon = {
  type: 'MultiPolygon',
  coordinates: [
    [
      [
        [109.191, 12.244],
        [109.193, 12.244],
        [109.193, 12.246],
        [109.191, 12.246],
        [109.191, 12.244],
      ],
    ],
  ],
};

describe('routing optimizer & ORS hazard fallback', () => {
  it('partitions orders evenly across shippers with Balanced K-Means (max size diff <= 1)', () => {
    const orders = [
      // North cluster (4 points)
      { id: 'n1', location: { lat: 12.271, lng: 109.191 } },
      { id: 'n2', location: { lat: 12.272, lng: 109.192 } },
      { id: 'n3', location: { lat: 12.273, lng: 109.19 } },
      { id: 'n4', location: { lat: 12.274, lng: 109.193 } },
      // Central cluster (3 points)
      { id: 'c1', location: { lat: 12.24, lng: 109.195 } },
      { id: 'c2', location: { lat: 12.241, lng: 109.196 } },
      { id: 'c3', location: { lat: 12.239, lng: 109.194 } },
      // South cluster (3 points)
      { id: 's1', location: { lat: 12.205, lng: 109.205 } },
      { id: 's2', location: { lat: 12.206, lng: 109.206 } },
      { id: 's3', location: { lat: 12.204, lng: 109.204 } },
    ];

    const clusters = balancedKMeansCluster(orders, 3);
    expect(clusters).toHaveLength(3);

    const sizes = clusters.map((c) => c.length).sort((a, b) => b - a);
    expect(sizes).toEqual([4, 3, 3]);
    expect(sizes[0]! - sizes[sizes.length - 1]!).toBeLessThanOrEqual(1);

    const allIds = clusters.flat().map((o) => o.id).sort();
    expect(allIds).toEqual(orders.map((o) => o.id).sort());
  });

  it('prioritizes urgent time_window_end deadlines and shortens path via 2-Opt', () => {
    const depot = { lat: 12.2388, lng: 109.1967 };
    const departure = new Date('2026-11-28T07:00:00.000Z');

    const orders = [
      {
        id: 'late-flex',
        location: { lat: 12.241, lng: 109.196 }, // very close, no tight deadline
        timeWindowEnd: '2026-11-28T11:00:00.000Z',
      },
      {
        id: 'urgent-stop',
        location: { lat: 12.255, lng: 109.192 }, // ~2km away, tight deadline at 07:12!
        timeWindowEnd: '2026-11-28T07:12:00.000Z',
      },
      {
        id: 'mid-stop',
        location: { lat: 12.248, lng: 109.194 },
        timeWindowEnd: '2026-11-28T09:00:00.000Z',
      },
    ];

    const optimized = optimizeStopSequence(depot, orders, departure);
    expect(optimized[0]!.id).toBe('urgent-stop');
    expect(evaluateSequenceCost(depot, optimized, departure).lateStops).toBe(0);

    // Unconstrained 2-Opt reduces zigzag distance
    const zigzag = [
      { id: 'p4', location: { lat: 12.28, lng: 109.19 } },
      { id: 'p1', location: { lat: 12.242, lng: 109.196 } },
      { id: 'p3', location: { lat: 12.265, lng: 109.192 } },
      { id: 'p2', location: { lat: 12.252, lng: 109.194 } },
    ];
    const beforeCost = evaluateSequenceCost(depot, zigzag, departure).totalDistanceMeters;
    const afterSeq = optimizeStopSequence(depot, zigzag, departure);
    const afterCost = evaluateSequenceCost(depot, afterSeq, departure).totalDistanceMeters;
    expect(afterCost).toBeLessThan(beforeCost);
  });

  it('sends [lng, lat] and options.avoid_polygons in OrsAdapter', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          routes: [
            {
              geometry: 'encoded_ors_polyline',
              summary: { distance: 4250, duration: 610 },
              segments: [{ distance: 4250, duration: 610 }],
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    const adapter = new OrsAdapter({
      apiKey: 'real_test_ors_key',
      baseUrl: 'https://api.openrouteservice.org',
      fetchImpl: fetchMock,
    });

    const result = await adapter.calculateRoute({
      coordinates: [
        { lat: 12.2388, lng: 109.1967 },
        { lat: 12.2525, lng: 109.1895 },
      ],
      avoidPolygons: SAMPLE_AVOID_POLYGONS,
    });

    expect(result).toEqual({
      geometry: 'encoded_ors_polyline',
      totalDistanceMeters: 4250,
      totalDurationSeconds: 610,
      legDurationsSeconds: [610],
      provider: 'ors',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0]!;
    const sentBody = JSON.parse(init.body as string);
    expect(sentBody.coordinates).toEqual([
      [109.1967, 12.2388],
      [109.1895, 12.2525],
    ]);
    expect(sentBody.options.avoid_polygons).toEqual(SAMPLE_AVOID_POLYGONS);
  });

  it('falls back to non-avoid route and sets hasHazardFallback=true when ORS avoid_polygons fails', async () => {
    const failingOrsAdapter: IGeoAdapter = {
      name: 'ors',
      calculateRoute: vi
        .fn()
        .mockRejectedValue(
          new AppError(
            502,
            ErrorCode.ROUTING_PROVIDER_ERROR,
            'ORS 2009: Route could not be found due to avoid_polygons covering stop',
          ),
        ),
    };

    const goongResult: RouteResult = {
      geometry: 'goong_fallback_polyline',
      totalDistanceMeters: 3100,
      totalDurationSeconds: 480,
      legDurationsSeconds: [480],
      provider: 'goong',
    };

    const fallbackAdapter: IGeoAdapter = {
      name: 'goong',
      calculateRoute: vi.fn().mockResolvedValue(goongResult),
    };

    const planned = await planRouteWithHazardFallback({
      coordinates: [
        { lat: 12.2388, lng: 109.1967 },
        { lat: 12.245, lng: 109.192 },
      ],
      avoidPolygons: SAMPLE_AVOID_POLYGONS,
      primaryHazardAdapter: failingOrsAdapter,
      fallbackAdapter,
    });

    expect(failingOrsAdapter.calculateRoute).toHaveBeenCalledWith(
      expect.objectContaining({ avoidPolygons: SAMPLE_AVOID_POLYGONS }),
    );
    expect(fallbackAdapter.calculateRoute).toHaveBeenCalledWith(
      expect.objectContaining({ avoidPolygons: null }),
    );
    expect(planned.hasHazardFallback).toBe(true);
    expect(planned.warning).toBe(HAZARD_FALLBACK_WARNING);
    expect(planned.route).toEqual(goongResult);
  });

  it('uses deterministic Haversine fallback with hasHazardFallback=true when all external adapters fail under active hazards', async () => {
    const failingAdapter: IGeoAdapter = {
      name: 'ors',
      calculateRoute: vi.fn().mockRejectedValue(new Error('Network timeout')),
    };

    const planned = await planRouteWithHazardFallback({
      coordinates: [
        { lat: 12.2388, lng: 109.1967 },
        { lat: 12.2525, lng: 109.1895 },
      ],
      avoidPolygons: SAMPLE_AVOID_POLYGONS,
      primaryHazardAdapter: failingAdapter,
      fallbackAdapter: failingAdapter,
    });

    expect(planned.hasHazardFallback).toBe(true);
    expect(planned.warning).toBe(HAZARD_FALLBACK_WARNING);
    expect(planned.route.provider).toBe('haversine-fallback');
    expect(planned.route.geometry.length).toBeGreaterThan(0);
    expect(planned.route.totalDistanceMeters).toBeGreaterThan(1500);
  });
});
