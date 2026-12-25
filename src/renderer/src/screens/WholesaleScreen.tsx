import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Crown, FileText, Plus, Trash2, XCircle } from 'lucide-react';
import { DocumentPreviewModal } from '../components/DocumentPreviewModal';
import { ProductThumb } from '../components/ProductPhoto';
import { QuickCustomerBar } from '../components/QuickCustomerBar';
import { useAppStore } from '../stores/useAppStore';

interface WholesaleRow {
  id: number;
  invoice_number: string;
  invoice_date: string;
  customer_name: string | null;
  total_amount: number;
  amount_paid: number;
  status: 'proforma' | 'validated' | 'cancelled';
}

interface VariantItem {
  id: number;
  size: string;
  color: string;
  color_hex: string;
  stock_quantity: number;
}

interface ProductItem {
  id: number;
  model_code: string;
  name: string;
  wholesale_price: number;
  retail_price: number;
  image_path?: string | null;
  variants: VariantItem[];
}

interface InvoiceDraftLine {
  product_id: number;
  variant_id: number;
  product_name: string;
  image_path?: string | null;
  color: string;
  size: string;
  stock_quantity: number;
  series_count: number;
  quantity: number;
  unit_price: number;
}

export function WholesaleScreen(): React.ReactElement {
  const { user, shift, refreshTick, bumpRefresh, showToast } = useAppStore();
  const [invoices, setInvoices] = useState<WholesaleRow[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [customers, setCustomers] = useState<Array<{ id: number; name: string }>>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [customerId, setCustomerId] = useState<string>('');
  const [seriesCount, setSeriesCount] = useState<string>('1');
  const [discountAmount, setDiscountAmount] = useState<string>('0');
  const [notes, setNotes] = useState<string>('');
  const [draftLines, setDraftLines] = useState<InvoiceDraftLine[]>([]);
  const [previewInv, setPreviewInv] = useState<{ id: number; invoice_number: string; status: string } | null>(null);

  const load = async (): Promise<void> => {
    const [invs, prods, custs] = await Promise.all([
      window.api.listWholesale(),
      window.api.listProducts(),
      window.api.listCustomers()
    ]);
    setInvoices(invs as WholesaleRow[]);
    const typedProds = prods as ProductItem[];
    setProducts(typedProds);
    setCustomers(custs as Array<{ id: number; name: string }>);
    if (typedProds.length) {
      setSelectedProductId((cur) => cur || String(typedProds[0].id));
    }
  };

  useEffect(() => {
    void load();
  }, [refreshTick]);

  const activeProduct = useMemo(
    () => products.find((p) => String(p.id) === selectedProductId) ?? products[0] ?? null,
    [products, selectedProductId]
  );

  const countNum = Math.max(1, Number(seriesCount) || 1);

  const addSingleVariant = (prod: ProductItem, v: VariantItem, qtyToAdd = 1, seriesMark = 0): void => {
    setDraftLines((prev) => {
      const idx = prev.findIndex((l) => l.variant_id === v.id);
      if (idx >= 0) {
        return prev.map((l, i) =>
          i === idx
            ? { ...l, quantity: l.quantity + qtyToAdd, series_count: seriesMark > 0 ? l.series_count + seriesMark : l.series_count }
            : l
        );
      }
      return [
        ...prev,
        {
          product_id: prod.id,
          variant_id: v.id,
          product_name: prod.name,
          image_path: prod.image_path,
          color: v.color,
          size: v.size,
          stock_quantity: v.stock_quantity,
          series_count: seriesMark,
          quantity: qtyToAdd,
          unit_price: prod.wholesale_price
        }
      ];
    });
  };

  const addFullSeries = (): void => {
    if (!activeProduct || !activeProduct.variants.length) return;
    setDraftLines((prev) => {
      const next = [...prev];
      for (const v of activeProduct.variants) {
        const idx = next.findIndex((l) => l.variant_id === v.id);
        if (idx >= 0) {
          next[idx] = {
            ...next[idx],
            quantity: next[idx].quantity + countNum,
            series_count: next[idx].series_count + countNum
          };
        } else {
          next.push({
            product_id: activeProduct.id,
            variant_id: v.id,
            product_name: activeProduct.name,
            image_path: activeProduct.image_path,
            color: v.color,
            size: v.size,
            stock_quantity: v.stock_quantity,
            series_count: countNum,
            quantity: countNum,
            unit_price: activeProduct.wholesale_price
          });
        }
      }
      return next;
    });
    showToast(`تمت إضافة ${countNum} سيري من ${activeProduct.name} لجدول الفاتورة`, 'info');
  };

  const updateLine = (idx: number, patch: Partial<InvoiceDraftLine>): void => {
    setDraftLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  };

  const removeLine = (idx: number): void => {
    setDraftLines((prev) => prev.filter((_, i) => i !== idx));
  };

  const matchStockOnShortage = (): void => {
    setDraftLines((prev) =>
      prev
        .map((l) => ({ ...l, quantity: Math.min(l.quantity, l.stock_quantity) }))
        .filter((l) => l.quantity > 0)
    );
    showToast('تم تعديل الكميات حسب المتوفر في المخزون', 'info');
  };

  const draftSubtotal = draftLines.reduce((s, l) => s + Math.max(0, l.quantity) * Math.max(0, l.unit_price), 0);
  const draftDiscount = Math.max(0, Number(discountAmount) || 0);
  const draftTotal = Math.max(0, draftSubtotal - draftDiscount);
  const hasStockShortage = draftLines.some((l) => l.quantity > l.stock_quantity);

  const handleSubmitInvoice = async (status: 'proforma' | 'validated'): Promise<void> => {
    if (!user) return;
    const validLines = draftLines.filter((l) => l.quantity > 0);
    if (!validLines.length) {
      showToast('أضف منتجاً واحداً على الأقل لجدول الفاتورة أولاً', 'error');
      return;
    }
    try {
      const res = (await window.api.createWholesale({
        customer_id: customerId ? Number(customerId) : null,
        status,
        discount_amount: draftDiscount,
        notes: notes.trim() || undefined,
        created_by: user.id,
        items: validLines.map((l) => ({
          product_id: l.product_id,
          variant_id: l.variant_id,
          series_count: l.series_count,
          quantity: Math.max(1, Number(l.quantity) || 1),
          unit_price: Math.max(0, Number(l.unit_price) || 0)
        }))
      })) as { id: number; invoice_number: string };
      setDraftLines([]);
      setDiscountAmount('0');
      setNotes('');
      bumpRefresh();
      showToast(
        status === 'proforma'
          ? `تم حفظ بروفورما VIP رقم ${res.invoice_number}`
          : `تم اعتماد فاتورة الجملة ${res.invoice_number} وخصم المخزون`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل إنشاء الفاتورة', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="glass-panel rounded-2xl p-4 space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold">منشئ فواتير الجملة وبروفورما VIP</h2>
            <p style={{ color: 'var(--p-muted)' }}>
              اختر منتوجات متعددة أو سيريات كاملة، وحدد الكميات وأسعار الوحدة بحرية قبل الحفظ أو الاعتماد
            </p>
          </div>
          <FileText className="w-5 h-5" style={{ color: 'var(--p-gold)' }} />
        </div>

        {/* Customer + Discount + Notes */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
              تاجر الجملة / العميل
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                className="neu-inset flex-1 min-w-[160px] rounded-xl px-3 py-2.5 outline-none"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
              >
                <option value="">تاجر / عميل جملة عام</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <QuickCustomerBar customerType="wholesale" onCreated={(id) => setCustomerId(id)} />
            </div>
          </div>

          <div>
            <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
              الخصم التجاري VIP (دج)
            </label>
            <input
              type="number"
              min="0"
              className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none tabular-nums"
              value={discountAmount}
              onChange={(e) => setDiscountAmount(e.target.value)}
            />
          </div>

          <div>
            <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
              ملاحظات / شروط الدفع والتسليم
            </label>
            <input
              className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
              placeholder="مثال: الدفع عند الاستلام أو تحويل بنكي"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        {/* Product & Variant Picker */}
        <div className="neu-card rounded-2xl p-3.5 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-6">
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                1) اختر المنتوج لإضافته للفاتورة
              </label>
              <select
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.model_code}) — سعر الجملة: {p.wholesale_price.toLocaleString('fr-DZ')} دج
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                عدد السيريات
              </label>
              <input
                type="number"
                min="1"
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none tabular-nums"
                value={seriesCount}
                onChange={(e) => setSeriesCount(e.target.value)}
              />
            </div>

            <div className="md:col-span-4">
              <button
                type="button"
                onClick={addFullSeries}
                className="btn-primary-lux w-full py-2.5 px-3 rounded-xl font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة السيري الكامل ({countNum}) للفاتورة</span>
              </button>
            </div>
          </div>

          {activeProduct && (
            <div className="space-y-1.5">
              <div className="font-bold" style={{ color: 'var(--p-muted)' }}>
                أو انقر لإضافة مقاس ولون محدد فقط من {activeProduct.name}:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeProduct.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => addSingleVariant(activeProduct, v, 1, 0)}
                    className="neu-btn px-2.5 py-1.5 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer tabular-nums"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/50"
                      style={{ backgroundColor: v.color_hex }}
                    />
                    <span>
                      + {v.color} / {v.size}
                    </span>
                    <span style={{ color: v.stock_quantity > 0 ? 'var(--p-success)' : 'var(--p-danger)' }}>
                      (متاح {v.stock_quantity})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Editable Invoice Items Table */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold">بنود الفاتورة الحالية ({draftLines.length} صنف)</h3>
            {hasStockShortage && (
              <button
                type="button"
                onClick={matchStockOnShortage}
                className="neu-btn px-3 py-1.5 rounded-xl font-bold cursor-pointer"
                style={{ color: 'var(--p-warn)' }}
              >
                ضبط الكميات حسب المتوفر في المخزون للاعتماد الفوري
              </button>
            )}
          </div>

          {draftLines.length === 0 ? (
            <div className="neu-inset rounded-xl p-5 text-center" style={{ color: 'var(--p-muted)' }}>
              جدول الفاتورة فارغ — أضف السيري الكامل أو انقر على المقاسات المطلوبة أعلاه لتخصيص الكميات والأسعار
            </div>
          ) : (
            <div className="neu-inset rounded-2xl p-2 overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead>
                  <tr className="border-b" style={{ color: 'var(--p-muted)', borderColor: 'var(--p-border)' }}>
                    <th className="py-2 px-2">المنتج والمقاس</th>
                    <th className="py-2 px-2">المتوفر</th>
                    <th className="py-2 px-2 w-32">الكمية</th>
                    <th className="py-2 px-2 w-36">سعر الوحدة (دج)</th>
                    <th className="py-2 px-2">المجموع الفرعي</th>
                    <th className="py-2 px-2">حذف</th>
                  </tr>
                </thead>
                <tbody>
                  {draftLines.map((line, idx) => {
                    const overStock = line.quantity > line.stock_quantity;
                    return (
                      <tr key={line.variant_id} className="border-b last:border-b-0" style={{ borderColor: 'var(--p-border)' }}>
                        <td className="py-2 px-2">
                          <div className="flex items-center gap-2">
                            <ProductThumb imagePath={line.image_path} name={line.product_name} sizeClass="w-8 h-8" />
                            <div>
                              <div className="font-bold">{line.product_name}</div>
                              <div style={{ color: 'var(--p-muted)' }}>
                                {line.color} / {line.size}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2 px-2 tabular-nums font-bold" style={{ color: overStock ? 'var(--p-danger)' : 'var(--p-success)' }}>
                          {line.stock_quantity}
                        </td>
                        <td className="py-2 px-2">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => updateLine(idx, { quantity: Math.max(1, line.quantity - 1) })}
                              className="neu-btn w-6 h-7 rounded-md font-bold cursor-pointer"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              min="1"
                              className="neu-inset w-14 rounded-lg px-2 py-1 text-center outline-none tabular-nums font-bold"
                              value={line.quantity}
                              onChange={(e) => updateLine(idx, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                            />
                            <button
                              type="button"
                              onClick={() => updateLine(idx, { quantity: line.quantity + 1 })}
                              className="neu-btn w-6 h-7 rounded-md font-bold cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min="0"
                            className="neu-inset w-28 rounded-lg px-2.5 py-1.5 outline-none tabular-nums font-bold"
                            value={line.unit_price}
                            onChange={(e) => updateLine(idx, { unit_price: Math.max(0, Number(e.target.value) || 0) })}
                          />
                        </td>
                        <td className="py-2 px-2 font-extrabold tabular-nums" style={{ color: 'var(--p-gold)' }}>
                          {(line.quantity * line.unit_price).toLocaleString('fr-DZ')} دج
                        </td>
                        <td className="py-2 px-2">
                          <button
                            type="button"
                            onClick={() => removeLine(idx)}
                            className="neu-btn p-1.5 rounded-lg cursor-pointer"
                            title="حذف البند"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Totals + Submit Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <span style={{ color: 'var(--p-muted)' }}>المجموع الخام: </span>
                <strong className="tabular-nums">{draftSubtotal.toLocaleString('fr-DZ')} دج</strong>
              </div>
              {draftDiscount > 0 && (
                <div>
                  <span style={{ color: 'var(--p-muted)' }}>الخصم: </span>
                  <strong className="tabular-nums" style={{ color: 'var(--p-warn)' }}>
                    -{draftDiscount.toLocaleString('fr-DZ')} دج
                  </strong>
                </div>
              )}
              <div className="text-sm">
                <span style={{ color: 'var(--p-muted)' }}>الصافي النهائي: </span>
                <strong className="text-base tabular-nums" style={{ color: 'var(--p-gold)' }}>
                  {draftTotal.toLocaleString('fr-DZ')} دج
                </strong>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {draftLines.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDraftLines([])}
                  className="neu-btn px-3 py-2.5 rounded-xl font-bold cursor-pointer"
                >
                  إفراغ الجدول
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleSubmitInvoice('proforma')}
                className="neu-btn px-4 py-2.5 rounded-xl font-bold cursor-pointer"
                style={{ color: 'var(--p-gold)' }}
              >
                حفظ كـ بروفورما VIP
              </button>
              <button
                type="button"
                onClick={() => void handleSubmitInvoice('validated')}
                className="btn-primary-lux px-4 py-2.5 rounded-xl font-bold cursor-pointer"
              >
                اعتماد نهائي وخصم المخزون
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Wholesale & Proforma History */}
      <div className="glass-panel rounded-2xl p-4 overflow-x-auto">
        <table className="w-full text-xs text-right">
          <thead>
            <tr className="border-b" style={{ color: 'var(--p-muted)', borderColor: 'var(--p-border)' }}>
              <th className="py-2">رقم الفاتورة</th>
              <th className="py-2">التاريخ</th>
              <th className="py-2">العميل</th>
              <th className="py-2">الإجمالي</th>
              <th className="py-2">المدفوع</th>
              <th className="py-2">الحالة</th>
              <th className="py-2">إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv) => (
              <tr key={inv.id} className="border-b" style={{ borderColor: 'var(--p-border)' }}>
                <td className="py-2.5 font-bold">{inv.invoice_number}</td>
                <td className="tabular-nums">{inv.invoice_date}</td>
                <td>{inv.customer_name || 'تاجر جملة'}</td>
                <td className="font-bold tabular-nums">{inv.total_amount.toLocaleString('fr-DZ')} دج</td>
                <td className="tabular-nums">{inv.amount_paid.toLocaleString('fr-DZ')} دج</td>
                <td>
                  <span
                    className="px-2.5 py-0.5 rounded-full font-bold"
                    style={{
                      background:
                        inv.status === 'validated'
                          ? 'var(--p-success-soft)'
                          : inv.status === 'cancelled'
                            ? 'var(--p-danger-soft)'
                            : 'var(--p-warn-soft)',
                      color:
                        inv.status === 'validated'
                          ? 'var(--p-success)'
                          : inv.status === 'cancelled'
                            ? 'var(--p-danger)'
                            : 'var(--p-warn)'
                    }}
                  >
                    {inv.status === 'validated' ? 'معتمدة' : inv.status === 'cancelled' ? 'ملغاة' : 'بروفورما'}
                  </span>
                </td>
                <td className="py-2 flex items-center gap-1.5">
                  {inv.status === 'proforma' && (
                    <button
                      onClick={() =>
                        void window.api
                          .validateWholesale(inv.id, user?.id ?? 1)
                          .then(() => {
                            bumpRefresh();
                            showToast('تم اعتماد الفاتورة وخصم المخزون', 'success');
                          })
                          .catch((err: unknown) =>
                            showToast(err instanceof Error ? err.message : 'تعذر اعتماد الفاتورة', 'error')
                          )
                      }
                      className="neu-btn p-1.5 rounded-lg cursor-pointer"
                      title="اعتماد"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--p-success)' }} />
                    </button>
                  )}
                  {inv.status === 'validated' && inv.amount_paid < inv.total_amount && (
                    <button
                      onClick={() =>
                        void window.api
                          .payWholesale(inv.id, inv.total_amount - inv.amount_paid, 'cash', user?.id ?? 1, shift?.id)
                          .then(() => {
                            bumpRefresh();
                            showToast('تم تسديد المتبقي من الفاتورة', 'success');
                          })
                      }
                      className="neu-btn px-2 py-1 rounded-lg font-bold cursor-pointer"
                    >
                      تحصيل الكل
                    </button>
                  )}
                  {inv.status !== 'cancelled' && (
                    <button
                      onClick={() =>
                        void window.api.cancelWholesale(inv.id, user?.id ?? 1).then(() => {
                          bumpRefresh();
                          showToast('تم إلغاء الفاتورة واسترجاع المخزون', 'info');
                        })
                      }
                      className="neu-btn p-1.5 rounded-lg cursor-pointer"
                      title="إلغاء"
                    >
                      <XCircle className="w-3.5 h-3.5" style={{ color: 'var(--p-danger)' }} />
                    </button>
                  )}
                  <button
                    onClick={() =>
                      setPreviewInv({
                        id: inv.id,
                        invoice_number: inv.invoice_number,
                        status: inv.status
                      })
                    }
                    className="neu-btn px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 cursor-pointer"
                    style={{ color: 'var(--p-gold)' }}
                    title="معاينة وطباعة فاتورة VIP A4 / PDF"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>{inv.status === 'proforma' ? 'بروفورما VIP' : 'فاتورة VIP'}</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <DocumentPreviewModal
        docId={previewInv?.id ?? null}
        title={
          previewInv?.status === 'proforma'
            ? `معاينة فاتورة بروفورما VIP — ${previewInv.invoice_number}`
            : `معاينة فاتورة الجملة VIP — ${previewInv?.invoice_number ?? ''}`
        }
        subtitle="مقاس A4 بالعلامة المائية من الإعدادات وخط Cairo جاهز للطباعة أو التصدير PDF"
        loadHtml={(id) => window.api.getWholesaleHtml(id) as Promise<string>}
        printDoc={(id) => window.api.printWholesale(id)}
        exportPdf={(id) =>
          window.api.exportWholesalePdf(id) as Promise<{ saved: boolean; filePath?: string }>
        }
        onClose={() => setPreviewInv(null)}
        onToast={showToast}
      />
    </div>
  );
}
