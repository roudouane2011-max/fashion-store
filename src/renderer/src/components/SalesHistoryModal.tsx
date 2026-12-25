import React, { useEffect, useMemo, useState } from 'react';
import { Eye, Printer, Receipt, RotateCcw, Search, X } from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';

interface SaleSummary {
  id: number;
  sale_number: string;
  sale_date: string;
  sale_time: string;
  cashier_name: string;
  customer_name: string | null;
  total_amount: number;
  amount_paid: number;
  payment_method: string;
  sale_mode: string;
}

interface SaleDetail extends SaleSummary {
  items: Array<{
    id: number;
    variant_id: number;
    product_name: string;
    color: string;
    size: string;
    quantity: number;
    unit_price: number;
    subtotal: number;
  }>;
}

export function SalesHistoryModal({ open, onClose }: { open: boolean; onClose: () => void }): React.ReactElement | null {
  const { user, shift, bumpRefresh, showToast } = useAppStore();
  const [sales, setSales] = useState<SaleSummary[]>([]);
  const [search, setSearch] = useState('');
  const [activeSale, setActiveSale] = useState<SaleDetail | null>(null);
  const [previewHtml, setPreviewHtml] = useState<string>('');
  const [returnTarget, setReturnTarget] = useState<{
    saleId: number;
    variantId: number;
    label: string;
    maxQty: number;
    unitPrice: number;
  } | null>(null);
  const [retQty, setRetQty] = useState('1');
  const [retMethod, setRetMethod] = useState<'cash' | 'store_credit'>('cash');
  const [retReason, setRetReason] = useState('تغيير مقاس / استرجاع');

  const loadSales = async (): Promise<void> => {
    const list = (await window.api.listSales(60)) as SaleSummary[];
    setSales(list);
    if (list[0]) {
      const det = (await window.api.getSale(list[0].id)) as SaleDetail | null;
      setActiveSale(det);
    }
  };

  useEffect(() => {
    if (open) void loadSales();
  }, [open]);

  const selectSale = async (id: number): Promise<void> => {
    const det = (await window.api.getSale(id)) as SaleDetail | null;
    setActiveSale(det);
    setPreviewHtml('');
    setReturnTarget(null);
  };

  const handleReturnSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!returnTarget || !user) return;
    const qty = Math.min(returnTarget.maxQty, Math.max(1, Number(retQty) || 1));
    const refund = qty * returnTarget.unitPrice;
    try {
      const retNum = (await window.api.createReturn({
        sale_id: returnTarget.saleId,
        variant_id: returnTarget.variantId,
        quantity: qty,
        refund_amount: refund,
        refund_method: retMethod,
        reason: retReason,
        user_id: user.id,
        shift_id: shift?.id ?? null
      })) as string;
      setReturnTarget(null);
      bumpRefresh();
      await loadSales();
      showToast(`تم تسجيل المرتجع ${retNum} وإرجاع القطعة للمخزون`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تسجيل المرتجع', 'error');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sales;
    return sales.filter(
      (s) =>
        s.sale_number.toLowerCase().includes(q) ||
        (s.customer_name || '').toLowerCase().includes(q) ||
        s.sale_date.includes(q)
    );
  }, [sales, search]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      onClick={onClose}
    >
      <div className="glass-panel rounded-3xl p-5 max-w-4xl w-full space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl btn-primary-lux flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold">سجل فواتير الكاشير والمرتجعات</h3>
              <p style={{ color: 'var(--p-muted)' }}>إعادة طباعة الوصولات أو استرجاع قطعة للمخزون</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute right-2.5 top-2.5" style={{ color: 'var(--p-muted)' }} />
              <input
                className="neu-inset rounded-xl pr-8 pl-3 py-2 outline-none w-52"
                placeholder="رقم الوصل أو اسم العميل..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button type="button" onClick={onClose} className="neu-btn p-2 rounded-xl cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Receipts list */}
          <div className="md:col-span-5 space-y-1.5 max-h-[60vh] overflow-y-auto pl-1">
            {filtered.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => void selectSale(s.id)}
                className={`w-full text-right neu-card rounded-xl p-2.5 flex items-center justify-between cursor-pointer ${
                  activeSale?.id === s.id ? 'is-selected-card' : ''
                }`}
              >
                <div>
                  <div className="font-extrabold">{s.sale_number}</div>
                  <div style={{ color: 'var(--p-muted)' }}>
                    {s.sale_date} {s.sale_time} • {s.customer_name || 'زبون عابر'}
                  </div>
                </div>
                <strong className="tabular-nums" style={{ color: 'var(--p-gold)' }}>
                  {s.total_amount.toLocaleString('fr-DZ')} دج
                </strong>
              </button>
            ))}
            {filtered.length === 0 && (
              <div className="neu-inset rounded-xl p-6 text-center" style={{ color: 'var(--p-muted)' }}>
                لا توجد مبيعات مسجلة بعد
              </div>
            )}
          </div>

          {/* Receipt details + Return action */}
          <div className="md:col-span-7 neu-card rounded-2xl p-4 space-y-3">
            {activeSale ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--p-border)' }}>
                  <div>
                    <div className="font-extrabold text-sm">{activeSale.sale_number}</div>
                    <div style={{ color: 'var(--p-muted)' }}>
                      البائع: {activeSale.cashier_name} • الدفع: {activeSale.payment_method}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        previewHtml
                          ? setPreviewHtml('')
                          : void window.api.getReceiptHtml(activeSale.id).then((h: unknown) => setPreviewHtml(String(h || '')))
                      }
                      className="neu-btn px-2.5 py-2 rounded-xl font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{previewHtml ? 'عرض البنود' : 'معاينة حرارية'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void window.api
                          .printReceipt(activeSale.id)
                          .then(() => showToast('تمت إعادة إرسال الوصل للطابعة', 'success'))
                      }
                      className="btn-primary-lux px-3 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>إعادة طباعة الوصل</span>
                    </button>
                  </div>
                </div>

                {previewHtml ? (
                  <div className="neu-inset rounded-2xl p-2 bg-white flex justify-center">
                    <iframe title="Receipt Preview" srcDoc={previewHtml} className="w-full max-w-[340px] h-[42vh] border-0 bg-white rounded-xl" />
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[34vh] overflow-y-auto">
                  {activeSale.items.map((item) => (
                    <div key={item.id} className="neu-inset rounded-xl p-2.5 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold">{item.product_name}</div>
                        <div style={{ color: 'var(--p-muted)' }}>
                          {item.color} / {item.size} × {item.quantity} •{' '}
                          <b className="tabular-nums">{item.subtotal.toLocaleString('fr-DZ')} دج</b>
                        </div>
                      </div>
                      {item.quantity > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setReturnTarget({
                              saleId: activeSale.id,
                              variantId: item.variant_id,
                              label: `${item.product_name} (${item.color}/${item.size})`,
                              maxQty: item.quantity,
                              unitPrice: item.unit_price
                            });
                            setRetQty('1');
                          }}
                          className="neu-btn px-2.5 py-1.5 rounded-lg font-bold flex items-center gap-1 cursor-pointer"
                          style={{ color: 'var(--p-warn)' }}
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>مرتجع</span>
                        </button>
                      )}
                    </div>
                  ))}
                  </div>
                )}

                {returnTarget && (
                  <form onSubmit={handleReturnSubmit} className="neu-inset rounded-2xl p-3 space-y-2">
                    <div className="font-extrabold" style={{ color: 'var(--p-warn)' }}>
                      إرجاع صنف: {returnTarget.label}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="block mb-1" style={{ color: 'var(--p-muted)' }}>
                          الكمية (أقصى {returnTarget.maxQty})
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={returnTarget.maxQty}
                          className="neu-card w-full rounded-lg px-2.5 py-1.5 outline-none tabular-nums"
                          value={retQty}
                          onChange={(e) => setRetQty(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="block mb-1" style={{ color: 'var(--p-muted)' }}>
                          طريقة التعويض
                        </label>
                        <select
                          className="neu-card w-full rounded-lg px-2.5 py-1.5 outline-none"
                          value={retMethod}
                          onChange={(e) => setRetMethod(e.target.value as 'cash' | 'store_credit')}
                        >
                          <option value="cash">استرداد نقدي من الصندوق</option>
                          <option value="store_credit">رصيد للعميل في المحل</option>
                        </select>
                      </div>
                      <div>
                        <label className="block mb-1" style={{ color: 'var(--p-muted)' }}>
                          السبب
                        </label>
                        <input
                          className="neu-card w-full rounded-lg px-2.5 py-1.5 outline-none"
                          value={retReason}
                          onChange={(e) => setRetReason(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setReturnTarget(null)} className="neu-btn px-3 py-1.5 rounded-lg cursor-pointer">
                        إلغاء
                      </button>
                      <button type="submit" className="btn-primary-lux px-4 py-1.5 rounded-lg font-bold cursor-pointer">
                        تأكيد الإرجاع ({(Math.max(1, Number(retQty) || 1) * returnTarget.unitPrice).toLocaleString('fr-DZ')} دج)
                      </button>
                    </div>
                  </form>
                )}
              </>
            ) : (
              <div className="py-16 text-center" style={{ color: 'var(--p-muted)' }}>
                اختر فاتورة من القائمة لعرض تفاصيلها أو طباعتها
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
