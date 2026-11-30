import type { AxiosInstance } from 'axios';
import { BaseApiService } from '@/infrastructure/api/base/base-api.service';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import type { IceServersResponse } from '@/infrastructure/webrtc/base-peer-client';
import type { PublishTokenResponse } from '../types/stream.types';

export class MobileStreamService extends BaseApiService {
  constructor(client: AxiosInstance = apiClient) {
    super(client);
  }

  async issuePublishToken(deviceId: string): Promise<PublishTokenResponse> {
    try {
      const res = await this.client.post<PublishTokenResponse>(
        `/devices/${encodeURIComponent(deviceId)}/publish-token`,
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async updateCameraLocation(cameraId: string, lat: number, lng: number): Promise<void> {
    try {
      await this.client.patch(`/cameras/${encodeURIComponent(cameraId)}/location`, { lat, lng });
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async sendHeartbeat(
    cameraId: string,
    meta?: { batteryPct?: number; networkType?: string },
  ): Promise<{ ok: true; at: string }> {
    try {
      const res = await this.client.post<{ ok: true; at: string }>(
        `/cameras/${encodeURIComponent(cameraId)}/heartbeat`,
        meta ?? {},
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async getIceServers(): Promise<IceServersResponse> {
    try {
      const res = await this.client.get<IceServersResponse>('/stream/ice-servers');
      return res.data;
    } catch {
      return {
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
        ttlSec: 300,
      };
    }
  }
}

export const mobileStreamService = new MobileStreamService();
