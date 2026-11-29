import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { CAMERA_EVENTS } from '../../../cameras/domain/events/camera.events.js';
import { TOPOLOGY_EVENTS } from '../../../topology/domain/events/topology.events.js';
import { ContextService } from '../services/context.service.js';

@Injectable()
export class ContextRebuildListener {
  constructor(private readonly contextService: ContextService) {}

  @OnEvent(CAMERA_EVENTS.Created)
  @OnEvent(CAMERA_EVENTS.Updated)
  @OnEvent(CAMERA_EVENTS.Deleted)
  @OnEvent(CAMERA_EVENTS.StatusChanged)
  @OnEvent(CAMERA_EVENTS.ClockOffsetSet)
  @OnEvent(TOPOLOGY_EVENTS.EdgeUpserted)
  @OnEvent(TOPOLOGY_EVENTS.EdgeDeleted)
  async handleContextChanged(): Promise<void> {
    await this.contextService.rebuildAndCache();
  }
}
