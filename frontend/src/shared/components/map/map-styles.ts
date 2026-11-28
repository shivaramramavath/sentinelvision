import type { StyleSpecification } from 'maplibre-gl';

export function getGrayscaleMapStyle(isDark: boolean): StyleSpecification {
  const tileUrl = isDark
    ? 'https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
    : 'https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';

  return {
    version: 8,
    sources: {
      'carto-grayscale': {
        type: 'raster',
        tiles: [tileUrl],
        tileSize: 256,
        attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
      },
    },
    layers: [
      {
        id: 'carto-grayscale-layer',
        type: 'raster',
        source: 'carto-grayscale',
        paint: {
          'raster-saturation': -1,
        },
      },
    ],
  };
}
