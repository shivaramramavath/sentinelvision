'use client';

import type { MapMouseEvent } from 'maplibre-gl';
import { useTheme } from 'next-themes';
import { useEffect, useRef } from 'react';
import type { MapCamera } from '@/features/cameras/types/camera.types';
import {
  Map as MapCn,
  MapControls,
  MapMarker,
  MarkerContent,
  useMap,
} from '@/shared/components/ui/map';
import { cn } from '@/shared/utils/cn';
import type { BaseMapLayer } from './base-map-layer';
import { FovLayer } from './fov-layer';
import { MapLegend } from './map-legend';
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

function CameraMapLayers({
  cameras,
  previewCamera,
  placementMode,
  extraLayers,
  onMapClick,
  onSelectCamera,
}: {
  cameras: MapCamera[];
  previewCamera?: MapCamera | null;
  placementMode: boolean;
  extraLayers: BaseMapLayer[];
  onMapClick?: (coords: { lat: number; lng: number }) => void;
  onSelectCamera?: (camera: MapCamera) => void;
}) {
  const { map, isLoaded } = useMap();
  const fovLayerRef = useRef<FovLayer>(new FovLayer());
  const markerLayerRef = useRef<MarkerLayer>(new MarkerLayer());

  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;

  useEffect(() => {
    markerLayerRef.current.setOnSelect((cam) => onSelectCamera?.(cam));
  }, [onSelectCamera]);

  useEffect(() => {
    if (!map || !isLoaded) return;

    const fovLayer = fovLayerRef.current;
    const markerLayer = markerLayerRef.current;

    const attachAll = () => {
      fovLayer.attach(map);
      markerLayer.attach(map);
      extraLayers.forEach((layer) => layer.attach(map));

      const combined = previewCamera ? [...cameras, previewCamera] : cameras;
      fovLayer.setData(combined);
      markerLayer.setData(cameras);
    };

    attachAll();
    map.on('style.load', attachAll);

    return () => {
      map.off('style.load', attachAll);
      fovLayer.detach();
      markerLayer.detach();
      extraLayers.forEach((layer) => layer.detach());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, isLoaded, extraLayers]);

  useEffect(() => {
    if (!map || !isLoaded) return;
    const combined = previewCamera ? [...cameras, previewCamera] : cameras;
    fovLayerRef.current.setData(combined);
    markerLayerRef.current.setData(cameras);
  }, [map, isLoaded, cameras, previewCamera]);

  useEffect(() => {
    if (!map) return;
    const handleClick = (e: MapMouseEvent) => {
      onMapClickRef.current?.({ lat: e.lngLat.lat, lng: e.lngLat.lng });
    };
    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [map]);

  useEffect(() => {
    if (!map) return;
    map.getCanvas().style.cursor = placementMode ? 'crosshair' : '';
  }, [map, placementMode]);

  return null;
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
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === 'dark' ? 'dark' : 'light';
  const first = cameras[0];

  return (
    <div
      data-testid="camera-map-canvas"
      className={cn(
        'relative h-[480px] min-h-[480px] w-full overflow-hidden rounded-lg border border-border',
        placementMode && 'cursor-crosshair',
        className,
      )}
    >
      <MapCn
        theme={theme}
        center={first ? [first.lng, first.lat] : [77.5946, 12.9716]}
        zoom={first ? 14 : 12}
      >
        <MapControls position="bottom-right" showZoom showCompass />

        <CameraMapLayers
          cameras={cameras}
          previewCamera={previewCamera}
          placementMode={placementMode}
          extraLayers={extraLayers}
          onMapClick={onMapClick}
          onSelectCamera={onSelectCamera}
        />

        {draggableCoord && (
          <MapMarker
            longitude={draggableCoord.lng}
            latitude={draggableCoord.lat}
            draggable
            onDragEnd={({ lng, lat }) => onDragCoord?.({ lat, lng })}
          >
            <MarkerContent>
              <div className="h-4 w-4 rounded-full border-2 border-white bg-rose-500 shadow-md" />
            </MarkerContent>
          </MapMarker>
        )}
      </MapCn>

      <div className="pointer-events-none absolute bottom-3 left-3 z-10">
        <MapLegend />
      </div>
    </div>
  );
}
