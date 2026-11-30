import type { GeoJSONSource, Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import type { MapCamera } from '@/features/cameras/types/camera.types';
import { BaseMapLayer } from './base-map-layer';

const SOURCE_ID = 'sv-camera-markers';
const CLUSTER_LAYER_ID = 'sv-camera-clusters';
const CLUSTER_COUNT_ID = 'sv-camera-cluster-count';
const CONSENT_RING_ID = 'sv-camera-consent-ring';
const POINT_CCTV_ID = 'sv-camera-point-cctv';
const POINT_MOBILE_ID = 'sv-camera-point-mobile';

export class MarkerLayer extends BaseMapLayer {
  private cameras: MapCamera[] = [];
  private onSelectCamera?: (camera: MapCamera) => void;
  private boundClusterClick?: (e: MapMouseEvent) => void;
  private boundPointClick?: (e: MapMouseEvent) => void;
  private pendingRaf: number | null = null;

  constructor(onSelectCamera?: (camera: MapCamera) => void) {
    super();
    this.onSelectCamera = onSelectCamera;
  }

  setData(cameras: MapCamera[]): void {
    this.cameras = cameras;
    if (!this.map) return;
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      this.syncSource(this.map);
      return;
    }
    if (this.pendingRaf !== null) return;
    this.pendingRaf = window.requestAnimationFrame(() => {
      this.pendingRaf = null;
      if (this.map) {
        this.syncSource(this.map);
      }
    });
  }

  setOnSelect(cb: (camera: MapCamera) => void): void {
    this.onSelectCamera = cb;
  }

  render(map: MapLibreMap): void {
    if (!map.getSource(SOURCE_ID)) {
      map.addSource(SOURCE_ID, {
        type: 'geojson',
        data: this.toFeatureCollection(),
        cluster: true,
        clusterMaxZoom: 14,
        clusterRadius: 48,
      });
    } else {
      this.syncSource(map);
    }

    if (!map.getLayer(CLUSTER_LAYER_ID)) {
      map.addLayer({
        id: CLUSTER_LAYER_ID,
        type: 'circle',
        source: SOURCE_ID,
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': '#18181b',
          'circle-radius': ['step', ['get', 'point_count'], 16, 25, 22, 100, 28],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
        },
      });
    }

    if (!map.getLayer(CLUSTER_COUNT_ID)) {
      map.addLayer({
        id: CLUSTER_COUNT_ID,
        type: 'symbol',
        source: SOURCE_ID,
        filter: ['has', 'point_count'],
        layout: {
          'text-field': ['get', 'point_count_abbreviated'],
          'text-size': 12,
        },
        paint: {
          'text-color': '#ffffff',
        },
      });
    }

    if (!map.getLayer(CONSENT_RING_ID)) {
      map.addLayer({
        id: CONSENT_RING_ID,
        type: 'circle',
        source: SOURCE_ID,
        filter: [
          'all',
          ['!', ['has', 'point_count']],
          ['in', ['get', 'consent'], ['literal', ['missing', 'expired', 'revoked', 'expiring']]],
        ],
        paint: {
          'circle-radius': 11,
          'circle-color': 'rgba(0,0,0,0)',
          'circle-stroke-width': 2,
          'circle-stroke-color': ['match', ['get', 'consent'], 'expiring', '#f59e0b', '#f43f5e'],
        },
      });
    }

    if (!map.getLayer(POINT_CCTV_ID)) {
      map.addLayer({
        id: POINT_CCTV_ID,
        type: 'circle',
        source: SOURCE_ID,
        filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'type'], 'cctv']],
        paint: {
          'circle-color': '#09090b',
          'circle-radius': 7,
          'circle-stroke-width': 2.5,
          'circle-stroke-color': [
            'match',
            ['get', 'status'],
            'online',
            '#10b981',
            'offline',
            '#f43f5e',
            '#a1a1aa',
          ],
        },
      });
    }

    if (!map.getLayer(POINT_MOBILE_ID)) {
      map.addLayer({
        id: POINT_MOBILE_ID,
        type: 'circle',
        source: SOURCE_ID,
        filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'type'], 'mobile']],
        paint: {
          'circle-color': '#2563eb',
          'circle-radius': 7,
          'circle-stroke-width': 2.5,
          'circle-stroke-color': [
            'match',
            ['get', 'status'],
            'online',
            '#10b981',
            'offline',
            '#f43f5e',
            '#a1a1aa',
          ],
        },
      });
    }

    this.boundClusterClick = async (e) => {
      const features = map.queryRenderedFeatures(e.point, {
        layers: [CLUSTER_LAYER_ID],
      });
      const feature = features[0];
      const clusterId = feature?.properties?.cluster_id as number | undefined;
      if (clusterId === undefined) return;
      const src = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
      if (!src) return;
      const zoom = await src.getClusterExpansionZoom(clusterId);
      const coords = (feature.geometry as GeoJSON.Point).coordinates as [number, number];
      map.easeTo({ center: coords, zoom });
    };

    this.boundPointClick = (e) => {
      const features = map.queryRenderedFeatures(e.point, {
        layers: [POINT_CCTV_ID, POINT_MOBILE_ID],
      });
      const id = features[0]?.properties?.id as string | undefined;
      if (!id) return;
      const found = this.cameras.find((c) => c.id === id);
      if (found) {
        this.onSelectCamera?.(found);
      }
    };

    map.on('click', CLUSTER_LAYER_ID, this.boundClusterClick);
    map.on('click', POINT_CCTV_ID, this.boundPointClick);
    map.on('click', POINT_MOBILE_ID, this.boundPointClick);
  }

  dispose(): void {
    if (this.pendingRaf !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.pendingRaf);
      this.pendingRaf = null;
    }
    if (!this.map) return;
    if (this.boundClusterClick) {
      this.map.off('click', CLUSTER_LAYER_ID, this.boundClusterClick);
    }
    if (this.boundPointClick) {
      this.map.off('click', POINT_CCTV_ID, this.boundPointClick);
      this.map.off('click', POINT_MOBILE_ID, this.boundPointClick);
    }
    for (const id of [
      POINT_MOBILE_ID,
      POINT_CCTV_ID,
      CONSENT_RING_ID,
      CLUSTER_COUNT_ID,
      CLUSTER_LAYER_ID,
    ]) {
      if (this.map.getLayer(id)) this.map.removeLayer(id);
    }
    if (this.map.getSource(SOURCE_ID)) this.map.removeSource(SOURCE_ID);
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
        properties: {
          id: cam.id,
          type: cam.type,
          status: cam.status,
          heading: cam.heading,
          consent: cam.consent ?? 'missing',
        },
        geometry: {
          type: 'Point',
          coordinates: [cam.lng, cam.lat],
        },
      })),
    };
  }
}
