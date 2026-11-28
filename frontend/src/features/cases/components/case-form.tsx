'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type { MapMouseEvent } from 'maplibre-gl';
import { ChevronDown, ChevronRight, MapPin } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import {
  Map as MapCn,
  MapControls,
  MapMarker,
  MarkerContent,
  useMap,
} from '@/shared/components/ui/map';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { Switch } from '@/shared/components/ui/switch';
import { caseFormSchema, type CaseFormValues } from '../schemas/case.schema';
import type { CaseDto, CaseGender, CasePriority, CreateCaseInput } from '../types/case.types';

function LocationClickBinder({
  onPick,
}: {
  onPick: (coords: { lat: number; lng: number }) => void;
}) {
  const { map } = useMap();
  useEffect(() => {
    if (!map) return;
    const handler = (e: MapMouseEvent) => {
      onPick({ lat: e.lngLat.lat, lng: e.lngLat.lng });
    };
    map.on('click', handler);
    map.getCanvas().style.cursor = 'crosshair';
    return () => {
      map.off('click', handler);
    };
  }, [map, onPick]);
  return null;
}

interface CaseFormProps {
  initialCase?: CaseDto;
  submitLabel?: string;
  isSubmitting?: boolean;
  onSubmit: (payload: CreateCaseInput) => Promise<void> | void;
  onCancel: () => void;
}

