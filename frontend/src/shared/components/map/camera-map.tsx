'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import { Map as MapLibreMap, type MapMouseEvent, Marker, NavigationControl } from 'maplibre-gl';
import { useTheme } from 'next-themes';
import { useEffect, useRef } from 'react';
import type { MapCamera } from '@/features/cameras/types/camera.types';
import { cn } from '@/shared/utils/cn';
import type { BaseMapLayer } from './base-map-layer';
import { FovLayer } from './fov-layer';
import { MapLegend } from './map-legend';
import { getGrayscaleMapStyle } from './map-styles';
import { MarkerLayer } from './marker-layer';

export interface CameraMapProps {
  cameras: MapCamera[];
  previewCamera?: MapCamera | null;
  placementMode?: boolean;
  draggableCoord?: { lat: number; lng: number } | null;
  extraLayers?: BaseMapLayer[];
  onMapClick?: (coords: { lat: number; lng: number }) => void;
  onDragCoord?: (coords: { lat: number; lng: number }) => void;
  onSelectCamera?: (camera: MapCamera) => void;
  className?: string;
}

export function CameraMap({
  cameras,
  previewCamera,
  placementMode = false,
  draggableCoord,
  extraLayers = [],
  onMapClick,
  onDragCoord,
  onSelectCamera,
  className,
}: CameraMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const fovLayerRef = useRef<FovLayer>(new FovLayer());
  const markerLayerRef = useRef<MarkerLayer>(new MarkerLayer());
  const dragMarkerRef = useRef<Marker | null>(null);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;
  const onDragCoordRef = useRef(onDragCoord);
  onDragCoordRef.current = onDragCoord;

  useEffect(() => {
    markerLayerRef.current.setOnSelect((cam) => onSelectCamera?.(cam));
  }, [onSelectCamera]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const first = cameras[0];
    const map = new MapLibreMap({
      container: el,
      style: getGrayscaleMapStyle(isDark),
      center: first ? [first.lng, first.lat] : [77.5946, 12.9716],
      zoom: first ? 14 : 12,
    });

    map.addControl(new NavigationControl(), 'bottom-right');

    const attachAll = (): void => {
      fovLayerRef.current.attach(map);
      markerLayerRef.current.attach(map);
      extraLayers.forEach((layer) => layer.attach(map));
    };

    map.on('load', attachAll);
    map.on('style.load', attachAll);
    map.on('click', (e: MapMouseEvent) => {
      onMapClickRef.current?.({ lat: e.lngLat.lat, lng: e.lngLat.lng });
    });

    mapRef.current = map;

    return () => {
      dragMarkerRef.current?.remove();
      dragMarkerRef.current = null;
      fovLayerRef.current.detach();
      markerLayerRef.current.detach();
      extraLayers.forEach((layer) => layer.detach());
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setStyle(getGrayscaleMapStyle(isDark));
  }, [isDark]);

  useEffect(() => {
    const combined = previewCamera ? [...cameras, previewCamera] : cameras;
    fovLayerRef.current.setData(combined);
    markerLayerRef.current.setData(cameras);
  }, [cameras, previewCamera]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!draggableCoord) {
      dragMarkerRef.current?.remove();
      dragMarkerRef.current = null;
      return;
    }

    if (!dragMarkerRef.current) {
      const marker = new Marker({ draggable: true, color: '#ef4444' })
        .setLngLat([draggableCoord.lng, draggableCoord.lat])
        .addTo(map);
      marker.on('dragend', () => {
        const pos = marker.getLngLat();
        onDragCoordRef.current?.({ lat: pos.lat, lng: pos.lng });
      });
      dragMarkerRef.current = marker;
    } else {
      dragMarkerRef.current.setLngLat([draggableCoord.lng, draggableCoord.lat]);
    }
  }, [draggableCoord]);

  return (
    <div
      className={cn(
        'relative min-h-[480px] w-full overflow-hidden rounded-lg border border-border',
        className,
      )}
    >
      <div
        ref={containerRef}
        data-testid="camera-map-canvas"
        className={cn('h-full min-h-[480px] w-full', placementMode && 'cursor-crosshair')}
      />
      <div className="pointer-events-none absolute bottom-3 left-3 z-10">
        <MapLegend />
      </div>
    </div>
  );
}
