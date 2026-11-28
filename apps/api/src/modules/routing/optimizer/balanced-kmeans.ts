import type { LatLng } from '@sme/shared-contracts';
import { haversineDistanceMeters } from './geo-math.js';

export interface ClusterableItem {
  id: string;
  location: LatLng;
}

/**
 * Deterministic Balanced K-Means spatial clustering.
 * Guarantees each non-empty cluster holds either `floor(N/K)` or `ceil(N/K)` items
 * (max size difference <= 1) while minimizing geographic spread per shipper.
 */
export function balancedKMeansCluster<T extends ClusterableItem>(
  items: T[],
  requestedK: number,
  maxIterations = 30,
): T[][] {
  const n = items.length;
  if (n === 0 || requestedK <= 0) return [];

  const k = Math.min(requestedK, n);
  if (k === 1) return [[...items]];
  if (k === n) return items.map((item) => [item]);

  // Deterministic K-Means++ farthest-point initialization
  const centroids: LatLng[] = [{ ...items[0]!.location }];
  const chosenIndices = new Set<number>([0]);

  while (centroids.length < k) {
    let bestIdx = -1;
    let maxMinDist = -1;

    for (let i = 0; i < n; i += 1) {
      if (chosenIndices.has(i)) continue;
      let minDist = Infinity;
      for (const centroid of centroids) {
        const d = haversineDistanceMeters(items[i]!.location, centroid);
        if (d < minDist) minDist = d;
      }
      if (minDist > maxMinDist) {
        maxMinDist = minDist;
        bestIdx = i;
      }
    }

    if (bestIdx === -1) break;
    chosenIndices.add(bestIdx);
    centroids.push({ ...items[bestIdx]!.location });
  }

  // Compute exact balanced capacities: first `remainder` clusters get `baseCap + 1`, rest get `baseCap`
  const baseCap = Math.floor(n / k);
  const remainder = n % k;
  const capacities = Array.from({ length: k }, (_, idx) => (idx < remainder ? baseCap + 1 : baseCap));

  let assignments = new Array<number>(n).fill(-1);

  for (let iter = 0; iter < maxIterations; iter += 1) {
    // Score each item by regret = (2nd closest dist - closest dist) so clear geographic choices assign first
    const rankedItems = items.map((item, itemIdx) => {
      const dists = centroids
        .map((c, cIdx) => ({
          cIdx,
          dist: haversineDistanceMeters(item.location, c),
        }))
        .sort((a, b) => a.dist - b.dist);

      const regret = dists.length >= 2 ? dists[1]!.dist - dists[0]!.dist : dists[0]!.dist;
      return { itemIdx, dists, regret };
    });

    rankedItems.sort((a, b) => b.regret - a.regret);

    const clusterCounts = new Array<number>(k).fill(0);
    const nextAssignments = new Array<number>(n).fill(-1);

    for (const entry of rankedItems) {
      for (const candidate of entry.dists) {
        if (clusterCounts[candidate.cIdx]! < capacities[candidate.cIdx]!) {
          nextAssignments[entry.itemIdx] = candidate.cIdx;
          clusterCounts[candidate.cIdx] = clusterCounts[candidate.cIdx]! + 1;
          break;
        }
      }
    }

    // Check convergence
    const changed = nextAssignments.some((clusterIdx, i) => clusterIdx !== assignments[i]);
    assignments = nextAssignments;
    if (!changed) break;

    // Recompute centroids
    for (let cIdx = 0; cIdx < k; cIdx += 1) {
      let sumLat = 0;
      let sumLng = 0;
      let count = 0;
      for (let i = 0; i < n; i += 1) {
        if (assignments[i] === cIdx) {
          sumLat += items[i]!.location.lat;
          sumLng += items[i]!.location.lng;
          count += 1;
        }
      }
      if (count > 0) {
        centroids[cIdx] = { lat: sumLat / count, lng: sumLng / count };
      }
    }
  }

  const clusters: T[][] = Array.from({ length: k }, () => []);
  for (let i = 0; i < n; i += 1) {
    clusters[assignments[i]!]!.push(items[i]!);
  }
  return clusters.filter((c) => c.length > 0);
}
