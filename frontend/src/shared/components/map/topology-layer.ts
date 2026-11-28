import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import type { MapCamera, TopologyEdgeDto } from '@/features/cameras/types/camera.types';
import { BaseMapLayer } from './base-map-layer';

const LINE_SOURCE_ID = 'sv-topology-lines-src';
const LABEL_SOURCE_ID = 'sv-topology-labels-src';
const LINE_LAYER_ID = 'sv-topology-lines';
const LABEL_LAYER_ID = 'sv-topology-labels';

export class TopologyLayer extends BaseMapLayer {
  private cameras: MapCamera[] = [];
  private edges: TopologyEdgeDto[] = [];

  setData(cameras: MapCamera[], edges: TopologyEdgeDto[]): void {
    this.cameras = cameras;
    this.edges = edges;
    if (this.map) {
      this.syncSources(this.map);
    }
  }

  render(map: MapLibreMap): void {
    const { lines, labels } = this.buildCollections();

    if (!map.getSource(LINE_SOURCE_ID)) {
      map.addSource(LINE_SOURCE_ID, { type: 'geojson', data: lines });
    } else {
      (map.getSource(LINE_SOURCE_ID) as GeoJSONSource).setData(lines);
    }

    if (!map.getSource(LABEL_SOURCE_ID)) {
      map.addSource(LABEL_SOURCE_ID, { type: 'geojson', data: labels });
    } else {
      (map.getSource(LABEL_SOURCE_ID) as GeoJSONSource).setData(labels);
    }

    if (!map.getLayer(LINE_LAYER_ID)) {
      map.addLayer({
        id: LINE_LAYER_ID,
        type: 'line',
        source: LINE_SOURCE_ID,
        paint: {
          'line-color': '#3b82f6',
          'line-width': 2.5,
          'line-dasharray': [2, 1.5],
          'line-opacity': 0.85,
        },
      });
    }

    if (!map.getLayer(LABEL_LAYER_ID)) {
      map.addLayer({
        id: LABEL_LAYER_ID,
        type: 'symbol',
        source: LABEL_SOURCE_ID,
        layout: {
          'text-field': ['get', 'label'],
          'text-size': 11,
          'text-allow-overlap': true,
        },
        paint: {
          'text-color': '#1e3a8a',
          'text-halo-color': '#ffffff',
          'text-halo-width': 2,
        },
      });
    }
  }

  dispose(): void {
    if (!this.map) return;
    for (const id of [LABEL_LAYER_ID, LINE_LAYER_ID]) {
      if (this.map.getLayer(id)) this.map.removeLayer(id);
    }
    for (const id of [LABEL_SOURCE_ID, LINE_SOURCE_ID]) {
      if (this.map.getSource(id)) this.map.removeSource(id);
    }
  }

  private syncSources(map: MapLibreMap): void {
    const { lines, labels } = this.buildCollections();
    (map.getSource(LINE_SOURCE_ID) as GeoJSONSource | undefined)?.setData(lines);
    (map.getSource(LABEL_SOURCE_ID) as GeoJSONSource | undefined)?.setData(labels);
  }

  private buildCollections(): {
    lines: GeoJSON.FeatureCollection;
    labels: GeoJSON.FeatureCollection;
  } {
    const byId = new Map(this.cameras.map((c) => [c.id, c]));
    const lineFeatures: GeoJSON.Feature[] = [];
    const labelFeatures: GeoJSON.Feature[] = [];

    for (const edge of this.edges) {
      const from = byId.get(edge.fromCamera);
      const to = byId.get(edge.toCamera);
      if (!from || !to) continue;

      lineFeatures.push({
        type: 'Feature',
        properties: { id: edge.id },
        geometry: {
          type: 'LineString',
          coordinates: [
            [from.lng, from.lat],
            [to.lng, to.lat],
          ],
        },
      });

      labelFeatures.push({
        type: 'Feature',
        properties: {
          id: edge.id,
          label: `${edge.minTravelSec}–${edge.maxTravelSec}s`,
        },
        geometry: {
          type: 'Point',
          coordinates: [(from.lng + to.lng) / 2, (from.lat + to.lat) / 2],
        },
      });
    }

    return {
      lines: { type: 'FeatureCollection', features: lineFeatures },
      labels: { type: 'FeatureCollection', features: labelFeatures },
    };
  }
}
