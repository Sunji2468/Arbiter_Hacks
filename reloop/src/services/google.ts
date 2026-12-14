import { config, hasGoogle } from '../config';
import type { LatLng } from '../types';
import { estimateMatrix, type Matrix, type MatrixProvider, type TravelMode } from '../engine/geo';

const MODE: Record<TravelMode, string> = { drive: 'DRIVE', walk: 'WALK', bike: 'BICYCLE' };
const wp = (p: LatLng) => ({ waypoint: { location: { latLng: { latitude: p.lat, longitude: p.lng } } } });
const headers = (mask: string) => ({
  'Content-Type': 'application/json',
  'X-Goog-Api-Key': config.googleMapsApiKey,
  'X-Goog-FieldMask': mask,
});

/** Road distances via Google Routes API. Falls back to estimates when no key or on failure. */
export const googleMatrix: MatrixProvider = async (points, mode) => {
  if (!hasGoogle() || points.length > 25) return estimateMatrix(points, mode);
  try {
    const res = await fetch('https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix', {
      method: 'POST',
      headers: headers('originIndex,destinationIndex,duration,distanceMeters,condition'),
      body: JSON.stringify({
        origins: points.map(wp),
        destinations: points.map((p) => ({ waypoint: wp(p).waypoint })),
        travelMode: MODE[mode],
        ...(mode === 'drive' ? { routingPreference: 'TRAFFIC_UNAWARE' } : {}),
      }),
    });
    if (!res.ok) throw new Error(`Routes API ${res.status}`);
    const rows: { originIndex: number; destinationIndex: number; duration?: string; distanceMeters?: number; condition?: string }[] = await res.json();
    const fallback = await estimateMatrix(points, mode);
    const m: Matrix = { points, distKm: fallback.distKm.map((r) => [...r]), durMin: fallback.durMin.map((r) => [...r]), source: 'road' };
    let filled = 0;
    for (const r of rows) {
      if (r.originIndex === r.destinationIndex) continue;
      if (r.condition !== 'ROUTE_EXISTS') continue;
      filled++;
      m.distKm[r.originIndex][r.destinationIndex] = (r.distanceMeters ?? 0) / 1000;
      m.durMin[r.originIndex][r.destinationIndex] = parseFloat(r.duration ?? '0') / 60;
    }
    // Any pair left on the estimate means the whole plan must be labelled as estimated.
    if (filled < points.length * (points.length - 1)) m.source = 'estimate';
    return m;
  } catch (e) {
    console.warn('Falling back to estimated distances:', e);
    return estimateMatrix(points, mode);
  }
};

/** Road-following polyline for an ordered path. Returns the straight path when unavailable. */
export async function routePolyline(path: LatLng[], mode: TravelMode): Promise<{ points: LatLng[]; road: boolean }> {
  if (!hasGoogle() || path.length < 2) return { points: path, road: false };
  try {
    const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: headers('routes.polyline.encodedPolyline'),
      body: JSON.stringify({
        origin: wp(path[0]).waypoint,
        destination: wp(path[path.length - 1]).waypoint,
        intermediates: path.slice(1, -1).map((p) => wp(p).waypoint),
        travelMode: MODE[mode],
      }),
    });
    if (!res.ok) throw new Error(`Routes API ${res.status}`);
    const json = await res.json();
    const enc: string | undefined = json.routes?.[0]?.polyline?.encodedPolyline;
    return enc ? { points: decodePolyline(enc), road: true } : { points: path, road: false };
  } catch (e) {
    console.warn('Using straight-line route:', e);
    return { points: path, road: false };
  }
}

export function decodePolyline(str: string): LatLng[] {
  const out: LatLng[] = [];
  let i = 0, lat = 0, lng = 0;
  while (i < str.length) {
    for (const axis of ['lat', 'lng'] as const) {
      let shift = 0, result = 0, b: number;
      do { b = str.charCodeAt(i++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
      const d = result & 1 ? ~(result >> 1) : result >> 1;
      if (axis === 'lat') lat += d; else lng += d;
    }
    out.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return out;
}

/**
 * Google Places lists businesses, not what they accept. Results are merged as "verify acceptance".
 * Returns [] without a key.
 */
export async function searchNearbyPlaces(center: LatLng, radiusM = 8000): Promise<{ id: string; name: string; address: string; position: LatLng }[]> {
  if (!hasGoogle()) return [];
  try {
    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: headers('places.id,places.displayName,places.formattedAddress,places.location'),
      body: JSON.stringify({
        textQuery: 'recycling center',
        locationBias: { circle: { center: { latitude: center.lat, longitude: center.lng }, radius: radiusM } },
        maxResultCount: 15,
      }),
    });
    if (!res.ok) throw new Error(`Places API ${res.status}`);
    const json = await res.json();
    return (json.places ?? []).map((p: any) => ({
      id: p.id,
      name: p.displayName?.text ?? 'Recycling location',
      address: p.formattedAddress ?? '',
      position: { lat: p.location.latitude, lng: p.location.longitude },
    }));
  } catch (e) {
    console.warn('Places lookup failed:', e);
    return [];
  }
}
