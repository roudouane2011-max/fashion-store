import React, { useEffect, useMemo, useState } from 'react';
import { Award, Coins, Edit3, FileText, MapPin, Phone, Plus, Search, UserPlus, Users, X } from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';

interface CustomerRow {
  id: number;
  name: string;
  phone: string | null;
  address: string | null;
  customer_type: 'retail' | 'wholesale';
  rc: string | null;
  nif: string | null;
  nis: string | null;
  art: string | null;
  total_purchases: number;
  total_credit: number;
  store_credit: number;
  loyalty_points: number;
}

interface CustomerStatement {
  sales: Array<{ id: number; sale_number: string; sale_date: string; total_amount: number; amount_paid: number; payment_method: string }>;
  wholesale: Array<{ id: number; invoice_number: string; invoice_date: string; total_amount: number; amount_paid: number; status: string }>;
  payments: Array<{ id: number; amount: number; payment_method: string; created_at: string }>;
}

const EMPTY_FORM = {
  id: 0,
  name: '',
  phone: '',
  address: '',
  customer_type: 'retail' as 'retail' | 'wholesale',
  rc: '',
  nif: '',
  nis: '',
  art: ''
};

export function CustomersScreen(): React.ReactElement {
  const { user, shift, refreshTick, bumpRefresh, showToast } = useAppStore();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'wholesale' | 'retail' | 'credit'>('all');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [payDraft, setPayDraft] = useState<Record<number, string>>({});
  const [statementFor, setStatementFor] = useState<{ customer: CustomerRow; data: CustomerStatement } | null>(null);

  const load = async (): Promise<void> => {
    const list = (await window.api.listCustomers()) as CustomerRow[];
    setCustomers(list);
  };

  useEffect(() => {
    void load();
  }, [refreshTick]);

  const handleSave = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!form.name.trim()) return;
    try {
      await window.api.saveCustomer({
        ...(form.id ? { id: form.id } : {}),
        name: form.name,
        phone: form.phone,
        address: form.address,
        customer_type: form.customer_type,
        rc: form.rc,
        nif: form.nif,
        nis: form.nis,
        art: form.art
      });
      showToast(form.id ? 'تم تحديث بيانات العميل' : 'تمت إضافة العميل بنجاح', 'success');
      setShowForm(false);
      setForm(EMPTY_FORM);
      bumpRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ بيانات العميل', 'error');
    }
  };

  const handleEdit = (c: CustomerRow): void => {
    setForm({
      id: c.id,
      name: c.name,
      phone: c.phone || '',
      address: c.address || '',
      customer_type: c.customer_type,
      rc: c.rc || '',
      nif: c.nif || '',
      nis: c.nis || '',
      art: c.art || ''
    });
    setShowForm(true);
  };

  const handlePayCredit = async (c: CustomerRow): Promise<void> => {
    const amt = Math.min(c.total_credit, Math.max(0, Number(payDraft[c.id] ?? c.total_credit) || 0));
    if (amt <= 0) {
      showToast('أدخل مبلغاً صحيحاً للتحصيل', 'error');
      return;
    }
    try {
      await window.api.payCustomerCredit(c.id, amt, 'cash', user?.id ?? 1, shift?.id);
      setPayDraft((d) => ({ ...d, [c.id]: '' }));
      bumpRefresh();
      showToast(`تم تحصيل ${amt.toLocaleString('fr-DZ')} دج من ${c.name}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تسجيل الدفعة', 'error');
    }
  };

  const openStatement = async (c: CustomerRow): Promise<void> => {
    const data = (await window.api.getCustomerStatement(c.id)) as CustomerStatement;
    setStatementFor({ customer: c, data });
  };

  const summary = useMemo(() => {
    const wholesaleCount = customers.filter((c) => c.customer_type === 'wholesale').length;
    const totalCredit = customers.reduce((s, c) => s + (c.total_credit || 0), 0);
    const totalLoyalty = customers.reduce((s, c) => s + (c.loyalty_points || 0), 0);
    return { total: customers.length, wholesaleCount, totalCredit, totalLoyalty };
  }, [customers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (typeFilter === 'wholesale' && c.customer_type !== 'wholesale') return false;
      if (typeFilter === 'retail' && c.customer_type !== 'retail') return false;
      if (typeFilter === 'credit' && c.total_credit <= 0) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.address || '').toLowerCase().includes(q)
      );
    });
  }, [customers, typeFilter, search]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Users className="w-5 h-5" style={{ color: 'var(--p-primary-light)' }} />
          <div>
            <h2 className="text-base font-extrabold">إدارة العملاء والتجار والولاء</h2>
            <p className="text-xs" style={{ color: 'var(--p-muted)' }}>
              إضافة عملاء التجزئة وتجار الجملة (مع RC/NIF للبروفورما VIP) ومتابعة الكريدي وكشف الحساب
            </p>
          </div>
        </div>
        <button
          onClick={() => {
            setForm(EMPTY_FORM);
            setShowForm((s) => !s);
          }}
          className="btn-primary-lux px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <UserPlus className="w-4 h-4 elgolea-icon" />
          <span>{showForm ? 'إغلاق النموذج' : 'إضافة عميل جديد'}</span>
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="glass-panel rounded-2xl p-3.5 space-y-1">
          <div style={{ color: 'var(--p-muted)' }}>إجمالي العملاء</div>
          <div className="text-lg font-extrabold tabular-nums" style={{ color: 'var(--p-primary-light)' }}>
            {summary.total} عميل
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-3.5 space-y-1">
          <div style={{ color: 'var(--p-muted)' }}>تجار الجملة</div>
          <div className="text-lg font-extrabold tabular-nums" style={{ color: 'var(--p-gold)' }}>
            {summary.wholesaleCount} تاجر
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-3.5 space-y-1">
          <div style={{ color: 'var(--p-muted)' }}>إجمالي الديون (الكريدي)</div>
          <div className="text-lg font-extrabold tabular-nums" style={{ color: 'var(--p-danger)' }}>
            {summary.totalCredit.toLocaleString('fr-DZ')} دج
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-3.5 space-y-1">
          <div style={{ color: 'var(--p-muted)' }}>مجموع نقاط الولاء</div>
          <div className="text-lg font-extrabold tabular-nums" style={{ color: 'var(--p-success)' }}>
            {summary.totalLoyalty} نقطة
          </div>
        </div>
      </div>

      {/* Add / Edit Form */}
      {showForm && (
        <form onSubmit={handleSave} className="glass-panel rounded-2xl p-4 space-y-3 text-xs">
          <div className="font-extrabold text-sm">
            {form.id ? 'تعديل بيانات العميل' : 'إضافة عميل / تاجر جديد'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                الاسم الكامل / اسم المحل
              </label>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                placeholder="مثال: بوتيك الأناقة / أمين..."
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                رقم الهاتف
              </label>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none tabular-nums"
                placeholder="0550 00 00 00"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                نوع العميل
              </label>
              <div className="neu-inset rounded-xl p-1 flex gap-1">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, customer_type: 'retail' })}
                  className={`flex-1 py-1.5 rounded-lg font-bold cursor-pointer ${
                    form.customer_type === 'retail' ? 'btn-primary-lux' : ''
                  }`}
                >
                  زبون تجزئة
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, customer_type: 'wholesale' })}
                  className={`flex-1 py-1.5 rounded-lg font-bold cursor-pointer ${
                    form.customer_type === 'wholesale' ? 'btn-primary-lux' : ''
                  }`}
                >
                  تاجر جملة
                </button>
              </div>
            </div>
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                العنوان / الولاية
              </label>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                placeholder="مثال: ورقلة / الجزائر"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                السجل التجاري (RC)
              </label>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2 outline-none tabular-nums"
                placeholder="اختياري لتاجر الجملة"
                value={form.rc}
                onChange={(e) => setForm({ ...form, rc: e.target.value })}
              />
            </div>
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                الرقم الجبائي (NIF)
              </label>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2 outline-none tabular-nums"
                value={form.nif}
                onChange={(e) => setForm({ ...form, nif: e.target.value })}
              />
            </div>
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                الرقم الإحصائي (NIS)
              </label>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2 outline-none tabular-nums"
                value={form.nis}
                onChange={(e) => setForm({ ...form, nis: e.target.value })}
              />
            </div>
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                رقم المادة (ART)
              </label>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2 outline-none tabular-nums"
                value={form.art}
                onChange={(e) => setForm({ ...form, art: e.target.value })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setForm(EMPTY_FORM);
              }}
              className="neu-btn px-4 py-2 rounded-xl font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button type="submit" className="btn-primary-lux px-5 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" />
              <span>{form.id ? 'حفظ التعديلات' : 'حفظ وإضافة العميل'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Filter & Search */}
      <div className="glass-panel rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'الكل'],
              ['wholesale', 'تجار الجملة'],
              ['retail', 'زبائن التجزئة'],
              ['credit', 'عليهم كريدي']
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTypeFilter(id)}
              className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${
                typeFilter === id ? 'btn-primary-lux' : 'neu-btn'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative min-w-[230px]">
          <Search className="w-3.5 h-3.5 absolute right-3 top-2.5" style={{ color: 'var(--p-muted)' }} />
          <input
            className="neu-inset w-full rounded-xl pr-8 pl-3 py-2 outline-none"
            placeholder="ابحث بالاسم أو الهاتف أو العنوان..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Customers Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
        {filtered.map((c) => (
          <div key={c.id} className="glass-panel rounded-2xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-sm">{c.name}</strong>
                  <span
                    className="px-2 py-0.5 rounded-full font-bold"
                    style={{
                      background: c.customer_type === 'wholesale' ? 'var(--p-gold-soft)' : 'var(--p-primary-soft)',
                      color: c.customer_type === 'wholesale' ? 'var(--p-gold)' : 'var(--p-primary-light)'
                    }}
                  >
                    {c.customer_type === 'wholesale' ? 'تاجر جملة' : 'تجزئة'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3" style={{ color: 'var(--p-muted)' }}>
                  {c.phone && (
                    <span className="flex items-center gap-1 tabular-nums">
                      <Phone className="w-3 h-3" />
                      {c.phone}
                    </span>
                  )}
                  {c.address && (
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {c.address}
                    </span>
                  )}
                </div>
                {(c.rc || c.nif) && (
                  <div className="text-[11px] tabular-nums" style={{ color: 'var(--p-muted)' }}>
                    {c.rc ? `RC: ${c.rc}` : ''} {c.nif ? `• NIF: ${c.nif}` : ''}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void openStatement(c)}
                  className="neu-btn px-2.5 py-1.5 rounded-lg font-bold flex items-center gap-1 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>كشف حساب</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEdit(c)}
                  className="neu-btn p-1.5 rounded-lg cursor-pointer"
                  title="تعديل"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="neu-inset rounded-xl p-2 text-center">
                <div style={{ color: 'var(--p-muted)' }}>إجمالي المشتريات</div>
                <strong className="tabular-nums">{(c.total_purchases || 0).toLocaleString('fr-DZ')} دج</strong>
              </div>
              <div className="neu-inset rounded-xl p-2 text-center">
                <div style={{ color: 'var(--p-muted)' }}>الكريدي المستحق</div>
                <strong className="tabular-nums" style={{ color: c.total_credit > 0 ? 'var(--p-danger)' : 'var(--p-success)' }}>
                  {(c.total_credit || 0).toLocaleString('fr-DZ')} دج
                </strong>
              </div>
              <div className="neu-inset rounded-xl p-2 text-center">
                <div style={{ color: 'var(--p-muted)' }}>الولاء / الرصيد</div>
                <strong className="tabular-nums flex items-center justify-center gap-1" style={{ color: 'var(--p-gold)' }}>
                  <Award className="w-3 h-3" />
                  {c.loyalty_points} ن
                </strong>
              </div>
            </div>

            {c.total_credit > 0 && (
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="number"
                  min="1"
                  max={c.total_credit}
                  className="neu-inset flex-1 rounded-xl px-3 py-1.5 outline-none tabular-nums"
                  placeholder={`مبلغ التحصيل (الحد الأقصى ${c.total_credit})`}
                  value={payDraft[c.id] ?? ''}
                  onChange={(e) => setPayDraft((d) => ({ ...d, [c.id]: e.target.value }))}
                />
                <button
                  type="button"
                  onClick={() => void handlePayCredit(c)}
                  className="btn-primary-lux px-3 py-1.5 rounded-xl font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Coins className="w-3.5 h-3.5" />
                  <span>تحصيل دفعة</span>
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Statement Modal */}
      {statementFor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
          onClick={() => setStatementFor(null)}
        >
          <div className="glass-panel rounded-3xl p-5 max-w-2xl w-full space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold">كشف حساب العميل — {statementFor.customer.name}</h3>
                <p style={{ color: 'var(--p-muted)' }}>
                  الدين المتبقي: {statementFor.customer.total_credit.toLocaleString('fr-DZ')} دج
                </p>
              </div>
              <button type="button" onClick={() => setStatementFor(null)} className="neu-btn p-2 rounded-xl cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 max-h-[60vh] overflow-y-auto">
              <div className="font-bold">فواتير الجملة والبروفورما ({statementFor.data.wholesale.length})</div>
              {statementFor.data.wholesale.map((w) => (
                <div key={w.id} className="neu-inset rounded-xl p-2.5 flex justify-between">
                  <span>
                    <b>{w.invoice_number}</b> ({w.invoice_date}) — {w.status}
                  </span>
                  <span className="tabular-nums font-bold">{w.total_amount.toLocaleString('fr-DZ')} دج</span>
                </div>
              ))}
              <div className="font-bold pt-2">مشتريات الكاشير ({statementFor.data.sales.length})</div>
              {statementFor.data.sales.map((s) => (
                <div key={s.id} className="neu-inset rounded-xl p-2.5 flex justify-between">
                  <span>
                    <b>{s.sale_number}</b> ({s.sale_date}) — {s.payment_method}
                  </span>
                  <span className="tabular-nums font-bold">{s.total_amount.toLocaleString('fr-DZ')} دج</span>
                </div>
              ))}
              <div className="font-bold pt-2">دفعات تحصيل الديون ({statementFor.data.payments.length})</div>
              {statementFor.data.payments.map((p) => (
                <div key={p.id} className="neu-inset rounded-xl p-2.5 flex justify-between">
                  <span>{p.created_at.slice(0, 10)} — {p.payment_method}</span>
                  <span className="tabular-nums font-bold" style={{ color: 'var(--p-success)' }}>
                    +{p.amount.toLocaleString('fr-DZ')} دج
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
