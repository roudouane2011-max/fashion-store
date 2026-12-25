import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Crown,
  MapPin,
  PackageCheck,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Truck
} from 'lucide-react';
import {
  ALGERIA_WILAYAS,
  DELIVERY_CARRIERS,
  ORDER_SOURCES,
  getWilayaTariff
} from '../data/algeriaWilayas';
import { BordereauPreviewModal } from '../components/BordereauPreviewModal';
import { ProductThumb } from '../components/ProductPhoto';
import { useAppStore } from '../stores/useAppStore';

type OrderStatus = 'new' | 'preparing' | 'shipped' | 'delivered' | 'returned' | 'canceled';

interface OrderItemRow {
  variant_id: number;
  product_name: string;
  image_path?: string | null;
  size: string;
  color: string;
  quantity: number;
  unit_price: number;
}

interface OrderRow {
  id: number;
  order_number: string;
  status: OrderStatus;
  customer_name: string;
  customer_phone: string;
  wilaya: string;
  commune: string;
  address?: string | null;
  delivery_company: string;
  delivery_type?: 'home' | 'desk';
  tracking_code?: string | null;
  source?: string;
  shipping_fee: number;
  shipping_paid_by?: 'customer' | 'store';
  discount_amount?: number;
  subtotal: number;
  total_amount: number;
  stock_reserved: number;
  notes?: string | null;
  items: OrderItemRow[];
}

interface OrderStats {
  total_count: number;
  pending_count: number;
  shipped_count: number;
  shipped_cod_total: number;
  delivered_count: number;
  delivered_total: number;
  returned_count: number;
  canceled_count: number;
  return_rate: number;
  by_status: Record<string, { count: number; amount: number }>;
}

interface ProductVariantPick {
  id: number;
  size: string;
  color: string;
  color_hex: string;
  stock_quantity: number;
}

interface ProductPick {
  id: number;
  model_code: string;
  name: string;
  retail_price: number;
  image_path?: string | null;
  variants: ProductVariantPick[];
}

interface DraftLine {
  variant_id: number;
  product_name: string;
  image_path?: string | null;
  color: string;
  size: string;
  unit_price: number;
  quantity: number;
  max_stock: number;
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'جديد',
  preparing: 'قيد التحضير',
  shipped: 'مشحون',
  delivered: 'تم التسليم',
  returned: 'روتور',
  canceled: 'ملغى'
};

const NEXT_STAGE: Partial<Record<OrderStatus, { next: OrderStatus; label: string }>> = {
  new: { next: 'preparing', label: 'بدء التحضير' },
  preparing: { next: 'shipped', label: 'تأكيد الشحن' },
  shipped: { next: 'delivered', label: 'تم التسليم' }
};

