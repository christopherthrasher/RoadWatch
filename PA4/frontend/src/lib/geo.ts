export interface LatLng {
  latitude: number;
  longitude: number;
}

const EARTH_RADIUS_M = 6_371_008.8;
export const METERS_PER_MILE = 1609.344;

const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

/** Great-circle distance in metres. */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

/** Point reached by travelling `distance` metres from `origin` on `bearing` degrees. */
function destination(origin: LatLng, distance: number, bearing: number): [number, number] {
  const δ = distance / EARTH_RADIUS_M;
  const θ = toRad(bearing);
  const φ1 = toRad(origin.latitude);
  const λ1 = toRad(origin.longitude);
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ));
  const λ2 =
    λ1 + Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2));
  return [toDeg(λ2), toDeg(φ2)];
}

/** GeoJSON polygon approximating a circle on the ground, for drawing the radius filter. */
export function circlePolygon(center: LatLng, radiusMeters: number, steps = 96): GeoJSON.Feature<GeoJSON.Polygon> {
  const ring: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    ring.push(destination(center, radiusMeters, (i / steps) * 360));
  }
  return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } };
}

/** [[west, south], [east, north]] box that contains the circle. */
export function circleBounds(center: LatLng, radiusMeters: number): [[number, number], [number, number]] {
  const [, north] = destination(center, radiusMeters, 0);
  const [east] = destination(center, radiusMeters, 90);
  const [, south] = destination(center, radiusMeters, 180);
  const [west] = destination(center, radiusMeters, 270);
  return [
    [west, south],
    [east, north],
  ];
}
