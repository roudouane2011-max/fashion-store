import React, { useEffect, useState } from 'react';
import { Database, Image as ImageIcon, KeyRound, Moon, Printer, RefreshCw, RotateCcw, Save, ShieldCheck, Sliders, Sun, Trash2, UserPlus, Users } from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';
import { ImageStyleSwitcher } from '../components/ProductPhoto';
import { LicenseModal } from '../components/LicenseModal';
import type { LicenseStatus } from '../../../main/shared/types';

interface StaffRow {
  id: number;
  username: string;
  full_name: string;
  role: 'owner' | 'manager' | 'cashier';
  phone: string | null;
  is_active: number;
}

interface BackupRow {
  name: string;
  path: string;
  size: number;
  created_at: string;
}

export function SettingsScreen(): React.ReactElement {
  const { theme, toggleTheme, imageStyle, setImageStyle, settings, setSettings, enabledModules, licenseStatus, setLicenseStatus, bumpRefresh, showToast } = useAppStore();
  const [printers, setPrinters] = useState<Array<{ name: string }>>([]);
  const [form, setForm] = useState<Record<string, string>>({});
  const [modules, setModules] = useState(enabledModules);
  const [users, setUsers] = useState<StaffRow[]>([]);
  const [backups, setBackups] = useState<BackupRow[]>([]);
  const [showLicenseModal, setShowLicenseModal] = useState(false);
  const [syncingPanel, setSyncingPanel] = useState(false);
  const [staffForm, setStaffForm] = useState({ username: '', full_name: '', phone: '', password: '', role: 'cashier' as 'owner' | 'manager' | 'cashier' });

  const loadAux = async (): Promise<void> => {
    const [p, u, b] = await Promise.all([window.api.getPrinters(), window.api.listUsers(), window.api.listBackups()]);
    setPrinters(p as Array<{ name: string }>);
    setUsers(u as StaffRow[]);
    setBackups(b as BackupRow[]);
  };

  useEffect(() => {
    setForm(settings);
    setModules(enabledModules);
    void loadAux();
  }, [settings, enabledModules]);

  const handleSave = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    const updated = (await window.api.saveSettings({
      ...form,
      enabled_modules: JSON.stringify(modules)
    })) as Record<string, string>;
    setSettings(updated);
    showToast('تم حفظ الإعدادات بنجاح', 'success');
  };

  const handleBackup = async (): Promise<void> => {
    const res = (await window.api.backupNow()) as { success: boolean; message: string };
    showToast(res.message, res.success ? 'success' : 'error');
    void loadAux();
  };

  const handleRestore = async (filePath?: string): Promise<void> => {
    const res = (await window.api.restoreBackup(filePath)) as { success: boolean; message: string };
    showToast(res.message, res.success ? 'success' : 'error');
    if (res.success) bumpRefresh();
  };

  const handleSaveStaff = async (): Promise<void> => {
    if (!staffForm.username.trim() || !staffForm.full_name.trim()) {
      showToast('أدخل اسم المستخدم والاسم الكامل للموظف', 'error');
      return;
    }
    try {
      await window.api.saveUser(staffForm);
      setStaffForm({ username: '', full_name: '', phone: '', password: '', role: 'cashier' });
      await loadAux();
      showToast('تمت إضافة الموظف بنجاح', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إضافة الموظف', 'error');
    }
  };

  const toggleUserActive = async (u: StaffRow): Promise<void> => {
    await window.api.saveUser({
      id: u.id,
      username: u.username,
      full_name: u.full_name,
      role: u.role,
      phone: u.phone ?? undefined,
      is_active: u.is_active === 1 ? 0 : 1
    });
    await loadAux();
    showToast('تم تحديث حالة الموظف', 'info');
  };

  return (
    <>
    <form onSubmit={handleSave} className="space-y-4 text-xs">
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Sliders className="w-5 h-5" style={{ color: 'var(--p-primary-light)' }} />
          <div>
            <h2 className="text-base font-extrabold">إعدادات المتجر والمظهر والطابعات</h2>
            <p style={{ color: 'var(--p-muted)' }}>تخصيص المظهر، تفعيل/إخفاء الوحدات، والنسخ الاحتياطي</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={toggleTheme} className="neu-btn px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer">
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{theme === 'dark' ? 'التبديل للفاتح' : 'التبديل للداكن'}</span>
          </button>
          <button type="button" onClick={() => void handleBackup()} className="neu-btn px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer">
            <Database className="w-4 h-4" />
            <span>نسخة احتياطية الآن</span>
          </button>
          <button type="submit" className="btn-primary-lux px-4 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer">
            <Save className="w-4 h-4" />
            <span>حفظ</span>
          </button>
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <ShieldCheck
            className="w-6 h-6 shrink-0"
            style={{
              color: licenseStatus?.isLicensed
                ? 'var(--p-success)'
                : licenseStatus?.isTrial
                  ? 'var(--p-gold)'
                  : 'var(--p-danger)'
            }}
          />
          <div>
            <div className="font-extrabold text-sm">
              حالة الرخصة والربط مع لوحة التحكم (DevAdminPanel):{' '}
              {licenseStatus?.isLicensed
                ? `مفعّلة (${licenseStatus.plan})`
                : licenseStatus?.isTrial
                  ? `فترة تجريبية (${licenseStatus.trialDaysLeft} أيام متبقية)`
                  : 'غير مفعّلة'}
            </div>
            <div style={{ color: 'var(--p-muted)' }}>
              معرّف التثبيت: <b className="font-mono">{licenseStatus?.installationId || '...'}</b> •{' '}
              {licenseStatus?.panelConnected ? 'متصل بلوحة التحكم' : 'يعمل محلياً'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={syncingPanel}
            onClick={() => {
              setSyncingPanel(true);
              void window.api
                .syncLicenseWithPanel()
                .then((st: unknown) => {
                  const status = st as LicenseStatus;
                  setLicenseStatus(status);
                  showToast(status.panelConnected ? 'تمت المزامنة مع لوحة التحكم' : 'تعذر الوصول للوحة التحكم', 'info');
                })
                .finally(() => setSyncingPanel(false));
            }}
            className="neu-btn px-3 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingPanel ? 'animate-spin' : ''}`} />
            <span>مزامنة</span>
          </button>
          <button
            type="button"
            onClick={() => setShowLicenseModal(true)}
            className="btn-primary-lux px-4 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>إدارة التفعيل والرخصة</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass-panel rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-extrabold">بيانات المحل والوصل</h3>
          <input
            className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
            placeholder="اسم المحل"
            value={form.store_name || ''}
            onChange={(e) => setForm({ ...form, store_name: e.target.value })}
          />
          <input
            className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
            placeholder="رقم الهاتف"
            value={form.store_phone || ''}
            onChange={(e) => setForm({ ...form, store_phone: e.target.value })}
          />
          <input
            className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
            placeholder="العنوان"
            value={form.store_address || ''}
            onChange={(e) => setForm({ ...form, store_address: e.target.value })}
          />
          <input
            className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
            placeholder="رسالة أسفل التذكرة"
            value={form.receipt_footer || ''}
            onChange={(e) => setForm({ ...form, receipt_footer: e.target.value })}
          />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                RC
              </label>
              <input
                className="neu-inset w-full rounded-xl px-2.5 py-2 outline-none"
                placeholder="السجل التجاري"
                value={form.store_rc || ''}
                onChange={(e) => setForm({ ...form, store_rc: e.target.value })}
              />
            </div>
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                NIF
              </label>
              <input
                className="neu-inset w-full rounded-xl px-2.5 py-2 outline-none"
                placeholder="الرقم الجبائي"
                value={form.store_nif || ''}
                onChange={(e) => setForm({ ...form, store_nif: e.target.value })}
              />
            </div>
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                NIS
              </label>
              <input
                className="neu-inset w-full rounded-xl px-2.5 py-2 outline-none"
                placeholder="الإحصائي"
                value={form.store_nis || ''}
                onChange={(e) => setForm({ ...form, store_nis: e.target.value })}
              />
            </div>
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                ART
              </label>
              <input
                className="neu-inset w-full rounded-xl px-2.5 py-2 outline-none"
                placeholder="المادة"
                value={form.store_art || ''}
                onChange={(e) => setForm({ ...form, store_art: e.target.value })}
              />
            </div>
          </div>

          {/* VIP Watermark Settings */}
          <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--p-border)' }}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-extrabold">
                <ShieldCheck className="w-4 h-4" style={{ color: 'var(--p-gold)' }} />
                <span>العلامة المائية (Watermark) لفواتير بروفورما VIP</span>
              </div>
              <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.watermark_enabled !== '0'}
                  onChange={(e) => setForm({ ...form, watermark_enabled: e.target.checked ? '1' : '0' })}
                />
                <span>تفعيل</span>
              </label>
            </div>

            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                نص العلامة المائية (في حال عدم رفع صورة شعار)
              </label>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                placeholder="مثال: EL GOLEA FASHION • VIP"
                value={form.watermark_text ?? 'EL GOLEA FASHION'}
                onChange={(e) => setForm({ ...form, watermark_text: e.target.value })}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 neu-inset rounded-xl p-2.5">
              <div className="flex items-center gap-2.5">
                {form.watermark_image_data ? (
                  <img
                    src={form.watermark_image_data}
                    alt="Watermark"
                    className="w-10 h-10 rounded-lg object-contain bg-white p-0.5"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center border border-dashed" style={{ borderColor: 'var(--p-border)' }}>
                    <ImageIcon className="w-4 h-4" style={{ color: 'var(--p-muted)' }} />
                  </div>
                )}
                <div>
                  <div className="font-bold">صورة / شعار العلامة المائية (اختياري)</div>
                  <div style={{ color: 'var(--p-muted)' }}>تظهر بشفافية في منتصف الفاتورة</div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    void window.api.pickRawImageDataUrl().then((dataUrl: unknown) => {
                      if (dataUrl) setForm((f) => ({ ...f, watermark_image_data: String(dataUrl) }));
                    })
                  }
                  className="neu-btn px-3 py-1.5 rounded-lg font-bold cursor-pointer"
                >
                  {form.watermark_image_data ? 'تغيير الشعار' : 'رفع شعار / صورة'}
                </button>
                {form.watermark_image_data && (
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, watermark_image_data: '' }))}
                    className="neu-btn p-1.5 rounded-lg cursor-pointer"
                    title="إزالة صورة العلامة المائية"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <label className="block space-y-1">
              <div className="flex justify-between font-bold" style={{ color: 'var(--p-muted)' }}>
                <span>درجة وضوح / شفافية العلامة المائية</span>
                <span className="tabular-nums" style={{ color: 'var(--p-gold)' }}>
                  {Math.round((Number(form.watermark_opacity) || 0.08) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.03}
                max={0.28}
                step={0.01}
                value={Number(form.watermark_opacity) || 0.08}
                onChange={(e) => setForm({ ...form, watermark_opacity: e.target.value })}
                className="w-full"
              />
            </label>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Printer className="w-4 h-4" style={{ color: 'var(--p-gold)' }} />
            <h3 className="text-sm font-extrabold">الطابعات والوحدات المفعّلة</h3>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                طابعة الوصل الحراري
              </label>
              <select
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                value={form.printer_receipt_name || ''}
                onChange={(e) => setForm({ ...form, printer_receipt_name: e.target.value })}
              >
                <option value="">طابعة الوصل الافتراضية</option>
                {printers.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                عرض لفة الورق الحراري
              </label>
              <select
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                value={form.receipt_paper_size || '80mm'}
                onChange={(e) => setForm({ ...form, receipt_paper_size: e.target.value })}
              >
                <option value="80mm">وصل حراري 80mm (الطباعة 72mm)</option>
                <option value="76mm">وصل حراري 76mm (الطباعة 66mm)</option>
                <option value="58mm">وصل حراري 58mm (الطباعة 48mm)</option>
              </select>
            </div>
          </div>

          <div className="neu-inset rounded-xl p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold" style={{ color: 'var(--p-primary-light)' }}>
                معايرة دقة الورق الحراري (بالملم)
              </span>
              <button
                type="button"
                onClick={() =>
                  void window.api
                    .printTestReceipt()
                    .then(() => showToast('تم إرسال وصل اختبار المعايرة للطابعة', 'info'))
                }
                className="neu-btn px-2.5 py-1 rounded-lg font-bold cursor-pointer"
              >
                طباعة وصل تجريبي للمعايرة
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <label className="block mb-1" style={{ color: 'var(--p-muted)' }}>
                  عرض الطباعة (mm)
                </label>
                <input
                  type="number"
                  min="38"
                  max="80"
                  placeholder={form.receipt_paper_size === '58mm' ? '48' : form.receipt_paper_size === '76mm' ? '66' : '72'}
                  className="neu-card w-full rounded-lg px-2.5 py-1.5 outline-none tabular-nums"
                  value={form.receipt_printable_width_mm || ''}
                  onChange={(e) => setForm({ ...form, receipt_printable_width_mm: e.target.value })}
                />
              </div>
              <div>
                <label className="block mb-1" style={{ color: 'var(--p-muted)' }}>
                  الهامش الجانبي (mm)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="6"
                  className="neu-card w-full rounded-lg px-2.5 py-1.5 outline-none tabular-nums"
                  value={form.receipt_padding_mm ?? '1.5'}
                  onChange={(e) => setForm({ ...form, receipt_padding_mm: e.target.value })}
                />
              </div>
              <div>
                <label className="block mb-1" style={{ color: 'var(--p-muted)' }}>
                  مسافة القص (mm)
                </label>
                <input
                  type="number"
                  min="2"
                  max="25"
                  className="neu-card w-full rounded-lg px-2.5 py-1.5 outline-none tabular-nums"
                  value={form.receipt_feed_mm ?? '6'}
                  onChange={(e) => setForm({ ...form, receipt_feed_mm: e.target.value })}
                />
              </div>
              <div>
                <label className="block mb-1" style={{ color: 'var(--p-muted)' }}>
                  مقياس الخط
                </label>
                <select
                  className="neu-card w-full rounded-lg px-2 py-1.5 outline-none"
                  value={form.receipt_font_scale || '1'}
                  onChange={(e) => setForm({ ...form, receipt_font_scale: e.target.value })}
                >
                  <option value="0.9">مضغوط (90%)</option>
                  <option value="1">قياسي (100%)</option>
                  <option value="1.1">واضح (110%)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                طابعة ملصقات الباركود
              </label>
              <select
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                value={form.printer_label_name || ''}
                onChange={(e) => setForm({ ...form, printer_label_name: e.target.value })}
              >
                <option value="">طابعة الباركود الافتراضية</option>
                {printers.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                مقاس ملصق الباركود
              </label>
              <select
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                value={form.label_paper_size || '40x20mm'}
                onChange={(e) => setForm({ ...form, label_paper_size: e.target.value })}
              >
                <option value="40x20mm">ملصق 40×20mm</option>
                <option value="40x30mm">ملصق 40×30mm</option>
                <option value="50x30mm">ملصق 50×30mm</option>
                <option value="58x40mm">ملصق 58×40mm</option>
              </select>
            </div>
          </div>

          <div className="pt-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold">
                <ImageIcon className="w-4 h-4" style={{ color: 'var(--p-primary-light)' }} />
                <span>نمط عرض صور الملابس في الكاشير:</span>
              </div>
              <ImageStyleSwitcher value={imageStyle} onChange={setImageStyle} />
            </div>
          </div>

          <div className="pt-2 space-y-2">
            <div className="font-bold">إظهار / إخفاء وحدات المنظومة:</div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['wholesale', 'قسم الجملة والسيري'],
                  ['online', 'طلبيات الأونلاين (58 ولاية)'],
                  ['finance', 'المالية والصندوق والزكاة'],
                  ['lan', 'تطبيق الهاتف عبر Wi-Fi']
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="neu-inset rounded-xl px-3 py-2 flex items-center justify-between cursor-pointer">
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={modules[key]}
                    onChange={(e) => setModules({ ...modules, [key]: e.target.checked })}
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Staff Management & Backup Restore */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass-panel rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4" style={{ color: 'var(--p-primary-light)' }} />
            <h3 className="text-sm font-extrabold">إدارة الموظفين والصلاحيات</h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <input className="neu-inset rounded-xl px-2.5 py-2 outline-none" placeholder="اسم الدخول" value={staffForm.username} onChange={(e) => setStaffForm({ ...staffForm, username: e.target.value })} />
            <input className="neu-inset rounded-xl px-2.5 py-2 outline-none" placeholder="الاسم الكامل" value={staffForm.full_name} onChange={(e) => setStaffForm({ ...staffForm, full_name: e.target.value })} />
            <input type="password" className="neu-inset rounded-xl px-2.5 py-2 outline-none" placeholder="كلمة المرور (1234)" value={staffForm.password} onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })} />
            <select className="neu-inset rounded-xl px-2.5 py-2 outline-none" value={staffForm.role} onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value as StaffRow['role'] })}>
              <option value="cashier">كاشير (مبيعات فقط)</option>
              <option value="manager">مدير محل</option>
              <option value="owner">مالك (صلاحية كاملة)</option>
            </select>
            <input className="neu-inset rounded-xl px-2.5 py-2 outline-none" placeholder="الهاتف" value={staffForm.phone} onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })} />
            <button type="button" onClick={() => void handleSaveStaff()} className="btn-primary-lux rounded-xl font-bold flex items-center justify-center gap-1 cursor-pointer">
              <UserPlus className="w-3.5 h-3.5" />
              <span>إضافة موظف</span>
            </button>
          </div>
          <div className="space-y-1.5">
            {users.map((u) => (
              <div key={u.id} className="neu-inset rounded-xl px-3 py-2 flex items-center justify-between">
                <span>
                  <b>{u.full_name}</b> (@{u.username}) —{' '}
                  <span style={{ color: 'var(--p-gold)' }}>
                    {u.role === 'owner' ? 'مالك' : u.role === 'manager' ? 'مدير' : 'كاشير'}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void toggleUserActive(u)}
                  className="neu-btn px-2.5 py-1 rounded-lg font-bold cursor-pointer"
                >
                  {u.is_active === 1 ? 'مفعّل' : 'معطّل'}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <RotateCcw className="w-4 h-4" style={{ color: 'var(--p-gold)' }} />
              <h3 className="text-sm font-extrabold">استعادة النسخ الاحتياطي (Restore)</h3>
            </div>
            <button
              type="button"
              onClick={() => void handleRestore()}
              className="neu-btn px-3 py-1.5 rounded-xl font-bold cursor-pointer"
            >
              اختر ملف .db خارجي
            </button>
          </div>
          <div className="space-y-1.5 max-h-[210px] overflow-y-auto">
            {backups.length === 0 ? (
              <div className="neu-inset rounded-xl p-4 text-center" style={{ color: 'var(--p-muted)' }}>
                لا توجد نسخ احتياطية محفوظة بعد — اضغط "نسخة احتياطية الآن" بالأعلى
              </div>
            ) : (
              backups.map((b) => (
                <div key={b.path} className="neu-inset rounded-xl px-3 py-2 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold">{b.name}</div>
                    <div style={{ color: 'var(--p-muted)' }}>
                      {b.created_at.slice(0, 16).replace('T', ' ')} • {Math.round(b.size / 1024)} KB
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRestore(b.path)}
                    className="btn-primary-lux px-3 py-1.5 rounded-lg font-bold cursor-pointer"
                  >
                    استعادة
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </form>
    <LicenseModal open={showLicenseModal} onClose={() => setShowLicenseModal(false)} />
    </>
  );
}
