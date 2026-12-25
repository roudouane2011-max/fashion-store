import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Moon,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Sun,
  Truck,
  User,
  UserCheck
} from 'lucide-react';
import brandIcon from '../assets/brand-icon.png';
import { useAppStore } from '../stores/useAppStore';
import { LicenseModal } from '../components/LicenseModal';
import type { LicenseStatus, LoginProfile } from '../../../main/shared/types';

export function LoginScreen(): React.ReactElement {
  const { theme, toggleTheme, settings, licenseStatus, setLicenseStatus, setUser, showToast } = useAppStore();
  const [authTab, setAuthTab] = useState<'login' | 'license'>('login');
  const [profiles, setProfiles] = useState<LoginProfile[]>([]);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [licenseKeyInput, setLicenseKeyInput] = useState('');
  const [activating, setActivating] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [copiedInst, setCopiedInst] = useState(false);
  const [showLicenseModal, setShowLicenseModal] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void window.api.getLoginProfiles().then((list: unknown) => setProfiles(list as LoginProfile[]));
    void window.api.getLicenseStatus().then((st: unknown) => setLicenseStatus(st as LicenseStatus));
    // Trigger silent non-blocking control panel sync shortly after launch
    const t = setTimeout(() => {
      void window.api
        .syncLicenseWithPanel()
        .then((st: unknown) => setLicenseStatus(st as LicenseStatus))
        .catch(() => {});
    }, 600);
    return () => clearTimeout(t);
  }, []);

  const roleLabel = (role: LoginProfile['role']): string =>
    role === 'owner' ? 'المالك' : role === 'manager' ? 'مدير' : 'أمين الصندوق';

  const selectProfile = (p: LoginProfile): void => {
    setUsername(p.username);
    setErrorMsg(null);
    passwordRef.current?.focus();
  };

  const handleLogin = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const user = await window.api.login(username, password);
      if (!user) {
        setErrorMsg('اسم المستخدم أو كلمة المرور غير صحيحة — يرجى التحقق والمحاولة مجدداً.');
      } else {
        setUser(user);
        showToast(`مرحباً بك ${user.full_name}`, 'success');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تسجيل الدخول');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickActivate = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!licenseKeyInput.trim()) return;
    setActivating(true);
    setErrorMsg(null);
    try {
      const next = (await window.api.activateLicense(licenseKeyInput)) as LicenseStatus;
      setLicenseStatus(next);
      if (next.isLicensed) {
        setLicenseKeyInput('');
        showToast(`تم تفعيل النسخة بنجاح (${next.plan})`, 'success');
        setAuthTab('login');
      } else {
        setErrorMsg(next.error || 'فشل تفعيل الرخصة — تحقق من المفتاح');
      }
    } finally {
      setActivating(false);
    }
  };

  const handleSync = async (): Promise<void> => {
    setSyncing(true);
    try {
      const next = (await window.api.syncLicenseWithPanel()) as LicenseStatus;
      setLicenseStatus(next);
      showToast(
        next.panelConnected ? 'تم التحديث والمزامنة مع لوحة التحكم بنجاح' : 'تعذر الوصول للوحة التحكم حالياً',
        next.panelConnected ? 'success' : 'info'
      );
    } finally {
      setSyncing(false);
    }
  };

  const copyInstId = (): void => {
    if (!licenseStatus?.installationId) return;
    void navigator.clipboard.writeText(licenseStatus.installationId);
    setCopiedInst(true);
    showToast('تم نسخ معرّف الجهاز', 'info');
    setTimeout(() => setCopiedInst(false), 1800);
  };

  const storeTitle = settings.store_name || 'EL GOLEA FASHION';

  return (
    <div data-theme={theme} className="app-canvas min-h-screen flex flex-col justify-between p-4 md:p-6">
      {/* Top Utility Bar */}
      <header className="w-full max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setShowLicenseModal(true)}
          className="glass-panel rounded-full px-4 py-2 text-xs font-extrabold flex items-center gap-2 cursor-pointer transition hover:scale-[1.01]"
          style={{
            borderColor: licenseStatus?.isLicensed
              ? 'var(--p-success)'
              : licenseStatus?.isTrial
                ? 'var(--p-gold)'
                : 'var(--p-danger)'
          }}
        >
          <ShieldCheck
            className="w-4 h-4 shrink-0"
            style={{
              color: licenseStatus?.isLicensed
                ? 'var(--p-success)'
                : licenseStatus?.isTrial
                  ? 'var(--p-gold)'
                  : 'var(--p-danger)'
            }}
          />
          <span>
            {licenseStatus?.isLicensed
              ? `رخصة مفعّلة • ${licenseStatus.plan}`
              : licenseStatus?.isTrial
                ? `نسخة تجريبية (${licenseStatus.trialDaysLeft} أيام متبقية) — تفعيل الآن`
                : 'الترخيص غير مفعّل — اضغط للتفعيل'}
          </span>
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px]"
            style={{
              backgroundColor: licenseStatus?.panelConnected ? 'var(--p-success-soft)' : 'var(--p-primary-soft)',
              color: licenseStatus?.panelConnected ? 'var(--p-success)' : 'var(--p-muted)'
            }}
          >
            {licenseStatus?.panelConnected ? <Cloud className="w-3 h-3" /> : <CloudOff className="w-3 h-3" />}
            <span>{licenseStatus?.panelConnected ? 'لوحة التحكم متصلة' : 'أوفلاين'}</span>
          </span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className="neu-btn px-3.5 py-2 rounded-2xl text-xs font-bold flex items-center gap-2 cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 elgolea-icon" style={{ color: 'var(--p-gold)' }} /> : <Moon className="w-4 h-4 elgolea-icon" />}
          <span>{theme === 'dark' ? 'المظهر الفاتح' : 'المظهر الداكن'}</span>
        </button>
      </header>

      {/* Main Split Glass Stage */}
      <main className="w-full max-w-5xl mx-auto my-auto py-4 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Luxury Brand Showcase Panel */}
        <section className="lg:col-span-5 glass-panel rounded-3xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center gap-3.5">
              <div
                className="w-16 h-16 rounded-2xl p-1.5 flex items-center justify-center shrink-0 shadow-lg"
                style={{
                  background: 'linear-gradient(135deg, rgba(245,158,11,0.22), rgba(37,99,235,0.22))',
                  border: '1px solid rgba(245,158,11,0.4)'
                }}
              >
                <img src={brandIcon} alt="EL GOLEA FASHION" className="w-full h-full object-contain rounded-xl" />
              </div>
              <div>
                <div
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold mb-1"
                  style={{ backgroundColor: 'var(--p-gold-soft)', color: 'var(--p-gold)' }}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>الإصدار التجاري v2.0</span>
                </div>
                <h1 className="text-xl font-extrabold tracking-tight">{storeTitle}</h1>
                <p className="text-xs" style={{ color: 'var(--p-muted)' }}>
                  منظومة إدارة محلات الألبسة والأحذية والإكسسوارات
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="neu-card rounded-2xl p-3 space-y-1">
                <ShoppingBag className="w-4 h-4" style={{ color: 'var(--p-primary-light)' }} />
                <div className="font-extrabold">كاشير سريع F2</div>
                <div className="text-[11px]" style={{ color: 'var(--p-muted)' }}>
                  باركود + تعليق فواتير + مرتجع
                </div>
              </div>
              <div className="neu-card rounded-2xl p-3 space-y-1">
                <Truck className="w-4 h-4" style={{ color: 'var(--p-gold)' }} />
                <div className="font-extrabold">طلبيات 58 ولاية</div>
                <div className="text-[11px]" style={{ color: 'var(--p-muted)' }}>
                  بوردورو A5 وتوصيل متكامل
                </div>
              </div>
              <div className="neu-card rounded-2xl p-3 space-y-1">
                <Sparkles className="w-4 h-4" style={{ color: 'var(--p-success)' }} />
                <div className="font-extrabold">دليل الصور الذكي</div>
                <div className="text-[11px]" style={{ color: 'var(--p-muted)' }}>
                  تبييض استوديو + أنواع جاهزة
                </div>
              </div>
              <div className="neu-card rounded-2xl p-3 space-y-1">
                <Smartphone className="w-4 h-4" style={{ color: 'var(--p-primary-light)' }} />
                <div className="font-extrabold">ربط الهاتف Wi-Fi</div>
                <div className="text-[11px]" style={{ color: 'var(--p-muted)' }}>
                  جرد وكاميرا ومبيعات مباشرة
                </div>
              </div>
            </div>
          </div>

          {/* Device Identity Strip linked to Control Panel */}
          <div className="neu-inset rounded-2xl p-3 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold" style={{ color: 'var(--p-muted)' }}>
                معرّف التثبيت (DevAdminPanel):
              </span>
              <button
                type="button"
                onClick={copyInstId}
                className="neu-btn px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer"
              >
                {copiedInst ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                <span>{copiedInst ? 'نُسخ' : 'نسخ'}</span>
              </button>
            </div>
            <div className="font-mono font-extrabold text-[11px]" dir="ltr" style={{ color: 'var(--p-primary-light)' }}>
              {licenseStatus?.installationId || '...'}
            </div>
          </div>
        </section>

        {/* Auth & Activation Card */}
        <section className="lg:col-span-7 glass-panel rounded-3xl p-6 md:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-5">
            {/* Mode Switcher */}
            <div className="neu-inset rounded-2xl p-1.5 grid grid-cols-2 gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('login');
                  setErrorMsg(null);
                }}
                className={`py-2.5 rounded-xl font-extrabold flex items-center justify-center gap-2 cursor-pointer transition ${
                  authTab === 'login' ? 'btn-primary-lux' : ''
                }`}
              >
                <KeyRound className="w-4 h-4" />
                <span>تسجيل الدخول للنظام</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('license');
                  setErrorMsg(null);
                }}
                className={`py-2.5 rounded-xl font-extrabold flex items-center justify-center gap-2 cursor-pointer transition ${
                  authTab === 'license' ? 'btn-primary-lux' : ''
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>التفعيل بلوحة التحكم</span>
              </button>
            </div>

            {licenseStatus?.limited && (
              <div
                className="rounded-2xl p-3 text-xs font-bold flex items-center justify-between gap-2"
                style={{
                  backgroundColor: 'var(--p-danger-soft)',
                  border: '1px solid var(--p-danger)',
                  color: 'var(--p-danger)'
                }}
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{licenseStatus.error || 'انتهت الفترة التجريبية — يمكنك الدخول لقراءة البيانات أو التفعيل الآن.'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLicenseModal(true)}
                  className="neu-btn px-2.5 py-1 rounded-lg font-extrabold shrink-0 cursor-pointer"
                >
                  تفعيل
                </button>
              </div>
            )}

            {errorMsg && (
              <div
                className="rounded-2xl p-3 text-xs font-bold flex items-center gap-2"
                style={{
                  backgroundColor: 'var(--p-danger-soft)',
                  border: '1px solid var(--p-danger)',
                  color: 'var(--p-danger)'
                }}
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {authTab === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                {profiles.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold flex items-center gap-1.5" style={{ color: 'var(--p-muted)' }}>
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>اختر حساب الموظف:</span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {profiles.map((p) => {
                        const selected = username.trim().toLowerCase() === p.username.toLowerCase();
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => selectProfile(p)}
                            className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition ${
                              selected ? 'btn-primary-lux' : 'neu-btn'
                            }`}
                          >
                            <User className="w-3.5 h-3.5" />
                            <span>{p.full_name}</span>
                            <span className="opacity-75 text-[10px]">({roleLabel(p.role)})</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-bold block">اسم المستخدم</label>
                  <div className="relative">
                    <User className="w-4 h-4 absolute right-3.5 top-3.5" style={{ color: 'var(--p-muted)' }} />
                    <input
                      className="neu-inset w-full rounded-2xl pr-10 pl-4 py-3 text-sm outline-none"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="admin أو caisse"
                      autoComplete="username"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold block">كلمة المرور</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute right-3.5 top-3.5" style={{ color: 'var(--p-muted)' }} />
                    <input
                      ref={passwordRef}
                      type={showPassword ? 'text' : 'password'}
                      className="neu-inset w-full rounded-2xl pr-10 pl-11 py-3 text-sm outline-none"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyUp={(e) => setCapsLock(e.getModifierState('CapsLock'))}
                      onKeyDown={(e) => setCapsLock(e.getModifierState('CapsLock'))}
                      placeholder="أدخل كلمة المرور..."
                      autoComplete="current-password"
                      autoFocus
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute left-2.5 top-2 p-1.5 rounded-xl cursor-pointer transition hover:bg-white/10"
                      title={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {capsLock && (
                    <div className="text-[11px] font-bold flex items-center gap-1" style={{ color: 'var(--p-gold)' }}>
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>مفتاح الحروف الكبيرة (Caps Lock) مفعّل</span>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-primary-lux w-full py-3.5 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <KeyRound className="w-4 h-4 elgolea-icon" />
                  <span>{loading ? 'جاري التحقق والدخول...' : 'دخول إلى المنظومة'}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleQuickActivate} className="space-y-3.5 text-xs">
                <div className="neu-inset rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">حالة الرخصة الحالية:</span>
                    <span
                      className="font-extrabold flex items-center gap-1"
                      style={{ color: licenseStatus?.isLicensed ? 'var(--p-success)' : 'var(--p-gold)' }}
                    >
                      {licenseStatus?.isLicensed ? <CheckCircle2 className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                      <span>
                        {licenseStatus?.isLicensed
                          ? `مفعلة (${licenseStatus.plan})`
                          : licenseStatus?.isTrial
                            ? `تجريبية (${licenseStatus.trialDaysLeft} أيام)`
                            : 'منتهية — بحاجة للتفعيل'}
                      </span>
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]" dir="ltr">
                    <div className="neu-card rounded-xl px-2.5 py-1.5">
                      <span style={{ color: 'var(--p-muted)' }}>ID: </span>
                      <strong className="font-mono">{licenseStatus?.installationId || '...'}</strong>
                    </div>
                    <div className="neu-card rounded-xl px-2.5 py-1.5">
                      <span style={{ color: 'var(--p-muted)' }}>HW: </span>
                      <strong className="font-mono">{licenseStatus?.hardwareGuid || '...'}</strong>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold block">الصق مفتاح الترخيص من لوحة التحكم (أو رمز ACT2 / ACT1)</label>
                  <textarea
                    rows={3}
                    dir="ltr"
                    className="neu-inset w-full rounded-2xl p-3 font-mono text-[11px] outline-none resize-none"
                    placeholder="ELG-FASH-XXXX-XXXX أو ACT2...."
                    value={licenseKeyInput}
                    onChange={(e) => setLicenseKeyInput(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSync()}
                    disabled={syncing}
                    className="neu-btn py-3 rounded-2xl font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                    <span>{syncing ? 'جاري المزامنة...' : 'مزامنة مع لوحة التحكم'}</span>
                  </button>
                  <button
                    type="submit"
                    disabled={activating || !licenseKeyInput.trim()}
                    className="btn-primary-lux py-3 rounded-2xl font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{activating ? 'جاري التفعيل...' : 'تفعيل النسخة الآن'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowLicenseModal(true)}
                  className="w-full text-center font-bold underline cursor-pointer pt-1"
                  style={{ color: 'var(--p-primary-light)' }}
                >
                  تسجيل بطاقة المحل في لوحة التحكم أو إعداد رابط الخادم
                </button>
              </form>
            )}
          </div>

          {/* Card Footer */}
          <div
            className="pt-3 border-t flex flex-wrap items-center justify-between gap-2 text-[11px]"
            style={{ borderColor: 'var(--p-border)', color: 'var(--p-muted)' }}
          >
            <span>حسابات التثبيت الأولي: <b>admin</b> / <b>1234</b> • كاشير: <b>caisse</b> / <b>1234</b></span>
            <button
              type="button"
              onClick={() => setShowLicenseModal(true)}
              className="font-bold underline cursor-pointer"
              style={{ color: 'var(--p-gold)' }}
            >
              مركز التفعيل الكامل
            </button>
          </div>
        </section>
      </main>

      <footer className="w-full max-w-5xl mx-auto text-center text-[11px]" style={{ color: 'var(--p-muted)' }}>
        EL GOLEA DEV • متصل بمنظومة التراخيص المركزية DeveloperCenter
      </footer>

      <LicenseModal open={showLicenseModal} onClose={() => setShowLicenseModal(false)} />
    </div>
  );
}
