import { AuthService } from '@/features/auth/services/auth.service';
import { DeviceService } from '@/features/devices/services/device.service';
import { UserService } from '@/features/users/services/user.service';
import { apiClient } from '@/infrastructure/api/client/axios.client';

export const httpClient = apiClient;
export const authService = new AuthService(httpClient);
export const userService = new UserService(httpClient);
export const deviceService = new DeviceService(httpClient);
