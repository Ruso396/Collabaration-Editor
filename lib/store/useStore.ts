import { create } from 'zustand';

interface AppState {
  isOffline: boolean;
  setOffline: (status: boolean) => void;
  // We can add sync queue status here later
}

export const useStore = create<AppState>((set) => ({
  isOffline: false,
  setOffline: (status) => set({ isOffline: status }),
}));
