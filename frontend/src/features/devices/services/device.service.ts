import type { AxiosInstance } from 'axios';
import { BaseApiService } from '@/infrastructure/api/base/base-api.service';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'revoked';

export interface DeviceDto {
  id: string;
  ownerId: string;
  name: string;
  approvalStatus: ApprovalStatus;
  cameraId?: string;
  ownerName?: string;
  createdAt: string;
}

export interface RegisterDeviceRequest {
  name: string;
  fingerprint?: string;
}

export interface IDeviceService {
  registerDevice(input: RegisterDeviceRequest): Promise<DeviceDto>;
  getMyDevice(): Promise<DeviceDto | null>;
  listPendingDevices(): Promise<DeviceDto[]>;
  approveDevice(id: string): Promise<DeviceDto>;
  rejectDevice(id: string): Promise<DeviceDto>;
  revokeDevice(id: string): Promise<DeviceDto>;
}

export class DeviceService extends BaseApiService implements IDeviceService {
  constructor(client?: AxiosInstance) {
    super(client);
  }

  async registerDevice(input: RegisterDeviceRequest): Promise<DeviceDto> {
    try {
      const res = await this.client.post<DeviceDto>('/devices/register', input);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async getMyDevice(): Promise<DeviceDto | null> {
    try {
      const res = await this.client.get<DeviceDto | null>('/devices/mine');
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async listPendingDevices(): Promise<DeviceDto[]> {
    try {
      const res = await this.client.get<DeviceDto[]>('/devices', {
        params: { status: 'pending' },
      });
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async approveDevice(id: string): Promise<DeviceDto> {
    try {
      const res = await this.client.patch<DeviceDto>(`/devices/${id}/approve`);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async rejectDevice(id: string): Promise<DeviceDto> {
    try {
      const res = await this.client.patch<DeviceDto>(`/devices/${id}/reject`);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async revokeDevice(id: string): Promise<DeviceDto> {
    try {
      const res = await this.client.patch<DeviceDto>(`/devices/${id}/revoke`);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }
}