export function OrdersScreen(): React.ReactElement {
  const { user, refreshTick, bumpRefresh, setActiveTab, showToast } = useAppStore();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [stats, setStats] = useState<OrderStats | null>(null);
  const [products, setProducts] = useState<ProductPick[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [search, setSearch] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [trackingDrafts, setTrackingDrafts] = useState<Record<number, string>>({});
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [previewOrder, setPreviewOrder] = useState<{ id: number; order_number: string } | null>(null);

  const [form, setForm] = useState({
    customer_name: '',
    customer_phone: '',
    wilaya: ALGERIA_WILAYAS[15],
    commune: '',
    address: '',
    delivery_company: DELIVERY_CARRIERS[0],
    delivery_type: 'home' as 'home' | 'desk',
    source: 'instagram',
    shipping_fee: String(getWilayaTariff(ALGERIA_WILAYAS[15], 'home')),
    shipping_paid_by: 'customer' as 'customer' | 'store',
    discount_amount: '0',
    tracking_code: '',
    notes: ''
  });
  const [draftItems, setDraftItems] = useState<DraftLine[]>([]);

  const load = async (): Promise<void> => {
    const [ords, st, prods] = await Promise.all([
      window.api.listOrders(),
      window.api.getOrderStats(),
      window.api.listProducts()
    ]);
    setOrders(ords as OrderRow[]);
    setStats(st as OrderStats);
    const typedProds = prods as ProductPick[];
    setProducts(typedProds);
    if (typedProds.length > 0) {
      setSelectedProductId((cur) => cur || String(typedProds[0].id));
    }
  };

  useEffect(() => {
    void load();
  }, [refreshTick]);

  const activePickerProduct = useMemo(
    () => products.find((p) => String(p.id) === selectedProductId) ?? products[0] ?? null,
    [products, selectedProductId]
  );

  const handleWilayaOrTypeChange = (wilaya: string, delivery_type: 'home' | 'desk'): void => {
    setForm((f) => ({
      ...f,
      wilaya,
      delivery_type,
      shipping_fee: String(getWilayaTariff(wilaya, delivery_type))
    }));
  };

  const addVariantToDraft = (prod: ProductPick, v: ProductVariantPick): void => {
    if (v.stock_quantity <= 0) {
      showToast('نفدت الكمية من هذا المقاس في المخزون', 'error');
      return;
    }
    const existing = draftItems.find((d) => d.variant_id === v.id);
    if (existing && existing.quantity >= v.stock_quantity) {
      showToast('لا توجد كمية إضافية متوفرة لهذا المقاس', 'error');
      return;
    }
    setDraftItems((prev) => {
      const idx = prev.findIndex((d) => d.variant_id === v.id);
      if (idx >= 0) {
        return prev.map((d, i) => (i === idx && d.quantity < v.stock_quantity ? { ...d, quantity: d.quantity + 1 } : d));
      }
      return [
        ...prev,
        {
          variant_id: v.id,
          product_name: prod.name,
          image_path: prod.image_path,
          color: v.color,
          size: v.size,
          unit_price: prod.retail_price,
          quantity: 1,
          max_stock: v.stock_quantity
        }
      ];
    });
  };

  const updateDraftQty = (idx: number, delta: number): void => {
    const item = draftItems[idx];
    if (!item) return;
    if (delta > 0 && item.quantity >= item.max_stock) {
      showToast('وصلت للحد الأقصى المتاح في المخزون', 'error');
      return;
    }
    setDraftItems((prev) =>
      prev
        .map((d, i) => (i === idx ? { ...d, quantity: d.quantity + delta } : d))
        .filter((d) => d.quantity > 0)
    );
  };

  const draftSubtotal = draftItems.reduce((s, i) => s + i.unit_price * i.quantity, 0);
  const draftDiscount = Math.max(0, Number(form.discount_amount) || 0);
  const draftShipping = form.shipping_paid_by === 'store' ? 0 : Math.max(0, Number(form.shipping_fee) || 0);
  const draftTotal = draftItems.length > 0 ? Math.max(0, draftSubtotal - draftDiscount) + draftShipping : 0;

  const handleCreate = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (draftItems.length === 0) {
      showToast('يرجى الضغط على مقاس/لون واحد على الأقل لإضافته للطلبية', 'error');
      return;
    }

    try {
      const res = (await window.api.createOrder({
        customer_name: form.customer_name,
        customer_phone: form.customer_phone,
        wilaya: form.wilaya,
        commune: form.commune || 'وسط المدينة',
        address: form.address,
        delivery_company: form.delivery_company,
        delivery_type: form.delivery_type,
        source: form.source,
        tracking_code: form.tracking_code,
        shipping_fee: Number(form.shipping_fee) || 0,
        shipping_paid_by: form.shipping_paid_by,
        discount_amount: draftDiscount,
        notes: form.notes,
        items: draftItems.map((i) => ({
          variant_id: i.variant_id,
          quantity: i.quantity,
          unit_price: i.unit_price
        }))
      })) as { order_number: string };
      setShowNew(false);
      setDraftItems([]);
      setForm((f) => ({
        ...f,
        customer_name: '',
        customer_phone: '',
        commune: '',
        address: '',
        tracking_code: '',
        notes: '',
        discount_amount: '0'
      }));
      bumpRefresh();
      showToast(`تم تسجيل الطلبية ${res.order_number} وحجز القطع من المخزون`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إنشاء الطلبية', 'error');
    }
  };

  const changeStatus = async (id: number, status: OrderStatus): Promise<void> => {
    try {
      await window.api.updateOrderStatus(id, status, user?.id ?? 1);
      bumpRefresh();
      showToast(
        status === 'returned' || status === 'canceled'
          ? 'تم تحديث الحالة واسترجاع المقاسات تلقائياً إلى المخزون'
          : 'تم تحديث مرحلة الطلبية',
        'info'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تحديث الحالة', 'error');
    }
  };

  const saveTracking = async (o: OrderRow): Promise<void> => {
    const code = trackingDrafts[o.id] ?? o.tracking_code ?? '';
    await window.api.updateOrderTracking(o.id, code);
    bumpRefresh();
    showToast('تم حفظ كود التتبع', 'success');
  };

  const copyWhatsAppConfirm = (o: OrderRow): void => {
    const itemsText = o.items.map((i) => `• ${i.product_name} (${i.color} / ${i.size}) ×${i.quantity}`).join('\n');
    const msg = `مرحباً ${o.customer_name}، تم تأكيد طلبيتكم رقم ${o.order_number} من متجر EL GOLEA FASHION:\n${itemsText}\nالولاية: ${o.wilaya} (${o.delivery_type === 'desk' ? 'مكتب التوصيل' : 'توصيل للمنزل'} - ${o.delivery_company})\nالمبلغ الإجمالي عند الاستلام: ${o.total_amount.toLocaleString('fr-DZ')} دج.${o.tracking_code ? `\nكود التتبع: ${o.tracking_code}` : ''}`;
    void navigator.clipboard.writeText(msg);
    showToast('تم نسخ رسالة تأكيد الزبون للواتساب/الرسائل', 'success');
  };

  const visibleOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.order_number.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.customer_phone.toLowerCase().includes(q) ||
        o.wilaya.toLowerCase().includes(q) ||
        (o.tracking_code || '').toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, search]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Truck className="w-5 h-5" style={{ color: 'var(--p-primary-light)' }} />
          <div>
            <h2 className="text-base font-extrabold">طلبيات الأونلاين والتوصيل (58 ولاية)</h2>
            <p className="text-xs" style={{ color: 'var(--p-muted)' }}>
              تعريفة 58 ولاية تلقائية (منزل / Stop Desk)، سلة متعددة السلع، وطباعة البوليصة بالباركود
            </p>
          </div>
        </div>
        <button
          onClick={() => setShowNew((s) => !s)}
          className="btn-primary-lux px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4 elgolea-icon" />
          <span>{showNew ? 'إغلاق النموذج' : 'طلبية أونلاين جديدة'}</span>
        </button>
      </div>

      {/* COD KPI Cards */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="glass-panel rounded-2xl p-3.5 space-y-1">
            <div style={{ color: 'var(--p-muted)' }}>قيد الانتظار والتجهيز</div>
            <div className="text-lg font-extrabold tabular-nums" style={{ color: 'var(--p-primary-light)' }}>
              {stats.pending_count} طلبية
            </div>
          </div>
          <div className="glass-panel rounded-2xl p-3.5 space-y-1">
            <div style={{ color: 'var(--p-muted)' }}>مشحون في الطريق (COD متوقع)</div>
            <div className="text-lg font-extrabold tabular-nums" style={{ color: 'var(--p-gold)' }}>
              {stats.shipped_cod_total.toLocaleString('fr-DZ')} دج
            </div>
            <div style={{ color: 'var(--p-muted)' }}>{stats.shipped_count} طرد قيد التوصيل</div>
          </div>
          <div className="glass-panel rounded-2xl p-3.5 space-y-1">
            <div style={{ color: 'var(--p-muted)' }}>تم التسليم والتحصيل</div>
            <div className="text-lg font-extrabold tabular-nums" style={{ color: 'var(--p-success)' }}>
              {stats.delivered_total.toLocaleString('fr-DZ')} دج
            </div>
            <div style={{ color: 'var(--p-muted)' }}>{stats.delivered_count} طلبية ناجحة</div>
          </div>
          <div className="glass-panel rounded-2xl p-3.5 space-y-1">
            <div style={{ color: 'var(--p-muted)' }}>الروتور والملغى</div>
            <div className="text-lg font-extrabold tabular-nums" style={{ color: 'var(--p-danger)' }}>
              {stats.returned_count + stats.canceled_count} طلبية
            </div>
            <div style={{ color: 'var(--p-muted)' }}>نسبة الروتور: {stats.return_rate}%</div>
          </div>
        </div>
      )}

      {/* Multi-item Order Creation Form */}
      {showNew && (
        <form onSubmit={handleCreate} className="glass-panel rounded-2xl p-4 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                اسم الزبون الكامل
              </label>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                placeholder="مثال: سارة منصوري"
                value={form.customer_name}
                onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                رقم الهاتف للتواصل
              </label>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none tabular-nums"
                placeholder="0550 00 00 00"
                value={form.customer_phone}
                onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                مصدر الطلبية (القناة)
              </label>
              <select
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value })}
              >
                {ORDER_SOURCES.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                شركة التوصيل
              </label>
              <select
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                value={form.delivery_company}
                onChange={(e) => setForm({ ...form, delivery_company: e.target.value })}
              >
                {DELIVERY_CARRIERS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                الولاية (58 ولاية)
              </label>
              <select
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                value={form.wilaya}
                onChange={(e) => handleWilayaOrTypeChange(e.target.value, form.delivery_type)}
              >
                {ALGERIA_WILAYAS.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                طريقة التوصيل (تُحدّث السعر تلقائياً)
              </label>
              <div className="neu-inset rounded-xl p-1 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleWilayaOrTypeChange(form.wilaya, 'home')}
                  className={`flex-1 py-1.5 rounded-lg font-bold cursor-pointer ${
                    form.delivery_type === 'home' ? 'btn-primary-lux' : ''
                  }`}
                >
                  للمنزل
                </button>
                <button
                  type="button"
                  onClick={() => handleWilayaOrTypeChange(form.wilaya, 'desk')}
                  className={`flex-1 py-1.5 rounded-lg font-bold cursor-pointer ${
                    form.delivery_type === 'desk' ? 'btn-primary-lux' : ''
                  }`}
                >
                  مكتب Stop Desk
                </button>
              </div>
            </div>

            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                البلدية / الدائرة
              </label>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                placeholder="مثال: باب الزوار"
                value={form.commune}
                onChange={(e) => setForm({ ...form, commune: e.target.value })}
              />
            </div>

            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                العنوان التفصيلي (اختياري)
              </label>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                placeholder="الحي / الشارع / نقطة دالة"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
          </div>

          {/* 2-Step Multi-Item Picker */}
          <div className="neu-card rounded-2xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-extrabold text-sm">إضافة السلع والمقاسات إلى الطلبية (يمكنك إضافة عدة قطع)</div>
              <button
                type="button"
                onClick={() => setActiveTab('inventory')}
                className="neu-btn px-3 py-1 rounded-lg font-bold cursor-pointer"
                style={{ color: 'var(--p-primary-light)' }}
              >
                + تسجيل سلعة جديدة غير موجودة في المخزون
              </button>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[230px]">
                <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                  1) اختر الموديل / السلعة
                </label>
                <select
                  className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.model_code}) — {p.retail_price.toLocaleString('fr-DZ')} دج
                    </option>
                  ))}
                </select>
              </div>
              {activePickerProduct && (
                <div className="flex items-center gap-2 neu-inset rounded-xl px-3 py-2">
                  <ProductThumb
                    imagePath={activePickerProduct.image_path}
                    name={activePickerProduct.name}
                    sizeClass="w-9 h-9"
                  />
                  <div>
                    <div className="font-bold">{activePickerProduct.name}</div>
                    <div style={{ color: 'var(--p-gold)' }} className="font-bold tabular-nums">
                      {activePickerProduct.retail_price.toLocaleString('fr-DZ')} دج
                    </div>
                  </div>
                </div>
              )}
            </div>

            {activePickerProduct && (
              <div className="space-y-1.5">
                <div className="font-bold" style={{ color: 'var(--p-muted)' }}>
                  2) انقر على المقاس واللون لإضافته مباشرة لسلة الطلبية:
                </div>
                <div className="flex flex-wrap gap-2">
                  {activePickerProduct.variants.map((v) => {
                    const out = v.stock_quantity <= 0;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        disabled={out}
                        onClick={() => addVariantToDraft(activePickerProduct, v)}
                        className="neu-btn px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/50"
                          style={{ backgroundColor: v.color_hex }}
                        />
                        <span>
                          {v.color} / {v.size}
                        </span>
                        <span className="tabular-nums" style={{ color: out ? 'var(--p-danger)' : 'var(--p-success)' }}>
                          ({v.stock_quantity})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {draftItems.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
                {draftItems.map((item, idx) => (
                  <div key={item.variant_id} className="neu-inset rounded-xl p-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <ProductThumb imagePath={item.image_path} name={item.product_name} sizeClass="w-9 h-9" />
                      <div className="min-w-0">
                        <div className="font-bold truncate">{item.product_name}</div>
                        <div style={{ color: 'var(--p-muted)' }}>
                          {item.color}/{item.size} • {(item.unit_price * item.quantity).toLocaleString('fr-DZ')} دج
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateDraftQty(idx, -1)}
                        className="neu-btn w-6 h-6 rounded-md font-bold cursor-pointer"
                      >
                        -
                      </button>
                      <strong className="w-5 text-center tabular-nums">{item.quantity}</strong>
                      <button
                        type="button"
                        onClick={() => updateDraftQty(idx, 1)}
                        className="neu-btn w-6 h-6 rounded-md font-bold cursor-pointer"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraftItems((p) => p.filter((_, i) => i !== idx))}
                        className="neu-btn p-1.5 rounded-lg cursor-pointer"
                        title="حذف الصنف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="neu-inset rounded-xl p-3 text-center" style={{ color: 'var(--p-muted)' }}>
                لم تُضف أي قطعة بعد — انقر على أحد أزرار اللون والمقاس أعلاه لإضافة قطعة أو عدة قطع للطلبية
              </div>
            )}
          </div>

          {/* Pricing & Tracking Bar with Explicit Labels */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                سعر التوصيل (دج)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none tabular-nums"
                  value={form.shipping_fee}
                  onChange={(e) => setForm({ ...form, shipping_fee: e.target.value })}
                />
                <label className="flex items-center gap-1 whitespace-nowrap font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.shipping_paid_by === 'store'}
                    onChange={(e) => setForm({ ...form, shipping_paid_by: e.target.checked ? 'store' : 'customer' })}
                  />
                  <span>مجاني</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                خصم للزبون (دج)
              </label>
              <input
                type="number"
                min="0"
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none tabular-nums"
                value={form.discount_amount}
                onChange={(e) => setForm({ ...form, discount_amount: e.target.value })}
              />
            </div>

            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                كود التتبع Tracking (اختياري)
              </label>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none tabular-nums"
                placeholder="مثال: YAL-882910"
                value={form.tracking_code}
                onChange={(e) => setForm({ ...form, tracking_code: e.target.value })}
              />
            </div>

            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                ملاحظات التوصيل
              </label>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                placeholder="مثال: الاتصال قبل التوصيل"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>

            <button type="submit" className="btn-primary-lux py-2.5 px-4 rounded-xl font-bold cursor-pointer">
              تسجيل الطلبية ({draftTotal.toLocaleString('fr-DZ')} دج)
            </button>
          </div>
        </form>
      )}

      {/* Stage Filter & Search */}
      <div className="glass-panel rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'new', 'preparing', 'shipped', 'delivered', 'returned', 'canceled'] as const).map((st) => {
            const count = st === 'all' ? stats?.total_count ?? orders.length : stats?.by_status?.[st]?.count ?? 0;
            return (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer flex items-center gap-1.5 ${
                  statusFilter === st ? 'btn-primary-lux' : 'neu-btn'
                }`}
              >
                <span>{st === 'all' ? 'الكل' : STATUS_LABELS[st]}</span>
                <span className="opacity-75 tabular-nums">({count})</span>
              </button>
            );
          })}
        </div>
        <div className="relative min-w-[230px]">
          <Search className="w-3.5 h-3.5 absolute right-3 top-2.5" style={{ color: 'var(--p-muted)' }} />
          <input
            className="neu-inset w-full rounded-xl pr-8 pl-3 py-2 outline-none"
            placeholder="ابحث بالرقم، الزبون، الهاتف، أو كود التتبع..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Orders List */}
      <div className="space-y-3">
        {visibleOrders.map((o) => {
          const nextStep = NEXT_STAGE[o.status];
          return (
            <div key={o.id} className="glass-panel rounded-2xl p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm">{o.order_number}</strong>
                    <span className="font-bold">{o.customer_name}</span>
                    <span className="neu-inset px-2 py-0.5 rounded-lg flex items-center gap-1 tabular-nums">
                      <Phone className="w-3 h-3" />
                      {o.customer_phone}
                    </span>
                    <span className="neu-inset px-2 py-0.5 rounded-lg flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {o.wilaya} — {o.commune}
                    </span>
                    <span
                      className="px-2 py-0.5 rounded-lg font-bold"
                      style={{ background: 'var(--p-primary-soft)', color: 'var(--p-primary-light)' }}
                    >
                      {o.delivery_company} • {o.delivery_type === 'desk' ? 'Stop Desk' : 'للمنزل'}
                    </span>
                  </div>

                  {/* Items with thumbnails */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {o.items.map((item, idx) => (
                      <div key={idx} className="neu-card rounded-xl px-2.5 py-1.5 flex items-center gap-2">
                        <ProductThumb imagePath={item.image_path} name={item.product_name} sizeClass="w-8 h-8" />
                        <span>
                          <b>{item.product_name}</b> [{item.color}/{item.size}] ×{item.quantity}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="text-left space-y-1">
                  <div className="text-base font-extrabold tabular-nums" style={{ color: 'var(--p-gold)' }}>
                    {o.total_amount.toLocaleString('fr-DZ')} دج
                  </div>
                  <div style={{ color: 'var(--p-muted)' }}>
                    {o.shipping_paid_by === 'store'
                      ? 'توصيل مجاني'
                      : `التوصيل: ${o.shipping_fee.toLocaleString('fr-DZ')} دج`}
                  </div>
                  <span
                    className="inline-block px-2.5 py-1 rounded-full font-bold"
                    style={{
                      background:
                        o.status === 'delivered'
                          ? 'var(--p-success-soft)'
                          : o.status === 'returned' || o.status === 'canceled'
                            ? 'var(--p-danger-soft)'
                            : 'var(--p-warn-soft)',
                      color:
                        o.status === 'delivered'
                          ? 'var(--p-success)'
                          : o.status === 'returned' || o.status === 'canceled'
                            ? 'var(--p-danger)'
                            : 'var(--p-warn)'
                    }}
                  >
                    {STATUS_LABELS[o.status]} {o.stock_reserved === 1 ? '• محجوز' : '• مسترجع'}
                  </span>
                </div>
              </div>

              {/* Action Bar */}
              <div
                className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t"
                style={{ borderColor: 'var(--p-border)' }}
              >
                <div className="flex items-center gap-1.5">
                  <input
                    className="neu-inset rounded-xl px-2.5 py-1.5 outline-none w-40 tabular-nums"
                    placeholder="كود التتبع (Tracking)"
                    value={trackingDrafts[o.id] ?? o.tracking_code ?? ''}
                    onChange={(e) => setTrackingDrafts((d) => ({ ...d, [o.id]: e.target.value }))}
                  />
                  <button
                    type="button"
                    onClick={() => void saveTracking(o)}
                    className="neu-btn px-2.5 py-1.5 rounded-xl font-bold cursor-pointer"
                  >
                    حفظ الكود
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {nextStep && (
                    <button
                      type="button"
                      onClick={() => void changeStatus(o.id, nextStep.next)}
                      className="btn-primary-lux px-3 py-1.5 rounded-xl font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {nextStep.next === 'delivered' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <PackageCheck className="w-3.5 h-3.5" />
                      )}
                      <span>{nextStep.label}</span>
                    </button>
                  )}
                  {o.status === 'shipped' && (
                    <button
                      type="button"
                      onClick={() => void changeStatus(o.id, 'returned')}
                      className="neu-btn px-2.5 py-1.5 rounded-xl font-bold flex items-center gap-1 cursor-pointer"
                      style={{ color: 'var(--p-danger)' }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>روتور</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPreviewOrder({ id: o.id, order_number: o.order_number })}
                    className="neu-btn px-2.5 py-1.5 rounded-xl font-bold flex items-center gap-1 cursor-pointer"
                    style={{ color: 'var(--p-gold)' }}
                    title="معاينة وطباعة بوليصة VIP (A5 / PDF)"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>بوليصة VIP</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => copyWhatsAppConfirm(o)}
                    className="neu-btn px-2.5 py-1.5 rounded-xl font-bold flex items-center gap-1 cursor-pointer"
                    title="نسخ رسالة تأكيد واتساب"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>رسالة تأكيد</span>
                  </button>
                  <select
                    className="neu-inset rounded-xl px-2.5 py-1.5 outline-none"
                    value={o.status}
                    onChange={(e) => void changeStatus(o.id, e.target.value as OrderStatus)}
                  >
                    {Object.entries(STATUS_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          );
        })}

        {visibleOrders.length === 0 && (
          <div className="glass-panel rounded-2xl p-8 text-center text-xs" style={{ color: 'var(--p-muted)' }}>
            لا توجد طلبيات مطابقة للفلتر أو البحث الحالي
          </div>
        )}
      </div>
      <BordereauPreviewModal
        orderId={previewOrder?.id ?? null}
        orderNumber={previewOrder?.order_number ?? ''}
        onClose={() => setPreviewOrder(null)}
        onToast={showToast}
      />
    </div>
  );
}
