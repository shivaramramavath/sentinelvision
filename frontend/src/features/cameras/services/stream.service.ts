import type { AxiosInstance } from 'axios';
import { BaseApiService } from '@/infrastructure/api/base/base-api.service';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import type { IceServersResponse } from '@/infrastructure/webrtc/base-peer-client';
import type {
  CreateCameraInput,
  MapCamera,
  TopologyEdgeDto,
  UpdateCameraInput,
  UpsertTopologyEdgeInput,
} from '../types/camera.types';
import type { CameraDetailDto, ViewTokenResponse } from '../types/stream.types';

export class StreamService extends BaseApiService {
  constructor(client: AxiosInstance = apiClient) {
    super(client);
  }

  async listMapCameras(): Promise<MapCamera[]> {
    try {
      const res = await this.client.get<MapCamera[]>('/cameras/map');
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

  async listCameras(params?: {
    type?: string;
    status?: string;
    limit?: number;
  }): Promise<{ items: CameraDetailDto[]; nextCursor: string | null }> {
    try {
      const res = await this.client.get<{
        items: CameraDetailDto[];
        nextCursor: string | null;
      }>('/cameras', { params });
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async createCamera(input: CreateCameraInput): Promise<CameraDetailDto> {
    try {
      const res = await this.client.post<CameraDetailDto>('/cameras', input);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async updateCamera(cameraId: string, patch: UpdateCameraInput): Promise<CameraDetailDto> {
    try {
      const res = await this.client.patch<CameraDetailDto>(
        `/cameras/${encodeURIComponent(cameraId)}`,
        patch,
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async deleteCamera(cameraId: string): Promise<void> {
    try {
      await this.client.delete(`/cameras/${encodeURIComponent(cameraId)}`);
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async listTopologyEdges(): Promise<TopologyEdgeDto[]> {
    try {
      const res = await this.client.get<TopologyEdgeDto[]>('/topology/edges');
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async upsertTopologyEdge(input: UpsertTopologyEdgeInput): Promise<TopologyEdgeDto> {
    try {
      const res = await this.client.post<TopologyEdgeDto>('/topology/edges', input);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async updateTopologyEdge(
    id: string,
    patch: { minTravelSec: number; maxTravelSec: number },
  ): Promise<TopologyEdgeDto> {
    try {
      const res = await this.client.patch<TopologyEdgeDto>(
        `/topology/edges/${encodeURIComponent(id)}`,
        patch,
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async deleteTopologyEdge(id: string): Promise<void> {
    try {
      await this.client.delete(`/topology/edges/${encodeURIComponent(id)}`);
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async issueViewToken(cameraId: string): Promise<ViewTokenResponse> {
    try {
      const res = await this.client.post<ViewTokenResponse>(
        `/cameras/${encodeURIComponent(cameraId)}/view-token`,
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async getCamera(cameraId: string): Promise<CameraDetailDto> {
    try {
      const res = await this.client.get<CameraDetailDto>(
        `/cameras/${encodeURIComponent(cameraId)}`,
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async setManualClockOffset(
    cameraId: string,
    offsetMs: number,
    reason: string,
  ): Promise<CameraDetailDto> {
    try {
      const res = await this.client.patch<CameraDetailDto>(
        `/cameras/${encodeURIComponent(cameraId)}/clock-offset`,
        { offsetMs, reason },
      );
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }
}

export const streamService = new StreamService();
