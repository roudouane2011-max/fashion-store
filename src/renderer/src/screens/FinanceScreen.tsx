import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Coins,
  Download,
  PackagePlus,
  Plus,
  Receipt,
  Trash2,
  UserPlus,
  Wallet
} from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';

interface DashboardData {
  today_revenue: number;
  pos_revenue: number;
  pos_count: number;
  wholesale_revenue: number;
  online_revenue: number;
  expenses_today: number;
  net_profit_today: number;
  inventory_cost: number;
  customer_credits: number;
  supplier_debts: number;
  zakatable_wealth: number;
  zakat_due: number;
  size_demand: Array<{ size: string; qty: number }>;
  low_stock: Array<{ id: number; product_name: string; size: string; color: string; stock_quantity: number }>;
}

interface PeriodReport {
  from_date: string;
  to_date: string;
  pos_revenue: number;
  pos_count: number;
  wholesale_revenue: number;
  online_revenue: number;
  total_revenue: number;
  cogs: number;
  expenses: number;
  net_profit: number;
  top_products: Array<{ name: string; model_code: string; qty: number; revenue: number }>;
  slow_products: Array<{ name: string; model_code: string; total_stock: number }>;
}

interface ProductPick {
  id: number;
  name: string;
  cost_price: number;
  variants: Array<{ id: number; color: string; size: string; stock_quantity: number }>;
}

interface PurchaseLine {
  variant_id: number;
  label: string;
  quantity: number;
  unit_cost: number;
}

