import type { MapCamera } from '@/features/cameras/types/camera.types';

const EARTH_RADIUS_M = 6_371_000;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export function destinationPoint(
  lat: number,
  lng: number,
  bearingDeg: number,
  distanceM: number,
): [number, number] {
  const angularDist = distanceM / EARTH_RADIUS_M;
  const bearing = bearingDeg * DEG_TO_RAD;
  const lat1 = lat * DEG_TO_RAD;
  const lng1 = lng * DEG_TO_RAD;

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(angularDist) +
      Math.cos(lat1) * Math.sin(angularDist) * Math.cos(bearing),
  );

  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(bearing) * Math.sin(angularDist) * Math.cos(lat1),
      Math.cos(angularDist) - Math.sin(lat1) * Math.sin(lat2),
    );

  return [lng2 * RAD_TO_DEG, lat2 * RAD_TO_DEG];
}

export function fovPolygon(
  camera: Pick<MapCamera, 'lat' | 'lng' | 'heading' | 'fovDeg' | 'rangeM'>,
  steps = 16,
): GeoJSON.Polygon {
  const clampedSteps = Math.max(4, Math.min(48, Math.round(steps)));
  const halfFov = Math.min(360, Math.max(1, camera.fovDeg)) / 2;
  const startAngle = camera.heading - halfFov;
  const endAngle = camera.heading + halfFov;
  const distanceM = Math.max(1, camera.rangeM);

  const origin: [number, number] = [camera.lng, camera.lat];
  const ring: [number, number][] = [origin];

  for (let i = 0; i <= clampedSteps; i += 1) {
    const bearing = startAngle + ((endAngle - startAngle) * i) / clampedSteps;
    ring.push(destinationPoint(camera.lat, camera.lng, bearing, distanceM));
  }

  ring.push(origin);

  return {
    type: 'Polygon',
    coordinates: [ring],
  };
}
