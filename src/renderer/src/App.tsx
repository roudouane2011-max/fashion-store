import React, { useEffect, useState } from 'react';
import {
  FileText,
  Keyboard,
  LogOut,
  Moon,
  Package,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sun,
  Truck,
  Users,
  Wallet
} from 'lucide-react';
import brandIcon from './assets/brand-icon.png';
import { useAppStore, type NavTab } from './stores/useAppStore';
import { ShortcutsModal } from './components/ShortcutsModal';
import { LicenseModal } from './components/LicenseModal';
import { LoginScreen } from './screens/LoginScreen';
import type { LicenseStatus } from '../../main/shared/types';
import { POSScreen } from './screens/POSScreen';
import { InventoryScreen } from './screens/InventoryScreen';
import { WholesaleScreen } from './screens/WholesaleScreen';
import { OrdersScreen } from './screens/OrdersScreen';
import { CustomersScreen } from './screens/CustomersScreen';
import { FinanceScreen } from './screens/FinanceScreen';
import { LanMobileScreen } from './screens/LanMobileScreen';
import { SettingsScreen } from './screens/SettingsScreen';

export function App(): React.ReactElement {
  const {
    user,
    setUser,
    shift,
    setShift,
    licenseStatus,
    setLicenseStatus,
    theme,
    toggleTheme,
    activeTab,
    setActiveTab,
    enabledModules,
    setSettings,
    bumpRefresh,
    toast
  } = useAppStore();
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showLicenseModal, setShowLicenseModal] = useState(false);

  useEffect(() => {
    void window.api.getSettings().then((s: unknown) => setSettings(s as Record<string, string>));
    void window.api.getLicenseStatus().then((st: unknown) => setLicenseStatus(st as LicenseStatus));
    const unsub = window.api.onDataUpdated(() => bumpRefresh());
    return unsub;
  }, []);

  useEffect(() => {
    if (user) {
      void window.api.getCurrentShift(user.id).then((s: unknown) => setShift(s as typeof shift));
    }
  }, [user?.id]);

  const isCashier = user?.role === 'cashier';

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode; visible: boolean }> = [
    { id: 'pos', label: 'نقطة البيع السريعة', icon: <ShoppingBag className="w-4 h-4 elgolea-icon" />, visible: true },
    { id: 'inventory', label: 'المخزون والباركود', icon: <Package className="w-4 h-4 elgolea-icon" />, visible: true },
    {
      id: 'wholesale',
      label: 'الجملة والسيري',
      icon: <FileText className="w-4 h-4 elgolea-icon" />,
      visible: enabledModules.wholesale
    },
    {
      id: 'online',
      label: 'طلبيات الولايات (58)',
      icon: <Truck className="w-4 h-4 elgolea-icon" />,
      visible: enabledModules.online
    },
    { id: 'customers', label: 'العملاء والديون', icon: <Users className="w-4 h-4 elgolea-icon" />, visible: true },
    {
      id: 'finance',
      label: 'الصندوق والمالية والزكاة',
      icon: <Wallet className="w-4 h-4 elgolea-icon" />,
      visible: enabledModules.finance
    },
    {
      id: 'lan',
      label: 'تطبيق الهاتف Wi-Fi',
      icon: <Smartphone className="w-4 h-4 elgolea-icon" />,
      visible: enabledModules.lan && !isCashier
    },
    { id: 'settings', label: 'الإعدادات', icon: <Settings className="w-4 h-4 elgolea-icon" />, visible: !isCashier }
  ];

  useEffect(() => {
    if (!user) return;
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'F1') {
        e.preventDefault();
        setShowShortcuts((s) => !s);
        return;
      }
      if (e.key === 'Escape') {
        setShowShortcuts(false);
        return;
      }
      if (e.altKey && e.key >= '1' && e.key <= '8') {
        const visibleTabs = navItems.filter((n) => n.visible);
        const picked = visibleTabs[Number(e.key) - 1];
        if (picked) {
          e.preventDefault();
          setActiveTab(picked.id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [user, isCashier, enabledModules]);

  const toastBanner = toast ? (
    <div
      className="fixed bottom-5 left-5 z-[60] glass-panel rounded-2xl px-4 py-3 text-xs font-bold"
      style={{
        borderColor:
          toast.kind === 'error' ? 'var(--p-danger)' : toast.kind === 'info' ? 'var(--p-primary-light)' : 'var(--p-success)',
        color:
          toast.kind === 'error' ? 'var(--p-danger)' : toast.kind === 'info' ? 'var(--p-primary-light)' : 'var(--p-success)'
      }}
    >
      {toast.text}
    </div>
  ) : null;

  if (!user) {
    return (
      <>
        {toastBanner}
        <LoginScreen />
      </>
    );
  }

  const handleLogout = async (): Promise<void> => {
    await window.api.logout();
    setUser(null);
    setShift(null);
  };

  return (
    <div data-theme={theme} className="app-canvas p-3 md:p-4 space-y-4">
      {toastBanner}

      {/* Top Glass Header */}
      <header className="glass-panel rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl p-1 flex items-center justify-center border" style={{ borderColor: 'rgba(245,158,11,0.38)', background: 'linear-gradient(135deg, rgba(245,158,11,0.18), rgba(37,99,235,0.18))' }}>
            <img src={brandIcon} alt="EL GOLEA FASHION" className="w-full h-full object-contain rounded-lg" />
          </div>
          <div>
            <h1 className="text-base font-extrabold">EL GOLEA FASHION</h1>
            <p className="text-xs" style={{ color: 'var(--p-muted)' }}>
              {user.full_name} • {user.role === 'owner' ? 'المالك' : user.role === 'manager' ? 'مدير' : 'كاشير'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setShowLicenseModal(true)}
            className="neu-btn px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
            style={{
              color: licenseStatus?.isLicensed
                ? 'var(--p-success)'
                : licenseStatus?.isTrial
                  ? 'var(--p-gold)'
                  : 'var(--p-danger)'
            }}
            title="حالة الرخصة والتفعيل بلوحة التحكم"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              {licenseStatus?.isLicensed
                ? `PRO مفعلة`
                : licenseStatus?.isTrial
                  ? `تجريبية (${licenseStatus.trialDaysLeft}ي)`
                  : 'تفعيل الرخصة'}
            </span>
          </button>
          <div className="neu-inset px-3 py-1.5 rounded-xl font-bold">
            {shift ? `وردية مفتوحة #${shift.id}` : 'الوردية مغلقة'}
          </div>
          <button
            onClick={() => setShowShortcuts(true)}
            className="neu-btn px-3 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
            title="دليل اختصارات لوحة المفاتيح (F1)"
          >
            <Keyboard className="w-4 h-4 elgolea-icon" />
            <span>اختصارات (F1)</span>
          </button>
          <button onClick={toggleTheme} className="neu-btn px-3 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer">
            {theme === 'dark' ? <Sun className="w-4 h-4 elgolea-icon" /> : <Moon className="w-4 h-4 elgolea-icon" />}
            <span>{theme === 'dark' ? 'المظهر الفاتح' : 'المظهر الداكن'}</span>
          </button>
          <button onClick={() => void handleLogout()} className="neu-btn px-3 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer">
            <LogOut className="w-4 h-4 elgolea-icon" />
            <span>خروج</span>
          </button>
        </div>
      </header>

      {/* Main RTL Grid: Glass Sidebar + Active Screen */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <aside className="lg:col-span-3 xl:col-span-2 glass-sidebar rounded-2xl p-2.5 space-y-1.5">
          {navItems
            .filter((n) => n.visible)
            .map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`elgolea-nav-item w-full rounded-xl px-3 py-2.5 text-xs font-bold flex items-center gap-2.5 border border-transparent cursor-pointer ${
                  activeTab === item.id ? 'is-active' : ''
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
        </aside>

        <main className="lg:col-span-9 xl:col-span-10">
          {activeTab === 'pos' && <POSScreen />}
          {activeTab === 'inventory' && <InventoryScreen />}
          {activeTab === 'wholesale' && <WholesaleScreen />}
          {activeTab === 'online' && <OrdersScreen />}
          {activeTab === 'customers' && <CustomersScreen />}
          {activeTab === 'finance' && <FinanceScreen />}
          {activeTab === 'lan' && !isCashier && <LanMobileScreen />}
          {activeTab === 'settings' && !isCashier && <SettingsScreen />}
        </main>
      </div>
      <ShortcutsModal open={showShortcuts} onClose={() => setShowShortcuts(false)} />
      <LicenseModal open={showLicenseModal} onClose={() => setShowLicenseModal(false)} />
    </div>
  );
}
