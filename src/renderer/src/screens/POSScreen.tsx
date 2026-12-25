import React, { useEffect, useMemo, useRef, useState } from 'react';
import { History, PauseCircle, Printer, RefreshCw, Search, Trash2 } from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';
import {
  ImageLightboxModal,
  ImageStyleSwitcher,
  ProductStyledVisual,
  ProductThumb
} from '../components/ProductPhoto';
import { QuickCustomerBar } from '../components/QuickCustomerBar';
import { SalesHistoryModal } from '../components/SalesHistoryModal';

interface Variant {
  id: number;
  size: string;
  color: string;
  color_hex: string;
  sku: string;
  barcode: string;
  stock_quantity: number;
}

interface ProductItem {
  id: number;
  model_code: string;
  name: string;
  category: string;
  retail_price: number;
  wholesale_price: number;
  image_path?: string | null;
  total_stock: number;
  variants: Variant[];
}

interface CartLine {
  variant_id: number;
  product_name: string;
  image_path?: string | null;
  label: string;
  unit_price: number;
  quantity: number;
  max_stock: number;
}

interface HeldCart {
  id: number;
  time: string;
  customerId: string;
  discount: string;
  items: CartLine[];
}

const HELD_KEY = 'elgolea_v2_held_carts';

export function POSScreen(): React.ReactElement {
  const { user, shift, imageStyle, setImageStyle, refreshTick, bumpRefresh, showToast } = useAppStore();
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [customers, setCustomers] = useState<Array<{ id: number; name: string; phone: string }>>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [zoomProduct, setZoomProduct] = useState<ProductItem | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [saleMode, setSaleMode] = useState<'retail' | 'exchange'>('retail');
  const [payMethod, setPayMethod] = useState<'cash' | 'cib' | 'edahabia' | 'credit' | 'mixed'>('cash');
  const [mixedCash, setMixedCash] = useState<string>('0');
  const [customerId, setCustomerId] = useState<string>('');
  const [discount, setDiscount] = useState<string>('0');
  const [amountPaid, setAmountPaid] = useState<string>('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(HELD_KEY) || '[]') as HeldCart[];
    } catch {
      return [];
    }
  });
  const searchInputRef = useRef<HTMLInputElement>(null);

  const persistHeld = (next: HeldCart[]): void => {
    setHeldCarts(next);
    localStorage.setItem(HELD_KEY, JSON.stringify(next));
  };

  const loadData = async (): Promise<void> => {
    const [prods, custs] = await Promise.all([
      window.api.listProducts({ search, category }),
      window.api.listCustomers()
    ]);
    const typed = prods as ProductItem[];
    setProducts(typed);
    setCustomers(custs as Array<{ id: number; name: string; phone: string }>);
    if (!selectedId && typed.length > 0) setSelectedId(typed[0].id);
  };

  useEffect(() => {
    void loadData();
  }, [search, category, refreshTick]);

  const categories = useMemo(
    () => ['all', ...Array.from(new Set(products.map((p) => p.category)))],
    [products]
  );

  const activeProduct = useMemo(
    () => products.find((p) => p.id === selectedId) ?? products[0] ?? null,
    [products, selectedId]
  );

  const matrix = useMemo(() => {
    if (!activeProduct) return { colors: [] as string[], sizes: [] as string[], map: new Map<string, Variant>() };
    const colors = Array.from(new Set(activeProduct.variants.map((v) => v.color)));
    const sizes = Array.from(new Set(activeProduct.variants.map((v) => v.size)));
    const map = new Map<string, Variant>();
    for (const v of activeProduct.variants) map.set(`${v.color}__${v.size}`, v);
    return { colors, sizes, map };
  }, [activeProduct]);

  const addVariantToCart = (prodName: string, retailPrice: number, v: Variant, imagePath?: string | null): void => {
    if (v.stock_quantity <= 0) {
      showToast('نفدت الكمية من هذا المقاس', 'error');
      return;
    }
    const existing = cart.find((c) => c.variant_id === v.id);
    if (existing && existing.quantity >= v.stock_quantity) {
      showToast('وصلت للحد الأقصى المتوفر في المخزون', 'error');
      return;
    }
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.variant_id === v.id);
      if (idx >= 0) {
        return prev.map((c, i) => (i === idx && c.quantity < v.stock_quantity ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [
        ...prev,
        {
          variant_id: v.id,
          product_name: prodName,
          image_path: imagePath ?? null,
          label: `${v.color} / ${v.size}`,
          unit_price: saleMode === 'exchange' ? 0 : retailPrice,
          quantity: 1,
          max_stock: v.stock_quantity
        }
      ];
    });
  };

  const handleBarcodeEnter = async (e: React.KeyboardEvent<HTMLInputElement>): Promise<void> => {
    if (e.key !== 'Enter' || !search.trim()) return;
    const hit = (await window.api.getVariantByBarcode(search.trim())) as
      | (Variant & { product_name: string; retail_price: number; image_path?: string | null })
      | null;
    if (hit) {
      addVariantToCart(hit.product_name, hit.retail_price, hit, hit.image_path);
      setSearch('');
    }
  };

  const handleHoldSale = (): void => {
    if (!cart.length) {
      showToast('السلة فارغة — لا يوجد ما يتم تعليقه', 'info');
      return;
    }
    const next: HeldCart[] = [
      { id: Date.now(), time: new Date().toTimeString().slice(0, 5), customerId, discount, items: cart },
      ...heldCarts
    ];
    persistHeld(next);
    setCart([]);
    setDiscount('0');
    setAmountPaid('');
    showToast('تم تعليق الفاتورة — يمكنك خدمة الزبون التالي', 'info');
  };

  const restoreHeld = (id: number): void => {
    const picked = heldCarts.find((h) => h.id === id);
    if (!picked) return;
    setCart(picked.items);
    setCustomerId(picked.customerId);
    setDiscount(picked.discount);
    persistHeld(heldCarts.filter((h) => h.id !== id));
    showToast('تم استرجاع الفاتورة المعلقة', 'success');
  };

  const subtotal = cart.reduce((s, i) => s + (saleMode === 'exchange' ? 0 : i.unit_price) * i.quantity, 0);
  const discountVal = Math.max(0, Number(discount) || 0);
  const total = Math.max(0, subtotal - discountVal);
  const paidVal = amountPaid === '' ? total : Math.max(0, Number(amountPaid) || 0);
  const change = Math.max(0, paidVal - total);

  const handleCompleteSale = async (shouldPrint: boolean): Promise<void> => {
    if (!cart.length || !user) return;
    const cashPart = Math.min(total, Math.max(0, Number(mixedCash) || 0));
    const cardPart = Math.max(0, total - cashPart);
    try {
      const res = (await window.api.createSale({
        customer_id: customerId ? Number(customerId) : null,
        shift_id: shift?.id ?? null,
        cashier_id: user.id,
        items: cart.map((c) => ({
          variant_id: c.variant_id,
          quantity: c.quantity,
          unit_price: saleMode === 'exchange' ? 0 : c.unit_price
        })),
        discount_amount: discountVal,
        amount_paid: payMethod === 'credit' ? 0 : payMethod === 'mixed' ? total : paidVal,
        payment_method: payMethod,
        sale_mode: saleMode,
        ...(payMethod === 'mixed'
          ? {
              payments: [
                { method: 'cash', amount: cashPart },
                { method: 'cib', amount: cardPart }
              ]
            }
          : {})
      })) as { id: number; sale_number: string };

      if (shouldPrint) {
        await window.api.printReceipt(res.id).catch(() => {});
      }
      setCart([]);
      setDiscount('0');
      setAmountPaid('');
      setMixedCash('0');
      bumpRefresh();
      showToast(`تم تسجيل الفاتورة ${res.sale_number} بنجاح`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إتمام العملية', 'error');
    }
  };

  useEffect(() => {
    const onPosKey = (e: KeyboardEvent): void => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (e.key === 'F3') {
        e.preventDefault();
        handleHoldSale();
      } else if (e.key === 'F4') {
        e.preventDefault();
        setShowHistory((s) => !s);
      } else if (e.key === 'F8') {
        e.preventDefault();
        void handleCompleteSale(false);
      } else if (e.key === 'F9') {
        e.preventDefault();
        void handleCompleteSale(true);
      } else if (e.key === 'F10') {
        e.preventDefault();
        setSaleMode((m) => (m === 'retail' ? 'exchange' : 'retail'));
      } else if (e.key === 'Escape') {
        setShowHistory(false);
        setZoomProduct(null);
      }
    };
    window.addEventListener('keydown', onPosKey);
    return () => window.removeEventListener('keydown', onPosKey);
  });

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <div className="xl:col-span-7 space-y-4">
        <div className="glass-panel rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex-1 min-w-[220px] relative">
              <Search className="w-4 h-4 absolute right-3 top-3" style={{ color: 'var(--p-muted)' }} />
              <input
                ref={searchInputRef}
                className="neu-inset w-full rounded-xl pr-9 pl-3 py-2.5 text-xs outline-none"
                placeholder="امسح الباركود + Enter أو اضغط F2 للبحث السريع..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleBarcodeEnter}
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-2 rounded-xl cursor-pointer ${
                    category === cat ? 'btn-primary-lux font-bold' : 'neu-btn font-semibold'
                  }`}
                >
                  {cat === 'all' ? 'الكل' : cat}
                </button>
              ))}
              <ImageStyleSwitcher value={imageStyle} onChange={setImageStyle} />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[340px] overflow-y-auto pl-1 pt-1">
            {products.map((p) => (
              <ProductStyledVisual
                key={p.id}
                product={p}
                styleMode={imageStyle}
                isSelected={activeProduct?.id === p.id}
                onSelect={() => setSelectedId(p.id)}
                onZoom={() => setZoomProduct(p)}
              />
            ))}
          </div>
        </div>

        {/* Size x Color Matrix */}
        <div className="glass-panel rounded-2xl p-4 space-y-3">
          {activeProduct ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <ProductThumb
                    imagePath={activeProduct.image_path}
                    name={activeProduct.name}
                    accentHex={activeProduct.variants[0]?.color_hex}
                    onClick={activeProduct.image_path ? () => setZoomProduct(activeProduct) : undefined}
                  />
                  <div>
                    <h2 className="text-sm font-extrabold">
                      {activeProduct.name} ({activeProduct.model_code})
                    </h2>
                    <p className="text-xs" style={{ color: 'var(--p-muted)' }}>
                      اضغط على أي خانة متوفرة لإضافتها مباشرة للفاتورة
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="neu-inset px-2.5 py-1 rounded-lg">
                    التجزئة:{' '}
                    <strong className="tabular-nums" style={{ color: 'var(--p-primary-light)' }}>
                      {activeProduct.retail_price.toLocaleString('fr-DZ')} دج
                    </strong>
                  </span>
                  <span className="neu-inset px-2.5 py-1 rounded-lg">
                    الجملة:{' '}
                    <strong className="tabular-nums" style={{ color: 'var(--p-gold)' }}>
                      {activeProduct.wholesale_price.toLocaleString('fr-DZ')} دج
                    </strong>
                  </span>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr style={{ color: 'var(--p-muted)' }}>
                      <th className="py-2 px-2 text-right">اللون / المقاس</th>
                      {matrix.sizes.map((s) => (
                        <th key={s} className="py-2 px-2 text-center">
                          {s}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {matrix.colors.map((color) => (
                      <tr key={color} className="border-t" style={{ borderColor: 'var(--p-border)' }}>
                        <td className="py-2 px-2 font-bold">{color}</td>
                        {matrix.sizes.map((size) => {
                          const v = matrix.map.get(`${color}__${size}`);
                          if (!v || v.stock_quantity <= 0) {
                            return (
                              <td key={size} className="p-1 text-center">
                                <span className="neu-inset block py-2 rounded-lg opacity-45" style={{ color: 'var(--p-muted)' }}>
                                  نفد
                                </span>
                              </td>
                            );
                          }
                          return (
                            <td key={size} className="p-1 text-center">
                              <button
                                onClick={() => addVariantToCart(activeProduct.name, activeProduct.retail_price, v, activeProduct.image_path)}
                                className="neu-btn w-full py-2 px-2 rounded-lg font-bold cursor-pointer tabular-nums"
                              >
                                {v.stock_quantity}{' '}
                                <span className="font-normal" style={{ color: 'var(--p-muted)' }}>
                                  قطعة
                                </span>
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="text-xs text-center py-8" style={{ color: 'var(--p-muted)' }}>
              لا توجد موديلات مطابقة للبحث
            </div>
          )}
        </div>
      </div>

      {/* Checkout Panel */}
      <div className="xl:col-span-5">
        <div className="glass-panel rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b" style={{ borderColor: 'var(--p-border)' }}>
            <h2 className="text-sm font-extrabold">فاتورة الكاشير</h2>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setShowHistory(true)}
                className="neu-btn px-2.5 py-1.5 rounded-xl font-bold flex items-center gap-1 cursor-pointer"
                title="فواتير اليوم والمرتجعات (F4)"
              >
                <History className="w-3.5 h-3.5" />
                <span>المبيعات/مرتجع</span>
              </button>
              <button
                type="button"
                onClick={handleHoldSale}
                className="neu-btn px-2.5 py-1.5 rounded-xl font-bold flex items-center gap-1 cursor-pointer"
                title="تعليق الفاتورة (F3)"
              >
                <PauseCircle className="w-3.5 h-3.5" />
                <span>تعليق</span>
              </button>
              <div className="neu-inset rounded-xl p-1 flex items-center gap-1">
                <button
                  onClick={() => setSaleMode('retail')}
                  className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${
                    saleMode === 'retail' ? 'btn-primary-lux' : ''
                  }`}
                >
                  بيع عادي
                </button>
                <button
                  onClick={() => setSaleMode('exchange')}
                  className={`px-2 py-1 rounded-lg font-bold cursor-pointer flex items-center gap-1 ${
                    saleMode === 'exchange' ? 'btn-primary-lux' : ''
                  }`}
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>تبديل مقاس</span>
                </button>
              </div>
            </div>
          </div>

          {heldCarts.length > 0 && (
            <div className="neu-inset rounded-xl p-2 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-bold" style={{ color: 'var(--p-gold)' }}>
                فواتير معلقة ({heldCarts.length}):
              </span>
              {heldCarts.map((h, i) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => restoreHeld(h.id)}
                  className="neu-btn px-2 py-1 rounded-lg font-bold cursor-pointer"
                >
                  #{i + 1} ({h.time} • {h.items.length} صنف)
                </button>
              ))}
            </div>
          )}

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                className="neu-inset flex-1 min-w-[160px] rounded-xl px-3 py-2 text-xs outline-none"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
              >
                <option value="">زبون عابر (بدون تسجيل)</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.phone ? `(${c.phone})` : ''}
                  </option>
                ))}
              </select>
              <QuickCustomerBar customerType="retail" onCreated={(id) => setCustomerId(id)} />
            </div>
          </div>

          <div className="space-y-2 max-h-[240px] overflow-y-auto">
            {cart.length === 0 ? (
              <div className="neu-inset rounded-xl p-6 text-center text-xs" style={{ color: 'var(--p-muted)' }}>
                السلة فارغة — امسح الباركود أو اختر من مصفوفة المقاسات
              </div>
            ) : (
              cart.map((item, idx) => (
                <div key={item.variant_id} className="neu-card rounded-xl p-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <ProductThumb imagePath={item.image_path} name={item.product_name} sizeClass="w-9 h-9" />
                    <div className="min-w-0">
                      <div className="font-bold truncate">{item.product_name}</div>
                      <div style={{ color: 'var(--p-muted)' }}>
                        {item.label} •{' '}
                        <span className="tabular-nums">
                          {(saleMode === 'exchange' ? 0 : item.unit_price).toLocaleString('fr-DZ')} دج
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() =>
                        setCart((p) =>
                          p
                            .map((x, i) => (i === idx ? { ...x, quantity: x.quantity - 1 } : x))
                            .filter((x) => x.quantity > 0)
                        )
                      }
                      className="neu-btn w-6 h-6 rounded-md font-bold cursor-pointer"
                    >
                      -
                    </button>
                    <strong className="w-5 text-center tabular-nums">{item.quantity}</strong>
                    <button
                      onClick={() =>
                        setCart((p) =>
                          p.map((x, i) =>
                            i === idx && x.quantity < x.max_stock ? { ...x, quantity: x.quantity + 1 } : x
                          )
                        )
                      }
                      className="neu-btn w-6 h-6 rounded-md font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="pt-3 border-t space-y-2.5 text-xs" style={{ borderColor: 'var(--p-border)' }}>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block mb-1" style={{ color: 'var(--p-muted)' }}>
                  الخصم (دج)
                </label>
                <input
                  type="number"
                  className="neu-inset w-full rounded-xl px-3 py-2 text-xs outline-none tabular-nums"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                />
              </div>
              <div>
                <label className="block mb-1" style={{ color: 'var(--p-muted)' }}>
                  المبلغ المستلم (دج)
                </label>
                <input
                  type="number"
                  placeholder={String(total)}
                  className="neu-inset w-full rounded-xl px-3 py-2 text-xs outline-none tabular-nums"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                />
              </div>
            </div>

            <div className="neu-inset rounded-xl px-3.5 py-2.5 flex justify-between items-center">
              <div>
                <div className="font-bold text-sm">الصافي للدفع</div>
                {change > 0 && (
                  <div className="text-xs" style={{ color: 'var(--p-success)' }}>
                    الباقي للزبون: <strong className="tabular-nums">{change.toLocaleString('fr-DZ')} دج</strong>
                  </div>
                )}
              </div>
              <strong className="text-lg font-extrabold tabular-nums" style={{ color: 'var(--p-gold)' }}>
                {total.toLocaleString('fr-DZ')} دج
              </strong>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {(
                [
                  ['cash', 'نقداً'],
                  ['cib', 'CIB'],
                  ['edahabia', 'الذهبية'],
                  ['mixed', 'مختلط'],
                  ['credit', 'كريدي']
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  onClick={() => setPayMethod(m)}
                  className={`py-2 rounded-xl cursor-pointer ${
                    payMethod === m ? 'btn-primary-lux font-bold' : 'neu-btn font-semibold'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {payMethod === 'mixed' && (
              <div className="neu-inset rounded-xl p-2.5 grid grid-cols-2 gap-2">
                <div>
                  <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                    الجزء النقدي (دج)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={total}
                    className="neu-card w-full rounded-lg px-2.5 py-1.5 outline-none tabular-nums"
                    value={mixedCash}
                    onChange={(e) => setMixedCash(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                    الجزء بالبطاقة CIB (دج)
                  </label>
                  <div className="neu-card rounded-lg px-2.5 py-1.5 font-bold tabular-nums">
                    {Math.max(0, total - Math.min(total, Math.max(0, Number(mixedCash) || 0))).toLocaleString('fr-DZ')} دج
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-4 gap-1.5 pt-1">
              <button
                onClick={() => void handleCompleteSale(true)}
                className="col-span-2 btn-primary-lux py-2.5 rounded-xl font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                title="تأكيد وطباعة (F9)"
              >
                <Printer className="w-4 h-4 elgolea-icon" />
                <span>تأكيد وطباعة (F9)</span>
              </button>
              <button
                onClick={() => void handleCompleteSale(false)}
                className="neu-btn py-2.5 rounded-xl font-bold cursor-pointer"
                title="حفظ سريع بدون طباعة (F8)"
              >
                حفظ (F8)
              </button>
              <button
                onClick={() => setCart([])}
                className="neu-btn py-2.5 rounded-xl font-semibold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>إفراغ</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      <ImageLightboxModal product={zoomProduct} onClose={() => setZoomProduct(null)} />
      <SalesHistoryModal open={showHistory} onClose={() => setShowHistory(false)} />
    </div>
  );
}
