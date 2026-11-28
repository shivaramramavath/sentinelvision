import { create } from 'zustand';
import type { Role, UserDto, UserStatus } from '@/features/auth/types/auth.types';

interface UserFilters {
  role?: Role;
  status?: UserStatus;
}

interface UserStoreState {
  selectedUser: UserDto | null;
  filters: UserFilters;
  setSelectedUser: (user: UserDto | null) => void;
  setFilters: (filters: UserFilters) => void;
  reset: () => void;
}

const useUserStore = create<UserStoreState>((set) => ({
  selectedUser: null,
  filters: {},
  setSelectedUser: (selectedUser) => set({ selectedUser }),
  setFilters: (filters) => set({ filters }),
  reset: () => set({ selectedUser: null, filters: {} }),
}));

export const useSelectedUser = () => useUserStore((s) => s.selectedUser);
export const useUserFilters = () => useUserStore((s) => s.filters);
export const useSetSelectedUser = () => useUserStore((s) => s.setSelectedUser);
export const useSetUserFilters = () => useUserStore((s) => s.setFilters);
