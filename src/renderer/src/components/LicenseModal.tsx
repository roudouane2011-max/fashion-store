import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X
} from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';
import type { LicenseStatus } from '../../../main/shared/types';

interface LicenseModalProps {
  open: boolean;
  onClose: () => void;
}

export function LicenseModal({ open, onClose }: LicenseModalProps): React.ReactElement | null {
  const { licenseStatus, setLicenseStatus, settings, showToast } = useAppStore();
  const [activationKey, setActivationKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [showRegister, setShowRegister] = useState(false);
  const [showUrlEdit, setShowUrlEdit] = useState(false);
  const [panelUrlInput, setPanelUrlInput] = useState('');
  const [regForm, setRegForm] = useState({
    storeName: '',
    ownerName: '',
    phone: ''
  });

  useEffect(() => {
    if (!open) return;
    setFeedback(null);
    void window.api.getLicenseStatus().then((st: unknown) => {
      const status = st as LicenseStatus;
      setLicenseStatus(status);
      setPanelUrlInput(status.panelUrl);
    });
    setRegForm((prev) => ({
      storeName: prev.storeName || settings.store_name || 'EL GOLEA FASHION',
      ownerName: prev.ownerName || 'المدير العام',
      phone: prev.phone || settings.store_phone || ''
    }));
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  const copyText = (field: string, value: string): void => {
    void navigator.clipboard.writeText(value);
    setCopiedField(field);
    showToast('تم النسخ إلى الحافظة', 'info');
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleActivate = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!activationKey.trim()) return;
    setLoading(true);
    setFeedback(null);
    try {
      const next = (await window.api.activateLicense(activationKey)) as LicenseStatus;
      setLicenseStatus(next);
      if (next.isLicensed) {
        setFeedback({
          kind: 'success',
          text: `تم تفعيل الرخصة بنجاح (${next.plan})${next.customerRef ? ` — ${next.customerRef}` : ''}`
        });
        setActivationKey('');
        showToast('تم تفعيل رخصة EL GOLEA FASHION بنجاح', 'success');
      } else {
        setFeedback({ kind: 'error', text: next.error || 'تعذر التحقق من مفتاح التفعيل' });
      }
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'فشل الاتصال بالترخيص' });
    } finally {
      setLoading(false);
    }
  };

  const handleSync = async (): Promise<void> => {
    setSyncing(true);
    setFeedback(null);
    try {
      const next = (await window.api.syncLicenseWithPanel()) as LicenseStatus;
      setLicenseStatus(next);
      setFeedback({
        kind: next.panelConnected ? 'success' : 'error',
        text: next.panelConnected
          ? 'تمت المزامنة مع لوحة التحكم المركزية وتحديث حالة الجهاز'
          : 'تعذر الوصول إلى لوحة التحكم المركزية — يعمل البرنامج بالتحقق المحلي'
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleRegisterStore = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);
    try {
      const res = (await window.api.registerStoreInPanel(regForm)) as {
        ok: boolean;
        message: string;
        status: LicenseStatus;
      };
      setLicenseStatus(res.status);
      setFeedback({ kind: res.ok ? 'success' : 'error', text: res.message });
      if (res.ok) setShowRegister(false);
    } finally {
      setLoading(false);
    }
  };

  const handleSavePanelUrl = async (): Promise<void> => {
    await window.api.setLicensePanelUrl(panelUrlInput);
    setShowUrlEdit(false);
    await handleSync();
  };

  const status = licenseStatus;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 10, 20, 0.72)', backdropFilter: 'blur(10px)' }}
      onClick={onClose}
    >
      <div
        className="glass-panel rounded-3xl w-full max-w-xl p-6 space-y-4 text-xs max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="btn-primary-lux w-10 h-10 rounded-2xl flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold">التفعيل ولوحة التحكم (DevAdminPanel)</h2>
              <p style={{ color: 'var(--p-muted)' }}>
                الربط المركزي مع DeveloperCenter لإصدار وتجديد تراخيص {status?.productCode || 'ELGOLEA_FASHION'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="neu-btn p-2 rounded-xl cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Current Status Banner */}
        <div
          className="neu-inset rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3"
          style={{
            borderColor: status?.isLicensed
              ? 'var(--p-success)'
              : status?.isTrial
                ? 'var(--p-gold)'
                : 'var(--p-danger)'
          }}
        >
          <div className="flex items-center gap-2.5">
            {status?.isLicensed ? (
              <CheckCircle2 className="w-5 h-5 shrink-0" style={{ color: 'var(--p-success)' }} />
            ) : (
              <AlertTriangle
                className="w-5 h-5 shrink-0"
                style={{ color: status?.isTrial ? 'var(--p-gold)' : 'var(--p-danger)' }}
              />
            )}
            <div>
              <div className="font-extrabold text-sm">
                {status?.isLicensed
                  ? `نسخة مفعّلة بالكامل (${status.plan})`
                  : status?.isTrial
                    ? `فترة تجريبية مجانية — متبقي ${status.trialDaysLeft} أيام`
                    : 'النسخة غير مفعّلة (وضع القراءة والتصدير فقط)'}
              </div>
              <div style={{ color: 'var(--p-muted)' }}>
                {status?.customerRef ? `العميل المسجّل: ${status.customerRef} • ` : ''}
                {status?.expiresAt ? `صالحة إلى: ${status.expiresAt.slice(0, 10)}` : 'رخصة دائمة / بدون انتهاء محلي'}
              </div>
            </div>
          </div>
          <div
            className="px-2.5 py-1 rounded-full font-bold flex items-center gap-1.5"
            style={{
              backgroundColor: status?.panelConnected ? 'var(--p-success-soft)' : 'var(--p-primary-soft)',
              color: status?.panelConnected ? 'var(--p-success)' : 'var(--p-muted)'
            }}
          >
            {status?.panelConnected ? <Cloud className="w-3.5 h-3.5" /> : <CloudOff className="w-3.5 h-3.5" />}
            <span>{status?.panelConnected ? 'متصل بلوحة التحكم' : 'تحقق أوفلاين جاهز'}</span>
          </div>
        </div>

        {/* Hardware & Installation IDs */}
        <div className="neu-inset rounded-2xl p-3.5 space-y-2.5">
          <div className="font-bold flex items-center justify-between">
            <span>معرّفات هذا الجهاز (تُرسل لمطوّر النظام لإصدار المفتاح)</span>
            <button
              type="button"
              onClick={() => void handleSync()}
              disabled={syncing}
              className="neu-btn px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'جاري المزامنة...' : 'مزامنة مع اللوحة'}</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" dir="ltr">
            <div className="neu-card rounded-xl px-3 py-2 flex items-center justify-between gap-2">
              <div className="truncate">
                <div className="text-[10px]" style={{ color: 'var(--p-muted)' }}>
                  Installation ID
                </div>
                <div className="font-mono font-extrabold text-[11px] truncate">{status?.installationId || '...'}</div>
              </div>
              <button
                type="button"
                onClick={() => status?.installationId && copyText('inst', status.installationId)}
                className="neu-btn p-1.5 rounded-lg cursor-pointer shrink-0"
                title="نسخ Installation ID"
              >
                {copiedField === 'inst' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
            <div className="neu-card rounded-xl px-3 py-2 flex items-center justify-between gap-2">
              <div className="truncate">
                <div className="text-[10px]" style={{ color: 'var(--p-muted)' }}>
                  Hardware GUID
                </div>
                <div className="font-mono font-extrabold text-[11px] truncate">{status?.hardwareGuid || '...'}</div>
              </div>
              <button
                type="button"
                onClick={() => status?.hardwareGuid && copyText('hw', status.hardwareGuid)}
                className="neu-btn p-1.5 rounded-lg cursor-pointer shrink-0"
                title="نسخ Hardware GUID"
              >
                {copiedField === 'hw' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--p-muted)' }}>
            <span>
              Machine ID القديم: <b className="font-mono">{status?.machineId || '...'}</b>
            </span>
            <button
              type="button"
              onClick={() => setShowUrlEdit((s) => !s)}
              className="underline cursor-pointer"
              style={{ color: 'var(--p-primary-light)' }}
            >
              إعداد رابط الخادم
            </button>
          </div>
          {showUrlEdit && (
            <div className="flex items-center gap-2 pt-1" dir="ltr">
              <input
                className="neu-inset flex-1 rounded-xl px-3 py-2 font-mono text-[11px] outline-none"
                value={panelUrlInput}
                onChange={(e) => setPanelUrlInput(e.target.value)}
                placeholder="https://api.elgoleadevl.com"
              />
              <button type="button" onClick={() => void handleSavePanelUrl()} className="btn-primary-lux px-3 py-2 rounded-xl font-bold cursor-pointer">
                حفظ
              </button>
            </div>
          )}
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            className="rounded-2xl p-3 font-bold flex items-center gap-2"
            style={{
              backgroundColor: feedback.kind === 'success' ? 'var(--p-success-soft)' : 'var(--p-danger-soft)',
              color: feedback.kind === 'success' ? 'var(--p-success)' : 'var(--p-danger)',
              border: `1px solid ${feedback.kind === 'success' ? 'var(--p-success)' : 'var(--p-danger)'}`
            }}
          >
            {feedback.kind === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Activate Key Form */}
        <form onSubmit={handleActivate} className="space-y-2.5">
          <label className="font-bold block">مفتاح الترخيص (أو رمز ACT2 / ACT1 للتفعيل دون إنترنت)</label>
          <textarea
            rows={3}
            dir="ltr"
            className="neu-inset w-full rounded-2xl p-3 font-mono text-[11px] outline-none resize-none"
            placeholder="ELG-FASH-XXXX-XXXX  أو  ACT2...."
            value={activationKey}
            onChange={(e) => setActivationKey(e.target.value)}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowRegister((s) => !s)}
              className="neu-btn px-3 py-2.5 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Building2 className="w-4 h-4" />
              <span>تسجيل المحل في لوحة التحكم</span>
            </button>
            <button
              type="submit"
              disabled={loading || !activationKey.trim()}
              className="btn-primary-lux px-5 py-2.5 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <KeyRound className="w-4 h-4" />
              <span>{loading ? 'جاري التحقق والتفعيل...' : 'تفعيل الرخصة الآن'}</span>
            </button>
          </div>
        </form>

        {/* Optional Store Registration with Panel */}
        {showRegister && (
          <form onSubmit={handleRegisterStore} className="neu-inset rounded-2xl p-3.5 space-y-2.5">
            <div className="font-bold flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" style={{ color: 'var(--p-gold)' }} />
              <span>إرسال بطاقة تعريف المحل إلى لوحة التحكم المركزية</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                className="neu-card rounded-xl px-3 py-2 outline-none"
                placeholder="اسم المحل / المتجر"
                value={regForm.storeName}
                onChange={(e) => setRegForm({ ...regForm, storeName: e.target.value })}
                required
              />
              <input
                className="neu-card rounded-xl px-3 py-2 outline-none"
                placeholder="اسم صاحب المحل"
                value={regForm.ownerName}
                onChange={(e) => setRegForm({ ...regForm, ownerName: e.target.value })}
                required
              />
              <input
                className="neu-card rounded-xl px-3 py-2 outline-none"
                placeholder="رقم الهاتف"
                value={regForm.phone}
                onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                required
              />
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={loading} className="btn-primary-lux px-4 py-2 rounded-xl font-bold cursor-pointer">
                إرسال وتسجيل الجهاز
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
