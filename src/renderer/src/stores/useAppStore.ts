import { create } from 'zustand';
import type { ImageCardStyle, LicenseStatus } from '../../../main/shared/types';

export type NavTab = 'pos' | 'inventory' | 'wholesale' | 'online' | 'customers' | 'finance' | 'lan' | 'settings';
export type ThemeMode = 'dark' | 'light';

export interface UserSession {
  id: number;
  username: string;
  full_name: string;
  role: 'owner' | 'manager' | 'cashier';
}

export interface ShiftState {
  id: number;
  cashier_id: number;
  cashier_name?: string;
  opening_cash: number;
  status: 'open' | 'closed';
}

interface ToastMessage {
  id: number;
  text: string;
  kind: 'success' | 'error' | 'info';
}

interface AppStore {
  user: UserSession | null;
  shift: ShiftState | null;
  licenseStatus: LicenseStatus | null;
  theme: ThemeMode;
  imageStyle: ImageCardStyle;
  activeTab: NavTab;
  enabledModules: { wholesale: boolean; online: boolean; lan: boolean; finance: boolean };
  settings: Record<string, string>;
  refreshTick: number;
  toast: ToastMessage | null;

  setUser: (user: UserSession | null) => void;
  setShift: (shift: ShiftState | null) => void;
  setLicenseStatus: (licenseStatus: LicenseStatus | null) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setImageStyle: (style: ImageCardStyle) => void;
  setActiveTab: (tab: NavTab) => void;
  setSettings: (settings: Record<string, string>) => void;
  bumpRefresh: () => void;
  showToast: (text: string, kind?: 'success' | 'error' | 'info') => void;
}

export const useAppStore = create<AppStore>((set, get) => ({
  user: null,
  shift: null,
  licenseStatus: null,
  theme: (localStorage.getItem('elgolea_v2_theme') as ThemeMode) || 'dark',
  imageStyle: (localStorage.getItem('elgolea_v2_img_style') as ImageCardStyle) || 'cutout',
  activeTab: 'pos',
  enabledModules: { wholesale: true, online: true, lan: true, finance: true },
  settings: {},
  refreshTick: 0,
  toast: null,

  setUser: (user) => set({ user }),
  setShift: (shift) => set({ shift }),
  setLicenseStatus: (licenseStatus) => set({ licenseStatus }),
  setTheme: (theme) => {
    localStorage.setItem('elgolea_v2_theme', theme);
    set({ theme });
  },
  toggleTheme: () => {
    const next: ThemeMode = get().theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('elgolea_v2_theme', next);
    window.api.saveSettings({ theme: next }).catch(() => {});
    set({ theme: next });
  },
  setImageStyle: (imageStyle) => {
    localStorage.setItem('elgolea_v2_img_style', imageStyle);
    window.api.saveSettings({ image_card_style: imageStyle }).catch(() => {});
    set({ imageStyle });
  },
  setActiveTab: (activeTab) => set({ activeTab }),
  setSettings: (settings) => {
    let modules = get().enabledModules;
    if (settings.enabled_modules) {
      try {
        modules = { ...modules, ...JSON.parse(settings.enabled_modules) };
      } catch {}
    }
    const theme = (settings.theme as ThemeMode) || get().theme;
    const imageStyle = (settings.image_card_style as ImageCardStyle) || get().imageStyle;
    set({ settings, enabledModules: modules, theme, imageStyle });
  },
  bumpRefresh: () => set((s) => ({ refreshTick: s.refreshTick + 1 })),
  showToast: (text, kind = 'success') => {
    const id = Date.now();
    set({ toast: { id, text, kind } });
    setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, 3200);
  }
}));
