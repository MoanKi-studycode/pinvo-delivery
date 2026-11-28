import type { LatLng } from '@sme/shared-contracts';
import { estimateTravelSeconds, haversineDistanceMeters } from './geo-math.js';

export interface OptimizableOrder {
  id: string;
  location: LatLng;
  timeWindowStart?: Date | string | null;
  timeWindowEnd?: Date | string | null;
}

const SERVICE_SECONDS_PER_STOP = 300; // 5 minutes avg handoff per stop
const ROAD_TORTUOSITY_FACTOR = 1.25;
const LATE_BASE_PENALTY_METERS = 100_000;
const LATE_PER_MINUTE_PENALTY_METERS = 5_000;

function toEpochMs(value: Date | string | null | undefined): number | null {
  if (!value) return null;
  const ms = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Evaluates a candidate stop sequence combining total road-approximated distance and
 * a heavy penalty whenever a stop's simulated ETA misses `timeWindowEnd`.
 */
export function evaluateSequenceCost<T extends OptimizableOrder>(
  depot: LatLng,
  sequence: T[],
  departureTime: Date,
): { totalCost: number; totalDistanceMeters: number; lateStops: number } {
  let totalDistanceMeters = 0;
  let totalPenalty = 0;
  let lateStops = 0;

  let currentLoc = depot;
  let currentTimeMs = departureTime.getTime();

  for (const order of sequence) {
    const legDist = haversineDistanceMeters(currentLoc, order.location) * ROAD_TORTUOSITY_FACTOR;
    const legSeconds = estimateTravelSeconds(legDist);
    totalDistanceMeters += legDist;
    currentTimeMs += legSeconds * 1000;

    const twStartMs = toEpochMs(order.timeWindowStart);
    if (twStartMs !== null && currentTimeMs < twStartMs) {
      currentTimeMs = twStartMs;
    }

    const twEndMs = toEpochMs(order.timeWindowEnd);
    if (twEndMs !== null && currentTimeMs > twEndMs) {
      const lateMinutes = (currentTimeMs - twEndMs) / 60_000;
      totalPenalty += LATE_BASE_PENALTY_METERS + lateMinutes * LATE_PER_MINUTE_PENALTY_METERS;
      lateStops += 1;
    }

    currentTimeMs += SERVICE_SECONDS_PER_STOP * 1000;
    currentLoc = order.location;
  }

  return {
    totalCost: totalDistanceMeters + totalPenalty,
    totalDistanceMeters,
    lateStops,
  };
}

function buildInitialSequence<T extends OptimizableOrder>(depot: LatLng, orders: T[]): T[] {
  const withDeadline: T[] = [];
  const withoutDeadline: T[] = [];

  for (const order of orders) {
    if (toEpochMs(order.timeWindowEnd) !== null) {
      withDeadline.push(order);
    } else {
      withoutDeadline.push(order);
    }
  }

  // Prioritize orders with earlier `timeWindowEnd` first
  withDeadline.sort((a, b) => toEpochMs(a.timeWindowEnd)! - toEpochMs(b.timeWindowEnd)!);

  // Order remaining stops by nearest-neighbor from last anchor
  const ordered: T[] = [...withDeadline];
  let anchor = ordered.length > 0 ? ordered[ordered.length - 1]!.location : depot;
  const remaining = [...withoutDeadline];

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i += 1) {
      const d = haversineDistanceMeters(anchor, remaining[i]!.location);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    const [picked] = remaining.splice(bestIdx, 1);
    ordered.push(picked!);
    anchor = picked!.location;
  }

  return ordered;
}

/**
 * Optimizes delivery stop sequence with Time Window deadline awareness + 2-Opt local search.
 */
export function optimizeStopSequence<T extends OptimizableOrder>(
  depot: LatLng,
  orders: T[],
  departureTime: Date = new Date(),
  maxPasses = 200,
): T[] {
  if (orders.length <= 1) return [...orders];

  let best = buildInitialSequence(depot, orders);
  let bestCost = evaluateSequenceCost(depot, best, departureTime).totalCost;

  for (let pass = 0; pass < maxPasses; pass += 1) {
    let improved = false;

    for (let i = 0; i < best.length - 1; i += 1) {
      for (let j = i + 1; j < best.length; j += 1) {
        const candidate = [
          ...best.slice(0, i),
          ...best.slice(i, j + 1).reverse(),
          ...best.slice(j + 1),
        ];

        const candidateCost = evaluateSequenceCost(depot, candidate, departureTime).totalCost;
        if (candidateCost + 1e-6 < bestCost) {
          best = candidate;
          bestCost = candidateCost;
          improved = true;
        }
      }
    }

    if (!improved) break;
  }

  return best;
}
