import { create } from 'zustand';

interface StepUpStoreState {
  open: boolean;
  setOpen: (open: boolean) => void;
}

const useStepUpStore = create<StepUpStoreState>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));

let pendingStepUpPromise: Promise<boolean> | null = null;
let resolvePendingStepUp: ((verified: boolean) => void) | null = null;

export const useStepUpOpen = () => useStepUpStore((s) => s.open);

export function requestStepUp(): Promise<boolean> {
  if (!pendingStepUpPromise) {
    pendingStepUpPromise = new Promise<boolean>((resolve) => {
      resolvePendingStepUp = resolve;
      useStepUpStore.getState().setOpen(true);
    });
  }
  return pendingStepUpPromise;
}

export function completeStepUp(verified: boolean): void {
  useStepUpStore.getState().setOpen(false);
  const resolver = resolvePendingStepUp;
  resolvePendingStepUp = null;
  pendingStepUpPromise = null;
  resolver?.(verified);
}
