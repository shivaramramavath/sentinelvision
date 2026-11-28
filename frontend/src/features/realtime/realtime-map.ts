import type { RealtimeEventName } from '@/infrastructure/websocket/socket.events';

export const REALTIME_INVALIDATION_MAP: Partial<
  Record<RealtimeEventName, readonly (readonly string[])[]>
> = {
  'device.pending': [['devices', 'pending'], ['devices']],
  'device.updated': [['devices', 'mine'], ['devices', 'pending'], ['devices']],
  'camera.status': [['cameras']],
  'camera.sighting': [['cameras'], ['sightings']],
  'case.updated': [['cases']],
  'candidate.created': [['candidates']],
  'candidate.updated': [['candidates']],
  'journey.updated': [['journey']],
  'alert.new': [['alerts']],
  'review.completed': [['reviews'], ['candidates']],
  'reference.updated': [['references']],
};
