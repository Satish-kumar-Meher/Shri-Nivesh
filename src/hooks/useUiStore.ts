import { create } from 'zustand';

interface UiState {
  isSearchOpen: boolean;
  isMobileNavOpen: boolean;
  openSearch: () => void;
  closeSearch: () => void;
  openMobileNav: () => void;
  closeMobileNav: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  isSearchOpen: false,
  isMobileNavOpen: false,
  openSearch: () => set({ isSearchOpen: true, isMobileNavOpen: false }),
  closeSearch: () => set({ isSearchOpen: false }),
  openMobileNav: () => set({ isMobileNavOpen: true, isSearchOpen: false }),
  closeMobileNav: () => set({ isMobileNavOpen: false }),
}));
