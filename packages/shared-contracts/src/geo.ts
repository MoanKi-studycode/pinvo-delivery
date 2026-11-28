import { z } from 'zod';

/**
 * Standard JSON coordinate format across API, Web Admin, and Mobile.
 * Converted to PostGIS ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography only at repository/SQL layer.
 */
export interface LatLng {
  lat: number;
  lng: number;
}

export const latLngSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
});
