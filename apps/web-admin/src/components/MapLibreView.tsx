import { useEffect, useRef } from 'react';
import maplibregl, { type Map as MapLibreMap, type Marker, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { LatLng } from '@sme/shared-contracts';
import type { AutoAssignedRouteDto, HazardZoneDto, OrderDto } from '../api/types';
import {
  decodePolylineToLngLat,
  formatVnd,
  HAZARD_TYPE_LABELS,
  ORDER_STATUS_META,
} from '../utils/format';

const DEFAULT_CENTER: [number, number] = [109.1967, 12.2388]; // Nha Trang default

const OSM_FALLBACK_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '&copy; OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm-tiles',
      type: 'raster',
      source: 'osm',
    },
  ],
};

function resolveMapStyle(): string | StyleSpecification {
  const configured = import.meta.env.VITE_MAPLIBRE_STYLE_URL?.trim();
  if (configured && !configured.includes('change_me')) {
    return configured;
  }
  return OSM_FALLBACK_STYLE;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const ROUTE_COLORS = ['#2563eb', '#7c3aed', '#0891b2', '#db2777', '#ea580c', '#16a34a'];

export interface MapLibreViewProps {
  orders?: OrderDto[];
  hazards?: HazardZoneDto[];
  routes?: AutoAssignedRouteDto[];
  selectedOrderIds?: Set<string>;
  pickedLocation?: LatLng | null;
  onPickLocation?: (loc: LatLng) => void;
  className?: string;
  initialZoom?: number;
}

export function MapLibreView({
  orders = [],
  hazards = [],
  routes = [],
  selectedOrderIds,
  pickedLocation = null,
  onPickLocation,
  className = 'w-full h-full',
  initialZoom = 13,
}: MapLibreViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const mapLoadedRef = useRef(false);
  const orderMarkersRef = useRef<Marker[]>([]);
  const pickMarkerRef = useRef<Marker | null>(null);
  const onPickRef = useRef(onPickLocation);
  onPickRef.current = onPickLocation;

  // Initialize MapLibre GL JS instance once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] = pickedLocation
      ? [pickedLocation.lng, pickedLocation.lat]
      : DEFAULT_CENTER;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: resolveMapStyle(),
      center: initialCenter,
      zoom: initialZoom,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');

    map.on('load', () => {
      mapLoadedRef.current = true;

      // Active hazard polygons layer
      map.addSource('hazards-source', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'hazards-fill',
        type: 'fill',
        source: 'hazards-source',
        paint: {
          'fill-color': '#ef4444',
          'fill-opacity': 0.28,
        },
      });
      map.addLayer({
        id: 'hazards-outline',
        type: 'line',
        source: 'hazards-source',
        paint: {
          'line-color': '#b91c1c',
          'line-width': 2.5,
          'line-dasharray': [2, 1.5],
        },
      });

      // Auto-assigned route polylines layer
      map.addSource('routes-source', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'routes-line',
        type: 'line',
        source: 'routes-source',
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 4,
          'line-opacity': 0.85,
        },
      });
    });

    map.on('click', (e) => {
      if (onPickRef.current) {
        onPickRef.current({
          lat: Number(e.lngLat.lat.toFixed(6)),
          lng: Number(e.lngLat.lng.toFixed(6)),
        });
      }
    });

    mapRef.current = map;

    return () => {
      mapLoadedRef.current = false;
      for (const m of orderMarkersRef.current) m.remove();
      orderMarkersRef.current = [];
      pickMarkerRef.current?.remove();
      pickMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [initialZoom]);

  // Update interactive pin-picker marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!pickedLocation) {
      pickMarkerRef.current?.remove();
      pickMarkerRef.current = null;
      return;
    }

    if (!pickMarkerRef.current) {
      pickMarkerRef.current = new maplibregl.Marker({ color: '#dc2626', draggable: Boolean(onPickLocation) })
        .setLngLat([pickedLocation.lng, pickedLocation.lat])
        .addTo(map);

      if (onPickLocation) {
        pickMarkerRef.current.on('dragend', () => {
          const pos = pickMarkerRef.current?.getLngLat();
          if (pos && onPickRef.current) {
            onPickRef.current({
              lat: Number(pos.lat.toFixed(6)),
              lng: Number(pos.lng.toFixed(6)),
            });
          }
        });
      }
    } else {
      pickMarkerRef.current.setLngLat([pickedLocation.lng, pickedLocation.lat]);
    }

    map.easeTo({ center: [pickedLocation.lng, pickedLocation.lat], duration: 350 });
  }, [pickedLocation, onPickLocation]);

  // Sync delivery order markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    for (const marker of orderMarkersRef.current) {
      marker.remove();
    }
    orderMarkersRef.current = [];

    for (const order of orders) {
      if (!order.deliveryLocation) continue;
      const meta = ORDER_STATUS_META[order.status];
      const isSelected = selectedOrderIds?.has(order.id) ?? false;

      const el = document.createElement('div');
      el.className = 'cursor-pointer transition-transform hover:scale-110';
      el.style.width = isSelected ? '18px' : '14px';
      el.style.height = isSelected ? '18px' : '14px';
      el.style.borderRadius = '9999px';
      el.style.backgroundColor = meta.markerColor;
      el.style.border = isSelected ? '3px solid #0f172a' : '2px solid #ffffff';
      el.style.boxShadow = '0 2px 6px rgba(15,23,42,0.35)';

      const popup = new maplibregl.Popup({ offset: 14 }).setHTML(
        `<div style="font-size:12px;line-height:1.45;min-width:170px">
          <div style="font-weight:700;color:#0f172a">${escapeHtml(order.customerName || 'Khách lẻ')}</div>
          <div style="color:#475569">${escapeHtml(order.customerPhone)}</div>
          <div style="margin-top:4px;color:#334155">${escapeHtml(order.deliveryAddressText)}</div>
          <div style="margin-top:6px;display:flex;justify-content:space-between;font-weight:600">
            <span>COD: ${escapeHtml(formatVnd(order.codAmount))}</span>
            <span style="color:${meta.markerColor}">${escapeHtml(meta.label)}</span>
          </div>
        </div>`,
      );

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([order.deliveryLocation.lng, order.deliveryLocation.lat])
        .setPopup(popup)
        .addTo(map);

      orderMarkersRef.current.push(marker);
    }
  }, [orders, selectedOrderIds]);

  // Sync active hazard polygons & auto-assigned route polylines
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const applyGeoJsonLayers = () => {
      const hazardSource = map.getSource('hazards-source') as maplibregl.GeoJSONSource | undefined;
      if (hazardSource) {
        hazardSource.setData({
          type: 'FeatureCollection',
          features: hazards.map((h) => ({
            type: 'Feature',
            properties: {
              id: h.id,
              hazardType: HAZARD_TYPE_LABELS[h.hazardType],
            },
            geometry: h.area,
          })),
        });
      }

      const routesSource = map.getSource('routes-source') as maplibregl.GeoJSONSource | undefined;
      if (routesSource) {
        routesSource.setData({
          type: 'FeatureCollection',
          features: routes
            .map((route, idx) => {
              const coords = route.routeGeometry
                ? decodePolylineToLngLat(route.routeGeometry)
                : [];
              if (coords.length < 2) return null;
              return {
                type: 'Feature' as const,
                properties: {
                  routeId: route.id,
                  shipperId: route.shipperId,
                  color: route.hasHazardFallback
                    ? '#dc2626'
                    : ROUTE_COLORS[idx % ROUTE_COLORS.length]!,
                },
                geometry: {
                  type: 'LineString' as const,
                  coordinates: coords,
                },
              };
            })
            .filter((f): f is NonNullable<typeof f> => f !== null),
        });
      }
    };

    if (mapLoadedRef.current) {
      applyGeoJsonLayers();
    } else {
      map.once('load', applyGeoJsonLayers);
    }
  }, [hazards, routes]);

  return (
    <div
      ref={containerRef}
      className={`${className} ${onPickLocation ? 'cursor-crosshair' : ''}`}
    />
  );
}