export function FinanceScreen(): React.ReactElement {
  const { user, shift, setShift, refreshTick, bumpRefresh, showToast } = useAppStore();
  const isCashier = user?.role === 'cashier';
  const today = new Date().toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);

  const [dash, setDash] = useState<DashboardData | null>(null);
  const [period, setPeriod] = useState<PeriodReport | null>(null);
  const [fromDate, setFromDate] = useState(weekAgo);
  const [toDate, setToDate] = useState(today);
  const [liveCash, setLiveCash] = useState(0);
  const [openAmt, setOpenAmt] = useState('10000');
  const [closeAmt, setCloseAmt] = useState('');
  const [customers, setCustomers] = useState<Array<{ id: number; name: string; total_credit: number }>>([]);
  const [suppliers, setSuppliers] = useState<Array<{ id: number; name: string; phone: string | null; total_debt: number }>>([]);
  const [purchases, setPurchases] = useState<Array<{ id: number; invoice_number: string; supplier_name: string; invoice_date: string; total_amount: number; amount_paid: number }>>([]);
  const [products, setProducts] = useState<ProductPick[]>([]);
  const [expenses, setExpenses] = useState<Array<{ id: number; category: string; amount: number; description: string; expense_date: string }>>([]);
  const [expForm, setExpForm] = useState({ category: 'إيجار', amount: '', description: '' });

  const [showAddSupplier, setShowAddSupplier] = useState(false);
  const [suppForm, setSuppForm] = useState({ name: '', phone: '', address: '', total_debt: '0' });

  const [showPurchase, setShowPurchase] = useState(false);
  const [purchSupplierId, setPurchSupplierId] = useState('');
  const [purchVariantId, setPurchVariantId] = useState('');
  const [purchQty, setPurchQty] = useState('10');
  const [purchCost, setPurchCost] = useState('2000');
  const [purchPaid, setPurchPaid] = useState('0');
  const [purchNotes, setPurchNotes] = useState('');
  const [purchLines, setPurchLines] = useState<PurchaseLine[]>([]);

  const load = async (): Promise<void> => {
    const [d, custs, supps, exps, purchs, prods, per] = await Promise.all([
      window.api.getDashboardReport(),
      window.api.listCustomers(),
      window.api.listSuppliers(),
      window.api.listExpenses(),
      window.api.listPurchases(),
      window.api.listProducts(),
      isCashier ? Promise.resolve(null) : window.api.getPeriodReport(fromDate, toDate)
    ]);
    setDash(d as DashboardData);
    setCustomers(custs as typeof customers);
    const typedSupps = supps as typeof suppliers;
    setSuppliers(typedSupps);
    if (!purchSupplierId && typedSupps[0]) setPurchSupplierId(String(typedSupps[0].id));
    setExpenses(exps as typeof expenses);
    setPurchases(purchs as typeof purchases);
    const typedProds = prods as ProductPick[];
    setProducts(typedProds);
    if (!purchVariantId && typedProds[0]?.variants[0]) {
      setPurchVariantId(String(typedProds[0].variants[0].id));
      setPurchCost(String(typedProds[0].cost_price || 2000));
    }
    if (per) setPeriod(per as PeriodReport);
    if (shift?.id) {
      const cash = (await window.api.getShiftLiveCash(shift.id)) as number;
      setLiveCash(cash);
    }
  };

  useEffect(() => {
    void load();
  }, [refreshTick, shift?.id, fromDate, toDate, isCashier]);

  const handleOpenShift = async (): Promise<void> => {
    if (!user) return;
    try {
      const s = (await window.api.openShift(user.id, Number(openAmt) || 0)) as typeof shift;
      setShift(s);
      showToast('تم فتح الوردية بنجاح', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر فتح الوردية', 'error');
    }
  };

  const handleCloseShift = async (): Promise<void> => {
    if (!shift) return;
    const closed = (await window.api.closeShift(shift.id, Number(closeAmt) || liveCash)) as { cash_difference: number };
    setShift(null);
    setCloseAmt('');
    bumpRefresh();
    showToast(`تم إغلاق الوردية (الفارق: ${(closed.cash_difference ?? 0).toLocaleString('fr-DZ')} دج)`, 'info');
  };

  const handleAddExpense = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!expForm.amount || !user) return;
    await window.api.saveExpense({
      category: expForm.category,
      amount: Number(expForm.amount),
      description: expForm.description,
      shift_id: shift?.id ?? null,
      created_by: user.id
    });
    setExpForm({ ...expForm, amount: '', description: '' });
    bumpRefresh();
    showToast('تم تسجيل المصروف', 'success');
  };

  const handleSaveSupplier = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!suppForm.name.trim()) return;
    await window.api.saveSupplier({
      name: suppForm.name,
      phone: suppForm.phone,
      address: suppForm.address,
      total_debt: Number(suppForm.total_debt) || 0
    });
    setSuppForm({ name: '', phone: '', address: '', total_debt: '0' });
    setShowAddSupplier(false);
    bumpRefresh();
    showToast('تمت إضافة المورد بنجاح', 'success');
  };

  const addPurchaseLine = (): void => {
    const allVars = products.flatMap((p) => p.variants.map((v) => ({ ...v, prodName: p.name })));
    const hit = allVars.find((v) => String(v.id) === purchVariantId);
    if (!hit) return;
    const qty = Math.max(1, Number(purchQty) || 1);
    const cost = Math.max(0, Number(purchCost) || 0);
    setPurchLines((prev) => [...prev, { variant_id: hit.id, label: `${hit.prodName} (${hit.color}/${hit.size})`, quantity: qty, unit_cost: cost }]);
  };

  const handleCreatePurchase = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!user || !purchSupplierId || !purchLines.length) {
      showToast('اختر المورد وأضف صنفاً واحداً على الأقل', 'error');
      return;
    }
    try {
      const res = (await window.api.createPurchase({
        supplier_id: Number(purchSupplierId),
        amount_paid: Number(purchPaid) || 0,
        notes: purchNotes,
        created_by: user.id,
        items: purchLines.map((l) => ({ variant_id: l.variant_id, quantity: l.quantity, unit_cost: l.unit_cost }))
      })) as { invoice_number: string };
      setPurchLines([]);
      setPurchPaid('0');
      setPurchNotes('');
      setShowPurchase(false);
      bumpRefresh();
      showToast(`تم تسجيل فاتورة التوريد ${res.invoice_number} وإضافة البضاعة للمخزون`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تسجيل التوريد', 'error');
    }
  };

  const exportPeriodCsv = (): void => {
    if (!period) return;
    const rows = [
      ['التقرير المالي للفترة', `${period.from_date} -> ${period.to_date}`],
      ['مبيعات الكاشير (دج)', String(period.pos_revenue)],
      ['مبيعات الجملة المعتمدة (دج)', String(period.wholesale_revenue)],
      ['طلبات الأونلاين المسلمة (دج)', String(period.online_revenue)],
      ['إجمالي المداخيل (دج)', String(period.total_revenue)],
      ['تكلفة البضاعة (دج)', String(period.cogs)],
      ['المصاريف (دج)', String(period.expenses)],
      ['صافي الربح (دج)', String(period.net_profit)],
      [''],
      ['الموديلات الأكثر مبيعاً', 'الكمية', 'المداخيل'],
      ...period.top_products.map((p) => [`${p.name} (${p.model_code})`, String(p.qty), String(p.revenue)])
    ];
    const csv = '\uFEFF' + rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `elgolea-report-${period.from_date}_to_${period.to_date}.csv`;
    a.click();
    showToast('تم تصدير التقرير بصيغة Excel CSV', 'success');
  };

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      {dash && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <div className="neu-card rounded-2xl p-4">
            <p className="text-xs" style={{ color: 'var(--p-muted)' }}>مبيعات اليوم الإجمالية</p>
            <p className="text-xl font-extrabold mt-1 tabular-nums" style={{ color: 'var(--p-primary-light)' }}>
              {dash.today_revenue.toLocaleString('fr-DZ')} دج
            </p>
            <p className="text-xs mt-1" style={{ color: 'var(--p-muted)' }}>
              كاشير: {dash.pos_count} فاتورة • أونلاين: {dash.online_revenue.toLocaleString('fr-DZ')} دج
            </p>
          </div>

          {!isCashier && (
            <>
              <div className="neu-card rounded-2xl p-4">
                <p className="text-xs" style={{ color: 'var(--p-muted)' }}>صافي الربح اليومي</p>
                <p className="text-xl font-extrabold mt-1 tabular-nums" style={{ color: 'var(--p-success)' }}>
                  {dash.net_profit_today.toLocaleString('fr-DZ')} دج
                </p>
                <p className="text-xs mt-1" style={{ color: 'var(--p-muted)' }}>
                  المصاريف: {dash.expenses_today.toLocaleString('fr-DZ')} دج
                </p>
              </div>

              <div className="neu-card rounded-2xl p-4">
                <p className="text-xs" style={{ color: 'var(--p-muted)' }}>رأس مال البضاعة والزكاة</p>
                <p className="text-xl font-extrabold mt-1 tabular-nums">
                  {dash.inventory_cost.toLocaleString('fr-DZ')} دج
                </p>
                <p className="text-xs mt-1 font-bold" style={{ color: 'var(--p-gold)' }}>
                  الزكاة المستحقة (2.5%): {dash.zakat_due.toLocaleString('fr-DZ')} دج
                </p>
              </div>

              <div className="neu-card rounded-2xl p-4">
                <p className="text-xs" style={{ color: 'var(--p-muted)' }}>ديون العملاء / الموردين</p>
                <p className="text-xl font-extrabold mt-1 tabular-nums">
                  {dash.customer_credits.toLocaleString('fr-DZ')} / {dash.supplier_debts.toLocaleString('fr-DZ')}
                </p>
                <p className="text-xs mt-1" style={{ color: 'var(--p-muted)' }}>
                  الوعاء الزكوي: {dash.zakatable_wealth.toLocaleString('fr-DZ')} دج
                </p>
              </div>
            </>
          )}
        </div>
      )}

      {/* Shifts & Cash Register */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <Wallet className="w-5 h-5" style={{ color: 'var(--p-gold)' }} />
          <div>
            <div className="font-extrabold text-sm">
              {shift ? `الوردية المفتوحة #${shift.id} — النقد المتوقع بالصندوق: ${liveCash.toLocaleString('fr-DZ')} دج` : 'لا توجد وردية مفتوحة حالياً'}
            </div>
            <div style={{ color: 'var(--p-muted)' }}>إدارة العهدة النقدية ومطابقة الصندوق عند نهاية الدوام</div>
          </div>
        </div>

        {shift ? (
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                المبلغ الفعلي في الصندوق (دج)
              </label>
              <input
                type="number"
                className="neu-inset rounded-xl px-3 py-2 w-40 outline-none tabular-nums"
                placeholder={String(liveCash)}
                value={closeAmt}
                onChange={(e) => setCloseAmt(e.target.value)}
              />
            </div>
            <button onClick={() => void handleCloseShift()} className="btn-primary-lux px-4 py-2 rounded-xl font-bold cursor-pointer">
              إغلاق ومطابقة الصندوق
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                رصيد افتتاح الصندوق (دج)
              </label>
              <input
                type="number"
                className="neu-inset rounded-xl px-3 py-2 w-40 outline-none tabular-nums"
                value={openAmt}
                onChange={(e) => setOpenAmt(e.target.value)}
              />
            </div>
            <button onClick={() => void handleOpenShift()} className="btn-primary-lux px-4 py-2 rounded-xl font-bold cursor-pointer">
              فتح وردية جديدة
            </button>
          </div>
        )}
      </div>

      {/* Period Analytics & Export (Manager/Owner only) */}
      {!isCashier && period && (
        <div className="glass-panel rounded-2xl p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4" style={{ color: 'var(--p-primary-light)' }} />
              <h3 className="text-sm font-extrabold">التقرير المالي والأكثر مبيعاً حسب الفترة</h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input type="date" className="neu-inset rounded-xl px-2.5 py-1.5 outline-none" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
              <span>إلى</span>
              <input type="date" className="neu-inset rounded-xl px-2.5 py-1.5 outline-none" value={toDate} onChange={(e) => setToDate(e.target.value)} />
              <button
                type="button"
                onClick={() => {
                  setFromDate(today);
                  setToDate(today);
                }}
                className="neu-btn px-2.5 py-1.5 rounded-xl font-bold cursor-pointer"
              >
                اليوم
              </button>
              <button
                type="button"
                onClick={() => {
                  setFromDate(weekAgo);
                  setToDate(today);
                }}
                className="neu-btn px-2.5 py-1.5 rounded-xl font-bold cursor-pointer"
              >
                أسبوع
              </button>
              <button
                type="button"
                onClick={() => {
                  setFromDate(`${today.slice(0, 8)}01`);
                  setToDate(today);
                }}
                className="neu-btn px-2.5 py-1.5 rounded-xl font-bold cursor-pointer"
              >
                هذا الشهر
              </button>
              <button type="button" onClick={exportPeriodCsv} className="btn-primary-lux px-3 py-1.5 rounded-xl font-bold flex items-center gap-1 cursor-pointer">
                <Download className="w-3.5 h-3.5" />
                <span>تصدير Excel CSV</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            <div className="neu-inset rounded-xl p-2.5">
              <div style={{ color: 'var(--p-muted)' }}>إجمالي مداخيل الفترة</div>
              <strong className="text-sm tabular-nums" style={{ color: 'var(--p-primary-light)' }}>
                {period.total_revenue.toLocaleString('fr-DZ')} دج
              </strong>
            </div>
            <div className="neu-inset rounded-xl p-2.5">
              <div style={{ color: 'var(--p-muted)' }}>تكلفة البضاعة المباعة</div>
              <strong className="text-sm tabular-nums">{period.cogs.toLocaleString('fr-DZ')} دج</strong>
            </div>
            <div className="neu-inset rounded-xl p-2.5">
              <div style={{ color: 'var(--p-muted)' }}>مصاريف الفترة</div>
              <strong className="text-sm tabular-nums" style={{ color: 'var(--p-warn)' }}>
                {period.expenses.toLocaleString('fr-DZ')} دج
              </strong>
            </div>
            <div className="neu-inset rounded-xl p-2.5">
              <div style={{ color: 'var(--p-muted)' }}>صافي أرباح الفترة</div>
              <strong className="text-sm tabular-nums" style={{ color: 'var(--p-success)' }}>
                {period.net_profit.toLocaleString('fr-DZ')} دج
              </strong>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="neu-inset rounded-xl p-3 space-y-1.5">
              <div className="font-bold">الأكثر مبيعاً في الفترة</div>
              {period.top_products.length ? (
                period.top_products.map((p) => (
                  <div key={p.model_code} className="flex justify-between">
                    <span>{p.name}</span>
                    <b className="tabular-nums" style={{ color: 'var(--p-success)' }}>
                      {p.qty} قطعة ({p.revenue.toLocaleString('fr-DZ')} دج)
                    </b>
                  </div>
                ))
              ) : (
                <div style={{ color: 'var(--p-muted)' }}>لا توجد مبيعات في هذه الفترة</div>
              )}
            </div>
            <div className="neu-inset rounded-xl p-3 space-y-1.5">
              <div className="font-bold">السلع الراكدة (لم تُبع في الفترة)</div>
              {period.slow_products.length ? (
                period.slow_products.map((p) => (
                  <div key={p.model_code} className="flex justify-between">
                    <span>{p.name}</span>
                    <b className="tabular-nums" style={{ color: 'var(--p-warn)' }}>
                      مخزون راكد: {p.total_stock}
                    </b>
                  </div>
                ))
              ) : (
                <div style={{ color: 'var(--p-muted)' }}>كل الموديلات تحركت في هذه الفترة</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Suppliers, Purchases & Expenses */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass-panel rounded-2xl p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Coins className="w-4 h-4" style={{ color: 'var(--p-gold)' }} />
              <h3 className="text-sm font-extrabold">الموردون وفواتير التوريد والديون</h3>
            </div>
            {!isCashier && (
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowAddSupplier((s) => !s)}
                  className="neu-btn px-2.5 py-1.5 rounded-xl font-bold flex items-center gap-1 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>+ مورد</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPurchase((s) => !s)}
                  className="btn-primary-lux px-2.5 py-1.5 rounded-xl font-bold flex items-center gap-1 cursor-pointer"
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  <span>فاتورة توريد</span>
                </button>
              </div>
            )}
          </div>

          {showAddSupplier && (
            <form onSubmit={handleSaveSupplier} className="neu-inset rounded-xl p-3 grid grid-cols-2 gap-2">
              <input className="neu-card rounded-lg px-2.5 py-1.5 outline-none" placeholder="اسم المورد / المصنع" value={suppForm.name} onChange={(e) => setSuppForm({ ...suppForm, name: e.target.value })} required />
              <input className="neu-card rounded-lg px-2.5 py-1.5 outline-none" placeholder="رقم الهاتف" value={suppForm.phone} onChange={(e) => setSuppForm({ ...suppForm, phone: e.target.value })} />
              <input className="neu-card rounded-lg px-2.5 py-1.5 outline-none" placeholder="الولاية / العنوان" value={suppForm.address} onChange={(e) => setSuppForm({ ...suppForm, address: e.target.value })} />
              <div className="flex gap-1.5">
                <input type="number" className="neu-card w-full rounded-lg px-2.5 py-1.5 outline-none tabular-nums" placeholder="دين سابق" value={suppForm.total_debt} onChange={(e) => setSuppForm({ ...suppForm, total_debt: e.target.value })} />
                <button type="submit" className="btn-primary-lux px-3 rounded-lg font-bold cursor-pointer">حفظ</button>
              </div>
            </form>
          )}

          {showPurchase && (
            <form onSubmit={handleCreatePurchase} className="neu-inset rounded-xl p-3 space-y-2">
              <div className="font-bold" style={{ color: 'var(--p-primary-light)' }}>تسجيل توريد بضاعة جديدة للمخزون</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select className="neu-card rounded-lg px-2.5 py-1.5 outline-none" value={purchSupplierId} onChange={(e) => setPurchSupplierId(e.target.value)}>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                <select className="neu-card rounded-lg px-2.5 py-1.5 outline-none" value={purchVariantId} onChange={(e) => setPurchVariantId(e.target.value)}>
                  {products.flatMap((p) =>
                    p.variants.map((v) => (
                      <option key={v.id} value={v.id}>{p.name} ({v.color}/{v.size}) — {v.stock_quantity}</option>
                    ))
                  )}
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input type="number" min="1" className="neu-card w-20 rounded-lg px-2 py-1.5 outline-none tabular-nums" placeholder="الكمية" value={purchQty} onChange={(e) => setPurchQty(e.target.value)} />
                <input type="number" min="0" className="neu-card w-28 rounded-lg px-2 py-1.5 outline-none tabular-nums" placeholder="سعر الشراء" value={purchCost} onChange={(e) => setPurchCost(e.target.value)} />
                <button type="button" onClick={addPurchaseLine} className="neu-btn px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 cursor-pointer">
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة صنف</span>
                </button>
              </div>
              {purchLines.map((l, i) => (
                <div key={i} className="neu-card rounded-lg px-2.5 py-1.5 flex justify-between">
                  <span>{l.label} × {l.quantity}</span>
                  <span className="tabular-nums font-bold">{(l.quantity * l.unit_cost).toLocaleString('fr-DZ')} دج</span>
                </div>
              ))}
              <div className="flex items-center gap-2">
                <input type="number" min="0" className="neu-card w-32 rounded-lg px-2.5 py-1.5 outline-none tabular-nums" placeholder="المدفوع للمورد" value={purchPaid} onChange={(e) => setPurchPaid(e.target.value)} />
                <input className="neu-card flex-1 rounded-lg px-2.5 py-1.5 outline-none" placeholder="ملاحظة" value={purchNotes} onChange={(e) => setPurchNotes(e.target.value)} />
                <button type="submit" className="btn-primary-lux px-4 py-1.5 rounded-lg font-bold cursor-pointer">حفظ التوريد</button>
              </div>
            </form>
          )}

          {suppliers.map((s) => (
            <div key={s.id} className="neu-card rounded-xl p-2.5 flex items-center justify-between">
              <div>
                <strong>{s.name}</strong> {s.phone ? `(${s.phone})` : ''} —{' '}
                <span className="tabular-nums font-bold" style={{ color: s.total_debt > 0 ? 'var(--p-danger)' : 'var(--p-success)' }}>
                  دين: {s.total_debt.toLocaleString('fr-DZ')} دج
                </span>
              </div>
              {s.total_debt > 0 && !isCashier && (
                <button
                  onClick={() =>
                    void window.api
                      .paySupplierDebt(s.id, s.total_debt, 'cash', user?.id ?? 1, shift?.id)
                      .then(() => {
                        bumpRefresh();
                        showToast('تم تسديد مستحقات المورد', 'success');
                      })
                  }
                  className="neu-btn px-2.5 py-1 rounded-lg font-bold cursor-pointer"
                >
                  تسديد الكل
                </button>
              )}
            </div>
          ))}

          {purchases.length > 0 && (
            <div className="pt-1 space-y-1">
              <div className="font-bold" style={{ color: 'var(--p-muted)' }}>آخر فواتير التوريد:</div>
              {purchases.slice(0, 4).map((pu) => (
                <div key={pu.id} className="neu-inset rounded-lg px-2.5 py-1.5 flex justify-between">
                  <span><b>{pu.invoice_number}</b> • {pu.supplier_name}</span>
                  <span className="tabular-nums font-bold">{pu.total_amount.toLocaleString('fr-DZ')} دج</span>
                </div>
              ))}
            </div>
          )}

          {customers
            .filter((c) => c.total_credit > 0)
            .slice(0, 4)
            .map((c) => (
              <div key={c.id} className="neu-card rounded-xl p-2.5 flex items-center justify-between">
                <div>
                  <strong>{c.name}</strong> (عميل) —{' '}
                  <span className="tabular-nums font-bold" style={{ color: 'var(--p-warn)' }}>
                    {c.total_credit.toLocaleString('fr-DZ')} دج
                  </span>
                </div>
                <button
                  onClick={() =>
                    void window.api
                      .payCustomerCredit(c.id, c.total_credit, 'cash', user?.id ?? 1, shift?.id)
                      .then(() => {
                        bumpRefresh();
                        showToast('تم تحصيل دين العميل', 'success');
                      })
                  }
                  className="btn-primary-lux px-2.5 py-1 rounded-lg font-bold cursor-pointer"
                >
                  تحصيل
                </button>
              </div>
            ))}
        </div>

        <div className="glass-panel rounded-2xl p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold">المصاريف اليومية وتنبيهات المخزون</h3>
            <Receipt className="w-4 h-4" style={{ color: 'var(--p-primary-light)' }} />
          </div>
          <form onSubmit={handleAddExpense} className="flex flex-wrap gap-2">
            <select
              className="neu-inset rounded-xl px-3 py-2 outline-none"
              value={expForm.category}
              onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
            >
              <option>إيجار</option>
              <option>كهرباء وماء</option>
              <option>رواتب</option>
              <option>تغليف ونقل</option>
              <option>إعلانات</option>
              <option>أخرى</option>
            </select>
            <input
              type="number"
              className="neu-inset rounded-xl px-3 py-2 w-28 outline-none tabular-nums"
              placeholder="المبلغ"
              value={expForm.amount}
              onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
              required
            />
            <input
              className="neu-inset rounded-xl px-3 py-2 flex-1 outline-none"
              placeholder="ملاحظة"
              value={expForm.description}
              onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
            />
            <button type="submit" className="btn-primary-lux px-3 py-2 rounded-xl font-bold cursor-pointer">
              إضافة
            </button>
          </form>

          <div className="space-y-1.5 max-h-[170px] overflow-y-auto">
            {expenses.map((ex) => (
              <div key={ex.id} className="neu-inset rounded-xl px-3 py-2 flex items-center justify-between">
                <span>
                  <b>{ex.category}</b> {ex.description ? `— ${ex.description}` : ''} ({ex.expense_date})
                </span>
                <div className="flex items-center gap-2">
                  <strong className="tabular-nums">{ex.amount.toLocaleString('fr-DZ')} دج</strong>
                  {!isCashier && (
                    <button
                      onClick={() => void window.api.deleteExpense(ex.id).then(bumpRefresh)}
                      className="neu-btn p-1 rounded-md cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" style={{ color: 'var(--p-danger)' }} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {dash && dash.low_stock.length > 0 && (
            <div className="neu-inset rounded-xl p-3 space-y-1">
              <div className="flex items-center gap-1.5 font-bold" style={{ color: 'var(--p-warn)' }}>
                <AlertTriangle className="w-4 h-4" />
                <span>تنبيه المقاسات القريبة من النفاد:</span>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {dash.low_stock.slice(0, 6).map((item) => (
                  <span key={item.id} className="px-2 py-0.5 rounded-lg font-semibold" style={{ background: 'var(--p-warn-soft)', color: 'var(--p-warn)' }}>
                    {item.product_name} ({item.color}/{item.size}: {item.stock_quantity})
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
