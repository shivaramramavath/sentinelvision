import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import type { DeviceDto } from '../../application/dto/device.dto.js';

export interface DeviceCommand {
  execute(actor: AccessClaims, deviceId: string): Promise<DeviceDto>;
}
