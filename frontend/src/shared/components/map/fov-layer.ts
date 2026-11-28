import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import type { MapCamera } from '@/features/cameras/types/camera.types';
import { fovPolygon } from '@/shared/utils/geo/fov';
import { BaseMapLayer } from './base-map-layer';

const SOURCE_ID = 'sv-camera-fovs';
const FILL_LAYER_ID = 'sv-camera-fovs-fill';
const LINE_LAYER_ID = 'sv-camera-fovs-line';

export class FovLayer extends BaseMapLayer {
  private cameras: MapCamera[] = [];

  setData(cameras: MapCamera[]): void {
    this.cameras = cameras;
    if (this.map) {
      this.syncSource(this.map);
    }
  }

  render(map: MapLibreMap): void {
    if (!map.getSource(SOURCE_ID)) {
      map.addSource(SOURCE_ID, {
        type: 'geojson',
        data: this.toFeatureCollection(),
      });
    } else {
      this.syncSource(map);
    }

    if (!map.getLayer(FILL_LAYER_ID)) {
      map.addLayer({
        id: FILL_LAYER_ID,
        type: 'fill',
        source: SOURCE_ID,
        paint: {
          'fill-color': [
            'match',
            ['get', 'status'],
            'online',
            '#10b981',
            'offline',
            '#f43f5e',
            '#71717a',
          ],
          'fill-opacity': 0.14,
        },
      });
    }

    if (!map.getLayer(LINE_LAYER_ID)) {
      map.addLayer({
        id: LINE_LAYER_ID,
        type: 'line',
        source: SOURCE_ID,
        paint: {
          'line-color': [
            'match',
            ['get', 'status'],
            'online',
            '#10b981',
            'offline',
            '#f43f5e',
            '#71717a',
          ],
          'line-width': 1.25,
          'line-opacity': 0.5,
        },
      });
    }

    this.onVisibilityChange(map, this.visible);
  }

  dispose(): void {
    if (!this.map) return;
    if (this.map.getLayer(LINE_LAYER_ID)) this.map.removeLayer(LINE_LAYER_ID);
    if (this.map.getLayer(FILL_LAYER_ID)) this.map.removeLayer(FILL_LAYER_ID);
    if (this.map.getSource(SOURCE_ID)) this.map.removeSource(SOURCE_ID);
  }

  protected override onVisibilityChange(map: MapLibreMap, visible: boolean): void {
    const val = visible ? 'visible' : 'none';
    if (map.getLayer(FILL_LAYER_ID)) {
      map.setLayoutProperty(FILL_LAYER_ID, 'visibility', val);
    }
    if (map.getLayer(LINE_LAYER_ID)) {
      map.setLayoutProperty(LINE_LAYER_ID, 'visibility', val);
    }
  }

  private syncSource(map: MapLibreMap): void {
    const src = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
    src?.setData(this.toFeatureCollection());
  }

  private toFeatureCollection(): GeoJSON.FeatureCollection {
    return {
      type: 'FeatureCollection',
      features: this.cameras.map((cam) => ({
        type: 'Feature',
        properties: { id: cam.id, status: cam.status },
        geometry: fovPolygon(cam, 16),
      })),
    };
  }
}
