import { create } from 'zustand';
import type { AuthActions, AuthState, Permission, UserDto } from '../types/auth.types';

type AuthStore = AuthState & AuthActions;

const INITIAL_STATE: AuthState = {
  status: 'loading',
  accessToken: null,
  user: null,
  permissions: [],
};

const useAuthStore = create<AuthStore>((set, get) => ({
  ...INITIAL_STATE,
  setSession(token: string, user: UserDto, permissions?: Permission[]) {
    set((state) => ({
      status: 'authenticated',
      accessToken: token,
      user,
      permissions: permissions ?? state.permissions,
    }));
  },
  setPermissions(permissions: Permission[]) {
    set({ permissions });
  },
  setAnonymous() {
    set({
      status: 'anonymous',
      accessToken: null,
      user: null,
      permissions: [],
    });
  },
  clear() {
    set({
      status: 'anonymous',
      accessToken: null,
      user: null,
      permissions: [],
    });
  },
  can(permission: Permission) {
    return get().permissions.includes(permission);
  },
}));

export const useAuthStatus = () => useAuthStore((s) => s.status);
export const useAuthUser = () => useAuthStore((s) => s.user);
export const useAuthPermissions = () => useAuthStore((s) => s.permissions);
export const useAuthAccessToken = () => useAuthStore((s) => s.accessToken);
export const useCan = (permission: Permission) =>
  useAuthStore((s) => s.permissions.includes(permission));
export const useSetAuthSession = () => useAuthStore((s) => s.setSession);
export const useSetAuthPermissions = () => useAuthStore((s) => s.setPermissions);
export const useClearAuth = () => useAuthStore((s) => s.clear);

export function getAccessToken(): string | null {
  return useAuthStore.getState().accessToken;
}

export function applyAuthSession(token: string, user: UserDto, permissions?: Permission[]): void {
  useAuthStore.getState().setSession(token, user, permissions);
}

export function clearAuthSession(): void {
  useAuthStore.getState().clear();
}
