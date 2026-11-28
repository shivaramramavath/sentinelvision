import { create } from 'zustand';

export interface UiState {
  sidebarExpanded: boolean;
  commandOpen: boolean;
  setSidebarExpanded: (expanded: boolean) => void;
  setCommandOpen: (open: boolean) => void;
  toggleCommand: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  sidebarExpanded: false,
  commandOpen: false,
  setSidebarExpanded: (sidebarExpanded) => set({ sidebarExpanded }),
  setCommandOpen: (commandOpen) => set({ commandOpen }),
  toggleCommand: () => set((s) => ({ commandOpen: !s.commandOpen })),
}));