export function CaseForm({
  initialCase,
  submitLabel = 'Save draft',
  isSubmitting = false,
  onSubmit,
  onCancel,
}: CaseFormProps) {
  const { resolvedTheme } = useTheme();
  const mapTheme = resolvedTheme === 'dark' ? 'dark' : 'light';
  const [reporterOpen, setReporterOpen] = useState(Boolean(initialCase?.reporter));

  const form = useForm<CaseFormValues>({
    resolver: zodResolver(caseFormSchema),
    defaultValues: {
      personName: initialCase?.personName ?? '',
      age: initialCase?.age,
      gender: initialCase?.gender,
      heightCm: initialCase?.heightCm,
      clothing: initialCase?.clothing ?? '',
      bag: initialCase?.bag ?? '',
      distinguishingMarks: initialCase?.distinguishingMarks ?? '',
      priority: initialCase?.priority ?? 'normal',
      autoVerify: initialCase?.autoVerify ?? true,
      allowTraining: initialCase?.allowTraining ?? false,
      lastSeenPlaceText: initialCase?.lastSeen?.placeText ?? '',
      lastSeenLat: initialCase?.lastSeen?.lat,
      lastSeenLng: initialCase?.lastSeen?.lng,
      lastSeenTime: initialCase?.lastSeen?.time ? initialCase.lastSeen.time.slice(0, 16) : '',
      reporterName: initialCase?.reporter?.name ?? '',
      reporterPhone: initialCase?.reporter?.phone ?? '',
      reporterRelation: initialCase?.reporter?.relation ?? '',
    },
  });

  const lat = form.watch('lastSeenLat');
  const lng = form.watch('lastSeenLng');
  const priority = form.watch('priority');
  const gender = form.watch('gender');
  const autoVerify = form.watch('autoVerify');
  const allowTraining = form.watch('allowTraining');

  const handleFormSubmit = form.handleSubmit(async (v) => {
    const hasLastSeen =
      v.lastSeenPlaceText &&
      v.lastSeenLat !== undefined &&
      v.lastSeenLng !== undefined &&
      v.lastSeenTime;

    const hasReporter = v.reporterName && v.reporterPhone && v.reporterRelation;

    await onSubmit({
      personName: v.personName,
      age: v.age,
      gender: v.gender,
      heightCm: v.heightCm,
      clothing: v.clothing || undefined,
      bag: v.bag || undefined,
      distinguishingMarks: v.distinguishingMarks || undefined,
      priority: v.priority,
      autoVerify: v.autoVerify,
      allowTraining: v.allowTraining,
      lastSeen: hasLastSeen
        ? {
            placeText: v.lastSeenPlaceText!,
            lat: v.lastSeenLat!,
            lng: v.lastSeenLng!,
            time: new Date(v.lastSeenTime!).toISOString(),
          }
        : undefined,
      reporter: hasReporter
        ? {
            name: v.reporterName!,
            phone: v.reporterPhone!,
            relation: v.reporterRelation!,
          }
        : undefined,
    });
  });

  return (
    <form onSubmit={handleFormSubmit} className="space-y-6 pb-20">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left column: Person, Flags, Reporter */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Person details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="personName">Full name *</Label>
                <Input
                  id="personName"
                  placeholder="e.g. Arjun Rao"
                  {...form.register('personName')}
                />
                {form.formState.errors.personName && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.personName.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="age">Age</Label>
                  <Input
                    id="age"
                    type="number"
                    min={0}
                    max={120}
                    {...form.register('age', {
                      setValueAs: (val) => (val === '' ? undefined : Number(val)),
                    })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Gender</Label>
                  <Select
                    value={gender ?? ''}
                    onValueChange={(val) => form.setValue('gender', val as CaseGender)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                      <SelectItem value="unknown">Unknown</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="heightCm">Height (cm)</Label>
                  <Input
                    id="heightCm"
                    type="number"
                    min={0}
                    max={300}
                    {...form.register('heightCm', {
                      setValueAs: (val) => (val === '' ? undefined : Number(val)),
                    })}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Priority</Label>
                <Select
                  value={priority}
                  onValueChange={(val) => form.setValue('priority', val as CasePriority)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="clothing">Clothing</Label>
                <Input
                  id="clothing"
                  placeholder="Blue denim jacket, white sneakers"
                  {...form.register('clothing')}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="bag">Bag / items</Label>
                  <Input id="bag" placeholder="Black backpack" {...form.register('bag')} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="marks">Distinguishing marks</Label>
                  <Input
                    id="marks"
                    placeholder="Scar on left eyebrow"
                    {...form.register('distinguishingMarks')}
                  />
                </div>
              </div>

              <div className="space-y-3 border-t border-border pt-3">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-sm">Auto-verify high confidence</Label>
                    <p className="text-xs text-muted-foreground">
                      Automatically confirm strong matches above threshold.
                    </p>
                  </div>
                  <Switch
                    checked={autoVerify}
                    onCheckedChange={(v) => form.setValue('autoVerify', v)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-sm">Allow training</Label>
                    <p className="text-xs text-muted-foreground">
                      Permit consented samples for model calibration.
                    </p>
                  </div>
                  <Switch
                    checked={allowTraining}
                    onCheckedChange={(v) => form.setValue('allowTraining', v)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Reporter (collapsed by default) */}
          <Card>
            <CardHeader className="pb-3">
              <button
                type="button"
                onClick={() => setReporterOpen((o) => !o)}
                className="flex w-full items-center justify-between text-left"
              >
                <CardTitle className="text-base">Reporter contact (sensitive)</CardTitle>
                {reporterOpen ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
              </button>
            </CardHeader>
            {reporterOpen && (
              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="reporterName">Name</Label>
                  <Input id="reporterName" {...form.register('reporterName')} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="reporterPhone">Phone</Label>
                    <Input id="reporterPhone" {...form.register('reporterPhone')} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reporterRelation">Relation</Label>
                    <Input
                      id="reporterRelation"
                      placeholder="Mother / Guardian"
                      {...form.register('reporterRelation')}
                    />
                  </div>
                </div>
              </CardContent>
            )}
          </Card>
        </div>

        {/* Right column: Last seen & Map picker */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">Last seen</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="lastSeenPlaceText">Place description</Label>
              <Input
                id="lastSeenPlaceText"
                placeholder="Central Railway Station, Gate 2"
                {...form.register('lastSeenPlaceText')}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lastSeenTime">Date &amp; time</Label>
              <Input id="lastSeenTime" type="datetime-local" {...form.register('lastSeenTime')} />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" />
                  Click on map to pick last-seen coordinates
                </Label>
                {lat !== undefined && lng !== undefined && (
                  <Badge variant="secondary" className="font-mono text-xs">
                    {lat.toFixed(5)}, {lng.toFixed(5)}
                  </Badge>
                )}
              </div>

              <div className="h-[340px] w-full overflow-hidden rounded-lg border border-border">
                <MapCn
                  theme={mapTheme}
                  center={lng !== undefined && lat !== undefined ? [lng, lat] : [77.5946, 12.9716]}
                  zoom={13}
                >
                  <MapControls position="bottom-right" showZoom />
                  <LocationClickBinder
                    onPick={({ lat: pickedLat, lng: pickedLng }) => {
                      form.setValue('lastSeenLat', pickedLat);
                      form.setValue('lastSeenLng', pickedLng);
                    }}
                  />
                  {lat !== undefined && lng !== undefined && (
                    <MapMarker
                      longitude={lng}
                      latitude={lat}
                      draggable
                      onDragEnd={({ lng: dLng, lat: dLat }) => {
                        form.setValue('lastSeenLat', dLat);
                        form.setValue('lastSeenLng', dLng);
                      }}
                    >
                      <MarkerContent>
                        <div className="h-4 w-4 rounded-full border-2 border-white bg-rose-500 shadow" />
                      </MarkerContent>
                    </MapMarker>
                  )}
                </MapCn>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Sticky footer */}
      <div className="sticky bottom-0 z-10 flex items-center justify-end gap-3 border-t border-border bg-background/95 py-3 backdrop-blur">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
