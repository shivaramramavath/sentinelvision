export const REALTIME_EVENTS = {
  CandidateCreated: 'candidate.created',
  CandidateUpdated: 'candidate.updated',
  CameraStatus: 'camera.status',
  CameraSighting: 'camera.sighting',
  JourneyUpdated: 'journey.updated',
  AlertNew: 'alert.new',
  ReviewCompleted: 'review.completed',
  DevicePending: 'device.pending',
  DeviceUpdated: 'device.updated',
  CaseUpdated: 'case.updated',
  ReferenceUpdated: 'reference.updated',
} as const;

export const CLIENT_SOCKET_EVENTS = {
  SubscribeCase: 'subscribe.case',
  SubscribeCamera: 'subscribe.camera',
  Unsubscribe: 'unsubscribe',
} as const;

export interface DevicePendingPayload {
  deviceId: string;
  ownerId: string;
  status: string;
  timestamp: string;
}

export interface DeviceUpdatedPayload {
  deviceId: string;
  ownerId: string;
  status: string;
  cameraId?: string;
  actorId?: string;
  timestamp: string;
}

export interface RealtimeEventMap {
  'candidate.created': Record<string, unknown>;
  'candidate.updated': Record<string, unknown>;
  'sighting.changed': Record<string, unknown>;
  'camera.status': Record<string, unknown>;
  'camera.sighting': Record<string, unknown>;
  'journey.updated': Record<string, unknown>;
  'alert.new': Record<string, unknown>;
  'review.completed': Record<string, unknown>;
  'device.pending': DevicePendingPayload;
  'device.updated': DeviceUpdatedPayload;
  'case.updated': Record<string, unknown>;
  'reference.updated': Record<string, unknown>;
}

export type RealtimeEventName = keyof RealtimeEventMap;
export type RealtimeEventPayload<K extends RealtimeEventName> = RealtimeEventMap[K];
