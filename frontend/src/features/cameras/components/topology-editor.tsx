'use client';

import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Can } from '@/features/auth/components/can';
import { LazyCameraMap as CameraMap } from '@/shared/components/map/lazy-map';
import { TopologyLayer } from '@/shared/components/map/topology-layer';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { useTopology, useTopologyMutations } from '../hooks/use-topology';
import type { MapCamera } from '../types/camera.types';

interface TopologyEditorProps {
  cameras: MapCamera[];
}

export function TopologyEditor({ cameras }: TopologyEditorProps) {
  const { data: edges = [] } = useTopology();
  const { upsertEdge, deleteEdge } = useTopologyMutations();

  const [fromCamera, setFromCamera] = useState<string>('');
  const [toCamera, setToCamera] = useState<string>('');
  const [minTravelSec, setMinTravelSec] = useState<number>(5);
  const [maxTravelSec, setMaxTravelSec] = useState<number>(30);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const topologyLayer = useMemo(() => new TopologyLayer(), []);
  const extraLayers = useMemo(() => [topologyLayer], [topologyLayer]);

  useEffect(() => {
    topologyLayer.setData(cameras, edges);
  }, [topologyLayer, cameras, edges]);

  const camNameById = useMemo(() => new Map(cameras.map((c) => [c.id, c.name])), [cameras]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!fromCamera || !toCamera) {
      setErrorMsg('Select both source and destination cameras.');
      return;
    }
    if (fromCamera === toCamera) {
      setErrorMsg('Source and destination cameras must differ.');
      return;
    }
    if (minTravelSec > maxTravelSec) {
      setErrorMsg('Minimum travel time cannot exceed maximum travel time.');
      return;
    }
    try {
      await upsertEdge.mutateAsync({
        fromCamera,
        toCamera,
        minTravelSec,
        maxTravelSec,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save edge');
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
      <div className="space-y-4">
        <Can permission="cameras:manage">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Add / Update Edge</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAdd} className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-xs">From camera</Label>
                  <Select value={fromCamera} onValueChange={setFromCamera}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select source camera" />
                    </SelectTrigger>
                    <SelectContent>
                      {cameras.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">To camera</Label>
                  <Select value={toCamera} onValueChange={setToCamera}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select destination camera" />
                    </SelectTrigger>
                    <SelectContent>
                      {cameras.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="topo-min" className="text-xs">
                      Min travel (s)
                    </Label>
                    <Input
                      id="topo-min"
                      type="number"
                      min={0}
                      value={minTravelSec}
                      onChange={(e) => setMinTravelSec(Number(e.target.value))}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="topo-max" className="text-xs">
                      Max travel (s)
                    </Label>
                    <Input
                      id="topo-max"
                      type="number"
                      min={0}
                      value={maxTravelSec}
                      onChange={(e) => setMaxTravelSec(Number(e.target.value))}
                    />
                  </div>
                </div>

                {errorMsg && <p className="text-xs text-destructive">{errorMsg}</p>}

                <Button type="submit" size="sm" className="w-full" disabled={upsertEdge.isPending}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  {upsertEdge.isPending ? 'Saving…' : 'Save edge'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </Can>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Configured Edges ({edges.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {edges.length === 0 ? (
              <p className="text-xs text-muted-foreground">No topology edges configured yet.</p>
            ) : (
              edges.map((edge) => (
                <div
                  key={edge.id}
                  className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 font-medium">
                      <span className="truncate">
                        {camNameById.get(edge.fromCamera) ?? edge.fromCamera}
                      </span>
                      <ArrowRight className="h-3 w-3 shrink-0 text-muted-foreground" />
                      <span className="truncate">
                        {camNameById.get(edge.toCamera) ?? edge.toCamera}
                      </span>
                    </div>
                    <div className="text-muted-foreground tabular-nums">
                      {edge.minTravelSec}s – {edge.maxTravelSec}s
                    </div>
                  </div>
                  <Can permission="cameras:manage">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label="Delete edge"
                      disabled={deleteEdge.isPending}
                      onClick={() => deleteEdge.mutate(edge.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </Can>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <CameraMap cameras={cameras} extraLayers={extraLayers} className="min-h-[540px]" />
    </div>
  );
}
