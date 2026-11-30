'use client';

import dynamic from 'next/dynamic';
import { Plus, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';
import { Can } from '@/features/auth/components/can';
import { LazyCameraMap as CameraMap } from '@/shared/components/map/lazy-map';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { useMapCameras } from '../hooks/use-cameras';
import type { CameraStatus, CameraType, MapCamera } from '../types/camera.types';
import { CameraFormSheet } from './camera-form-sheet';
import { CameraTable } from './camera-table';
import { DevicesTab } from './devices-tab';

const TopologyEditor = dynamic(() => import('./topology-editor').then((m) => m.TopologyEditor), {
  ssr: false,
  loading: () => <Skeleton className="h-[400px] w-full rounded-lg" />,
});

export function CamerasWorkspace() {
  const router = useRouter();
  const { data: cameras = [] } = useMapCameras();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | CameraType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | CameraStatus>('all');

  const [sheetOpen, setSheetOpen] = useState(false);
  const [placementMode, setPlacementMode] = useState(false);
  const [placedCoord, setPlacedCoord] = useState<{ lat: number; lng: number } | null>(null);
  const [previewCamera, setPreviewCamera] = useState<MapCamera | null>(null);

  const filteredCameras = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cameras.filter((cam) => {
      if (typeFilter !== 'all' && cam.type !== typeFilter) return false;
      if (statusFilter !== 'all' && cam.status !== statusFilter) return false;
      if (q && !cam.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [cameras, search, typeFilter, statusFilter]);

  const handleMapClick = useCallback(
    (coords: { lat: number; lng: number }) => {
      if (!placementMode) return;
      setPlacedCoord(coords);
      setPlacementMode(false);
      setSheetOpen(true);
    },
    [placementMode],
  );

  const handleDragCoord = useCallback((coords: { lat: number; lng: number }) => {
    setPlacedCoord(coords);
  }, []);

  const handleOpenAdd = () => {
    setPlacedCoord(null);
    setPlacementMode(true);
    setSheetOpen(true);
  };

  return (
    <>
      <Tabs defaultValue="map">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="map">Map</TabsTrigger>
            <TabsTrigger value="table">Table</TabsTrigger>
            <Can permission="devices:approve">
              <TabsTrigger value="devices">Devices</TabsTrigger>
            </Can>
            <TabsTrigger value="topology">Topology</TabsTrigger>
          </TabsList>

          <Can permission="cameras:manage">
            <Button size="sm" onClick={handleOpenAdd}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add camera
            </Button>
          </Can>
        </div>

        <TabsContent value="map" className="pt-4">
          <div className="relative">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] flex-1 max-w-xs">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search cameras…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8"
                />
              </div>

              <Select
                value={typeFilter}
                onValueChange={(v) => setTypeFilter(v as 'all' | CameraType)}
              >
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All types</SelectItem>
                  <SelectItem value="cctv">CCTV</SelectItem>
                  <SelectItem value="mobile">Mobile</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={statusFilter}
                onValueChange={(v) => setStatusFilter(v as 'all' | CameraStatus)}
              >
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="online">Online</SelectItem>
                  <SelectItem value="offline">Offline</SelectItem>
                  <SelectItem value="registered">Registered</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <CameraMap
              cameras={filteredCameras}
              previewCamera={previewCamera}
              placementMode={placementMode}
              draggableCoord={sheetOpen ? placedCoord : null}
              onMapClick={handleMapClick}
              onDragCoord={handleDragCoord}
              onSelectCamera={(cam) => router.push(`/cameras/${cam.id}`)}
              className="min-h-[560px]"
            />
          </div>
        </TabsContent>

        <TabsContent value="table" className="pt-4">
          <CameraTable cameras={filteredCameras} />
        </TabsContent>

        <Can permission="devices:approve">
          <TabsContent value="devices" className="pt-4">
            <DevicesTab />
          </TabsContent>
        </Can>

        <TabsContent value="topology" className="pt-4">
          <TopologyEditor cameras={cameras} />
        </TabsContent>
      </Tabs>

      <CameraFormSheet
        open={sheetOpen}
        placedCoord={placedCoord}
        onOpenChange={(open) => {
          setSheetOpen(open);
          if (!open) setPlacementMode(false);
        }}
        onPlacementRequested={setPlacementMode}
        onPreviewChange={setPreviewCamera}
      />
    </>
  );
}
