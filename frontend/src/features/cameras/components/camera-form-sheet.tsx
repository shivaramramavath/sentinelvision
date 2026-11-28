'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/shared/components/ui/form';
import { Input } from '@/shared/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/shared/components/ui/sheet';
import { Slider } from '@/shared/components/ui/slider';
import { Tabs, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import type { MapCamera, CameraType } from '../types/camera.types';
import { useCameraMutations } from '../hooks/use-cameras';

// ─── Schema ───────────────────────────────────────────────────────────────────

const schema = z
  .object({
    type: z.enum(['cctv', 'mobile']),
    name: z.string().min(2, 'Name must be at least 2 characters'),
    description: z.string().optional(),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    heading: z.number().min(0).max(359),
    fovDeg: z.number().min(1).max(360),
    rangeM: z.number().min(1).max(10000),
    rtspUrl: z.string().optional(),
  })
  .refine(
    (d) => {
      if (d.type === 'cctv' && d.rtspUrl) {
        return d.rtspUrl.startsWith('rtsp://');
      }
      return true;
    },
    { message: 'RTSP URL must start with rtsp://', path: ['rtspUrl'] },
  );

type FormValues = z.infer<typeof schema>;

// ─── Compass Dial ─────────────────────────────────────────────────────────────

function CompassDial({ value, onChange }: { value: number; onChange: (deg: number) => void }) {
  const SIZE = 80;
  const cx = SIZE / 2;
  const cy = SIZE / 2;
  const r = SIZE / 2 - 4;

  const rad = ((value - 90) * Math.PI) / 180;
  const nx = cx + r * Math.cos(rad);
  const ny = cy + r * Math.sin(rad);

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = (e.target as SVGElement).closest('svg')!.getBoundingClientRect();
    const x = e.clientX - rect.left - cx;
    const y = e.clientY - rect.top - cy;
    const deg = Math.round((Math.atan2(y, x) * 180) / Math.PI + 90 + 360) % 360;
    onChange(deg);
  };

  return (
    <div className="flex items-center gap-3">
      <svg
        width={SIZE}
        height={SIZE}
        className="cursor-pointer select-none"
        onClick={handleClick}
        aria-label={`Compass dial – ${value}°`}
      >
        <circle cx={cx} cy={cy} r={r} className="fill-muted stroke-border" strokeWidth={2} />
        {/* Cardinal markers */}
        {['N', 'E', 'S', 'W'].map((label, i) => {
          const a = ((i * 90 - 90) * Math.PI) / 180;
          const tx = cx + (r - 10) * Math.cos(a);
          const ty = cy + (r - 10) * Math.sin(a);
          return (
            <text
              key={label}
              x={tx}
              y={ty}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={9}
              className="fill-muted-foreground font-medium"
            >
              {label}
            </text>
          );
        })}
        {/* Needle */}
        <line
          x1={cx}
          y1={cy}
          x2={nx}
          y2={ny}
          className="stroke-primary"
          strokeWidth={2}
          strokeLinecap="round"
        />
        <circle cx={cx} cy={cy} r={3} className="fill-primary" />
      </svg>
      <span className="tabular-nums text-sm">{value}°</span>
    </div>
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface CameraFormSheetProps {
  open: boolean;
  /** Coordinates pre-filled (from map click or placement drag) */
  placedCoord?: { lat: number; lng: number } | null;
  onOpenChange: (open: boolean) => void;
  /** Parent should update this whenever the user drags the placement marker */
  onPlacementRequested: (enabled: boolean) => void;
  /** Called with preview data so the parent's CameraMap can show a live cone */
  onPreviewChange?: (preview: MapCamera | null) => void;
}

const DEFAULT_VALUES: FormValues = {
  type: 'cctv',
  name: '',
  description: '',
  lat: 0,
  lng: 0,
  heading: 0,
  fovDeg: 90,
  rangeM: 50,
  rtspUrl: '',
};

// ─── Component ────────────────────────────────────────────────────────────────

export function CameraFormSheet({
  open,
  placedCoord,
  onOpenChange,
  onPlacementRequested,
  onPreviewChange,
}: CameraFormSheetProps) {
  const { createCamera } = useCameraMutations();
  const [inPlacement, setInPlacement] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: DEFAULT_VALUES,
  });

  const watchedValues = form.watch();

  // ── Sync map click coord → form ───────────────────────────────────────────
  useEffect(() => {
    if (placedCoord) {
      form.setValue('lat', placedCoord.lat, { shouldValidate: true });
      form.setValue('lng', placedCoord.lng, { shouldValidate: true });
      setInPlacement(false);
      onPlacementRequested(false);
    }
  }, [placedCoord, form, onPlacementRequested]);

  // ── Live cone preview ─────────────────────────────────────────────────────
  useEffect(() => {
    const { lat, lng, heading, fovDeg, rangeM, type } = watchedValues;
    if (!lat || !lng) {
      onPreviewChange?.(null);
      return;
    }
    onPreviewChange?.({
      id: '__preview__',
      type: type as CameraType,
      name: 'Preview',
      lat,
      lng,
      heading,
      fovDeg,
      rangeM,
      status: 'registered',
    });
  }, [
    watchedValues.lat,
    watchedValues.lng,
    watchedValues.heading,
    watchedValues.fovDeg,
    watchedValues.rangeM,
    watchedValues.type,
    onPreviewChange,
  ]);

  // ── Reset on close ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!open) {
      form.reset(DEFAULT_VALUES);
      setInPlacement(false);
      onPlacementRequested(false);
      onPreviewChange?.(null);
    }
  }, [open, form, onPlacementRequested, onPreviewChange]);

  const handlePlacementToggle = () => {
    const next = !inPlacement;
    setInPlacement(next);
    onPlacementRequested(next);
  };

  const onSubmit = async (values: FormValues) => {
    await createCamera.mutateAsync({
      type: values.type,
      name: values.name,
      description: values.description,
      lat: values.lat,
      lng: values.lng,
      heading: values.heading,
      fovDeg: values.fovDeg,
      rangeM: values.rangeM,
      rtspUrl: values.type === 'cctv' ? values.rtspUrl : undefined,
    });
    onOpenChange(false);
  };

  const isCctv = watchedValues.type === 'cctv';
  const hasLocation = Boolean(watchedValues.lat && watchedValues.lng);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-[420px] flex-col overflow-y-auto sm:max-w-[420px]">
        <SheetHeader>
          <SheetTitle>Add Camera</SheetTitle>
          <SheetDescription>
            Place the camera on the map, then fill in its details.
          </SheetDescription>
        </SheetHeader>

        <Form {...form}>
          <form
            id="camera-form"
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-1 flex-col gap-5 py-4"
          >
            {/* Type selector */}
            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Type</FormLabel>
                  <Tabs
                    value={field.value}
                    onValueChange={(v) => field.onChange(v as CameraType)}
                    className="w-full"
                  >
                    <TabsList className="w-full">
                      <TabsTrigger value="cctv" className="flex-1">
                        CCTV / IP
                      </TabsTrigger>
                      <TabsTrigger value="mobile" className="flex-1">
                        Mobile phone
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Name */}
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="Entrance cam 1" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Location */}
            <div className="space-y-2">
              <FormLabel>Location</FormLabel>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={inPlacement ? 'default' : 'outline'}
                  onClick={handlePlacementToggle}
                  className="text-xs"
                >
                  {inPlacement ? '📍 Click map to place…' : 'Pick on map'}
                </Button>
                {hasLocation && (
                  <Badge variant="secondary" className="font-mono text-xs">
                    {watchedValues.lat.toFixed(5)}, {watchedValues.lng.toFixed(5)}
                  </Badge>
                )}
              </div>
              <FormMessage>{form.formState.errors.lat?.message}</FormMessage>
            </div>

            {/* Heading */}
            <FormField
              control={form.control}
              name="heading"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Heading</FormLabel>
                  <FormControl>
                    <CompassDial value={field.value} onChange={field.onChange} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* FOV */}
            <FormField
              control={form.control}
              name="fovDeg"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-center justify-between">
                    <FormLabel>Field of view</FormLabel>
                    <span className="text-sm tabular-nums text-muted-foreground">
                      {field.value}°
                    </span>
                  </div>
                  <FormControl>
                    <Slider
                      min={1}
                      max={360}
                      step={1}
                      value={[field.value]}
                      onValueChange={([v]) => field.onChange(v)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Range */}
            <FormField
              control={form.control}
              name="rangeM"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-center justify-between">
                    <FormLabel>Range</FormLabel>
                    <span className="text-sm tabular-nums text-muted-foreground">
                      {field.value} m
                    </span>
                  </div>
                  <FormControl>
                    <Slider
                      min={1}
                      max={1000}
                      step={5}
                      value={[field.value]}
                      onValueChange={([v]) => field.onChange(v)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* RTSP URL (CCTV only) */}
            {isCctv && (
              <FormField
                control={form.control}
                name="rtspUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>RTSP URL</FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        placeholder="rtsp://user:pass@192.168.1.1/stream"
                        autoComplete="off"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </form>
        </Form>

        <SheetFooter className="mt-auto pt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            form="camera-form"
            type="submit"
            disabled={createCamera.isPending || !hasLocation}
          >
            {createCamera.isPending ? 'Saving…' : 'Add camera'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
