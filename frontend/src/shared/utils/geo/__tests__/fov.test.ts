import { describe, expect, it } from 'vitest';
import { fovPolygon } from '../fov';

describe('fovPolygon', () => {
  it('builds a closed GeoJSON Polygon oriented toward the camera heading', () => {
    const poly = fovPolygon(
      {
        lat: 12.9716,
        lng: 77.5946,
        heading: 0, // North
        fovDeg: 60,
        rangeM: 100,
      },
      12,
    );

    expect(poly.type).toBe('Polygon');
    const ring = poly.coordinates[0];
    expect(ring).toHaveLength(15); // origin + 13 arc points + origin
    expect(ring[0]).toEqual([77.5946, 12.9716]);
    expect(ring[ring.length - 1]).toEqual([77.5946, 12.9716]);

    // Midpoint of North-facing cone should have higher latitude than origin
    const mid = ring[7];
    expect(mid[1]).toBeGreaterThan(12.9716);
    expect(Math.abs(mid[0] - 77.5946)).toBeLessThan(0.0001);
  });

  it('points East when heading is 90 degrees', () => {
    const poly = fovPolygon(
      {
        lat: 12.9716,
        lng: 77.5946,
        heading: 90,
        fovDeg: 40,
        rangeM: 150,
      },
      8,
    );
    const mid = poly.coordinates[0][5];
    expect(mid[0]).toBeGreaterThan(77.5946);
    expect(Math.abs(mid[1] - 12.9716)).toBeLessThan(0.0001);
  });
});
