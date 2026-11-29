'use client';

export interface MapLayersState {
  cameras: boolean;
  fov: boolean;
  sightings: boolean;
  route: boolean;
  topology: boolean;
}

const LAYERS: Array<{ key: keyof MapLayersState; label: string }> = [
  { key: 'cameras', label: 'Cameras' },
  { key: 'fov', label: 'FOV' },
  { key: 'sightings', label: 'Sightings' },
  { key: 'route', label: 'Journey' },
  { key: 'topology', label: 'Topology' },
];

export function LayerToggles({
  value,
  onChange,
}: {
  value: MapLayersState;
  onChange: (next: MapLayersState) => void;
}) {
  return (
    <div className="inline-flex flex-wrap rounded-md border border-border bg-muted/40 p-0.5">
      {LAYERS.map((layer) => {
        const active = value[layer.key];
        return (
          <button
            key={layer.key}
            type="button"
            onClick={() => onChange({ ...value, [layer.key]: !active })}
            className={`rounded px-2.5 py-1 text-[11px] font-medium ${
              active ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
            }`}
          >
            {layer.label}
          </button>
        );
      })}
    </div>
  );
}
