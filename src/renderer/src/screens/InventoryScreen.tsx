import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Barcode,
  BookmarkPlus,
  Camera,
  Download,
  History,
  ImagePlus,
  Layers,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  Wand2,
  X
} from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';
import { ImageLightboxModal, ProductThumb } from '../components/ProductPhoto';
import { StudioWhiteModal } from '../components/StudioWhiteModal';
import { getProductImageUrl } from '../utils/media';

interface ProductTemplateItem {
  id: number;
  name: string;
  category: string;
  gender: string;
  default_sizes: string;
  default_colors: string;
  default_retail: number;
  default_wholesale: number;
  default_cost: number;
  image_path?: string | null;
  sort_order: number;
}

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
  gender: string;
  retail_price: number;
  wholesale_price: number;
  cost_price: number;
  image_path?: string | null;
  total_stock: number;
  variants: Variant[];
}

const COLOR_HEX_MAP: Record<string, string> = {
  أسود: '#111827',
  أبيض: '#F8FAFC',
  كحلي: '#1E3A8A',
  بيج: '#D6C5A9',
  رمادي: '#64748B',
  بني: '#78350F',
  أحمر: '#DC2626',
  زمردي: '#059669',
  أزرق: '#2563EB',
  وردي: '#EC4899'
};

const QUICK_CATEGORIES = ['قمصان', 'سترات ومعاطف', 'فساتين', 'سراويل', 'أحذية', 'إكسسوارات'];

interface MovementRow {
  id: number;
  product_name: string;
  color: string;
  size: string;
  movement_type: 'in' | 'out' | 'adjustment' | 'return';
  quantity: number;
  notes: string | null;
  user_name: string | null;
  created_at: string;
}

export function InventoryScreen(): React.ReactElement {
  const { user, refreshTick, bumpRefresh, showToast } = useAppStore();
  const isCashier = user?.role === 'cashier';
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [templates, setTemplates] = useState<ProductTemplateItem[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [viewMode, setViewMode] = useState<'catalog' | 'templates' | 'movements'>('catalog');
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [newImageDataUrl, setNewImageDataUrl] = useState<string>('');
  const [newTemplateImagePath, setNewTemplateImagePath] = useState<string>('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(null);
  const [zoomProduct, setZoomProduct] = useState<ProductItem | null>(null);
  const [addingVariantFor, setAddingVariantFor] = useState<number | null>(null);
  const [confirmArchiveId, setConfirmArchiveId] = useState<number | null>(null);
  const [newVariantForm, setNewVariantForm] = useState({ size: 'XL', color: 'أسود', stock: '5' });
  const [studioTarget, setStudioTarget] = useState<{
    productId: number | 'new' | 'template';
    name: string;
    source: string | File;
  } | null>(null);
  const [tplForm, setTplForm] = useState({
    name: '',
    category: 'قمصان',
    gender: 'رجالي',
    default_sizes: 'S,M,L,XL',
    default_colors: 'أسود,أبيض',
    default_retail: '3500',
    default_wholesale: '2600',
    default_cost: '2000',
    imageDataUrl: ''
  });

  const suggestCode = (list: ProductItem[]): string => `ELG-${101 + list.length}`;

  const [form, setForm] = useState({
    model_code: 'ELG-105',
    name: '',
    category: 'قمصان',
    gender: 'رجالي',
    retail_price: '3500',
    wholesale_price: '2600',
    cost_price: '2000',
    sizes: 'S,M,L,XL',
    colors: 'أسود,أبيض,بيج',
    default_stock: '5'
  });

  const load = async (): Promise<void> => {
    const [list, tplList, movs] = await Promise.all([
      window.api.listProducts(),
      window.api.listProductTemplates(),
      window.api.listMovements(80)
    ]);
    setProducts(list as ProductItem[]);
    setTemplates(tplList as ProductTemplateItem[]);
    setMovements(movs as MovementRow[]);
  };

  useEffect(() => {
    void load();
  }, [refreshTick]);

  const applyTemplateToNewProduct = (tpl: ProductTemplateItem, openForm = false): void => {
    setSelectedTemplateId(tpl.id);
    setNewTemplateImagePath(tpl.image_path || '');
    setNewImageDataUrl('');
    setForm((f) => {
      const shouldReplaceName = !f.name.trim() || templates.some((t) => t.name === f.name.trim());
      return {
        ...f,
        model_code: f.model_code.trim() || suggestCode(products),
        name: shouldReplaceName ? tpl.name : f.name,
        category: tpl.category,
        gender: tpl.gender,
        sizes: tpl.default_sizes,
        colors: tpl.default_colors,
        retail_price: String(tpl.default_retail || 0),
        wholesale_price: String(tpl.default_wholesale || 0),
        cost_price: String(tpl.default_cost || 0)
      };
    });
    if (openForm) {
      setViewMode('catalog');
      setShowAdd(true);
    }
  };

  const matchCategoryPhoto = (category: string): void => {
    const matched = templates.find(
      (t) => t.category.trim() === category.trim() || t.name.trim().includes(category.trim())
    );
    if (matched) {
      setSelectedTemplateId(matched.id);
      if (!newImageDataUrl) {
        setNewTemplateImagePath(matched.image_path || '');
      }
    }
  };

  const toggleAddForm = (): void => {
    setShowAdd((prev) => {
      const next = !prev;
      if (next) {
        setForm((f) => ({ ...f, model_code: suggestCode(products) }));
        if (!newImageDataUrl && !newTemplateImagePath && templates.length > 0) {
          const matched = templates.find((t) => t.category === form.category) ?? templates[0];
          setSelectedTemplateId(matched.id);
          setNewTemplateImagePath(matched.image_path || '');
        }
      }
      return next;
    });
  };

  const toggleColorChip = (colorName: string): void => {
    const current = form.colors
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    const exists = current.includes(colorName);
    const next = exists ? current.filter((c) => c !== colorName) : [...current, colorName];
    setForm((f) => ({ ...f, colors: next.join(',') }));
  };

  const handleSave = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    const parsedSizes = form.sizes
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedColors = form.colors
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    if (!parsedSizes.length || !parsedColors.length) {
      showToast('يرجى تحديد مقاس ولون واحد على الأقل', 'error');
      return;
    }

    try {
      const productId = (await window.api.saveProduct({
        model_code: form.model_code.trim() || suggestCode(products),
        name: form.name,
        category: form.category,
        gender: form.gender,
        retail_price: Number(form.retail_price) || 0,
        wholesale_price: Number(form.wholesale_price) || 0,
        cost_price: Number(form.cost_price) || 0,
        image_path: !newImageDataUrl && newTemplateImagePath ? newTemplateImagePath : null,
        sizes: parsedSizes,
        colors: parsedColors.map((name) => ({ name, hex: COLOR_HEX_MAP[name] || '#1e293b' })),
        default_stock: Number(form.default_stock) || 0
      })) as number;
      if (newImageDataUrl && productId) {
        await window.api.uploadProductImage(productId, newImageDataUrl);
      }
      setShowAdd(false);
      setNewImageDataUrl('');
      setNewTemplateImagePath('');
      setSelectedTemplateId(null);
      setForm((f) => ({ ...f, model_code: suggestCode(products), name: '' }));
      bumpRefresh();
      showToast('تم إضافة الموديل وإرفاق صورته وتوليد الباركود تلقائياً', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل الحفظ', 'error');
    }
  };

  const saveCurrentAsTemplate = async (): Promise<void> => {
    const name = form.name.trim() || form.category.trim();
    if (!name) {
      showToast('أدخل اسم النوع / السلعة لحفظه في دليل الأنواع', 'error');
      return;
    }
    try {
      await window.api.saveProductTemplate({
        name,
        category: form.category.trim() || 'عام',
        gender: form.gender,
        default_sizes: form.sizes || 'S,M,L,XL',
        default_colors: form.colors || 'أسود,أبيض',
        default_retail: Number(form.retail_price) || 0,
        default_wholesale: Number(form.wholesale_price) || 0,
        default_cost: Number(form.cost_price) || 0,
        image_path: newImageDataUrl || newTemplateImagePath || null
      });
      bumpRefresh();
      showToast(`تم حفظ "${name}" في قاعدة بيانات الأنواع والصور`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل حفظ النوع', 'error');
    }
  };

  const handleSaveNewTemplate = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!tplForm.name.trim()) {
      showToast('يرجى إدخال اسم النوع', 'error');
      return;
    }
    try {
      await window.api.saveProductTemplate({
        name: tplForm.name.trim(),
        category: tplForm.category.trim() || 'عام',
        gender: tplForm.gender,
        default_sizes: tplForm.default_sizes.trim() || 'S,M,L,XL',
        default_colors: tplForm.default_colors.trim() || 'أسود,أبيض',
        default_retail: Number(tplForm.default_retail) || 0,
        default_wholesale: Number(tplForm.default_wholesale) || 0,
        default_cost: Number(tplForm.default_cost) || 0,
        image_path: tplForm.imageDataUrl || null
      });
      setTplForm((t) => ({ ...t, name: '', imageDataUrl: '' }));
      bumpRefresh();
      showToast('تمت إضافة النوع وصورته إلى قاعدة البيانات', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل حفظ النوع', 'error');
    }
  };

  const handleDeleteTemplate = async (tpl: ProductTemplateItem): Promise<void> => {
    try {
      await window.api.deleteProductTemplate(tpl.id);
      bumpRefresh();
      showToast(`تم حذف "${tpl.name}" من دليل الأنواع`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل الحذف', 'error');
    }
  };

  const handleAddVariantToExisting = async (p: ProductItem): Promise<void> => {
    const size = newVariantForm.size.trim();
    const color = newVariantForm.color.trim();
    if (!size || !color) return;
    try {
      const sku = `${p.model_code}-${color}-${size}`;
      const barcode = `613${String(p.id).padStart(4, '0')}${String(Date.now() % 1000000).padStart(6, '0')}`.slice(0, 13);
      await window.api.saveProduct({
        id: p.id,
        model_code: p.model_code,
        name: p.name,
        category: p.category,
        gender: p.gender,
        retail_price: p.retail_price,
        wholesale_price: p.wholesale_price,
        cost_price: p.cost_price,
        sizes: [],
        colors: [],
        variants: [
          {
            size,
            color,
            color_hex: COLOR_HEX_MAP[color] || '#1e293b',
            sku,
            barcode,
            stock_quantity: Math.max(0, Number(newVariantForm.stock) || 0)
          }
        ]
      });
      setAddingVariantFor(null);
      bumpRefresh();
      showToast(`تمت إضافة الصنف (${color} / ${size}) للموديل ${p.name}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إضافة المقاس', 'error');
    }
  };

  const handleDropImage = (productId: number, productName: string, e: React.DragEvent): void => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    setStudioTarget({ productId, name: productName, source: file });
  };

  const openFilePickerForStudio = async (productId: number | 'new' | 'template', name: string): Promise<void> => {
    const rawDataUrl = (await window.api.pickRawImageDataUrl()) as string | null;
    if (rawDataUrl) setStudioTarget({ productId, name, source: rawDataUrl });
  };

  const openExistingInStudio = async (p: ProductItem): Promise<void> => {
    if (!p.image_path) return;
    const dataUrl = (await window.api.readProductImageDataUrl(p.image_path)) as string | null;
    const source = dataUrl || getProductImageUrl(p.image_path);
    if (source) setStudioTarget({ productId: p.id, name: p.name, source });
  };

  const adjust = async (variantId: number, delta: number): Promise<void> => {
    await window.api.adjustStock(variantId, delta, 'تعديل يدوي من المخزون', user?.id ?? 1);
    bumpRefresh();
  };

  const handleArchiveProduct = async (p: ProductItem): Promise<void> => {
    if (confirmArchiveId !== p.id) {
      setConfirmArchiveId(p.id);
      return;
    }
    await window.api.archiveProduct(p.id);
    setConfirmArchiveId(null);
    bumpRefresh();
    showToast(`تمت أرشفة وإخفاء الموديل ${p.name}`, 'info');
  };

  const downloadCsvTemplate = (): void => {
    const sample =
      '\uFEFFmodel_code,name,category,gender,retail_price,wholesale_price,cost_price,sizes,colors,default_stock\n' +
      'ELG-301,سروال جينز كلاسيك,سراويل,رجالي,4200,3200,2500,"30,32,34","أسود,كحلي",6\n' +
      'ELG-302,كنزة صوف ناعمة,كنزات,نسائي,3800,2800,2100,"S,M,L","بيج,أبيض",5\n';
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'elgolea-products-template.csv';
    a.click();
    showToast('تم تحميل ملف نموذج CSV لملئه في Excel', 'info');
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = (await file.text()).replace(/^\uFEFF/, '');
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length < 2) {
        showToast('ملف CSV فارغ أو لا يحتوي على صفوف بيانات', 'error');
        return;
      }
      const sep = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
      const splitCsv = (line: string): string[] => {
        const out: string[] = [];
        let cur = '';
        let inQuotes = false;
        for (const ch of line) {
          if (ch === '"') inQuotes = !inQuotes;
          else if (ch === sep && !inQuotes) {
            out.push(cur.trim());
            cur = '';
          } else cur += ch;
        }
        out.push(cur.trim());
        return out;
      };
      const items = lines.slice(1).map((line) => {
        const [model_code, name, category, gender, retail, wholesale, cost, sizesStr, colorsStr, stockStr] = splitCsv(line);
        const sizes = (sizesStr || 'M,L').split(',').map((s) => s.trim()).filter(Boolean);
        const colors = (colorsStr || 'أسود').split(',').map((c) => c.trim()).filter(Boolean);
        return {
          model_code,
          name,
          category: category || 'عام',
          gender: gender || 'رجالي',
          retail_price: Math.max(0, Number(retail) || 0),
          wholesale_price: Math.max(0, Number(wholesale) || 0),
          cost_price: Math.max(0, Number(cost) || 0),
          sizes,
          colors: colors.map((c) => ({ name: c, hex: COLOR_HEX_MAP[c] || '#1e293b' })),
          default_stock: Math.max(0, Number(stockStr) || 0)
        };
      });
      const res = (await window.api.importProductsBatch(items)) as { imported: number; skipped: number };
      bumpRefresh();
      showToast(`تم استيراد ${res.imported} موديل بنجاح (تم تخطي ${res.skipped} مكرر/غير مكتمل)`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر قراءة ملف CSV', 'error');
    }
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.model_code.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.variants.some((v) => v.barcode.toLowerCase().includes(q) || v.sku.toLowerCase().includes(q))
    );
  }, [products, search]);

  return (
    <div className="space-y-4">
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold">إدارة الموديلات والمقاسات والباركود</h2>
          <p className="text-xs" style={{ color: 'var(--p-muted)' }}>
            أضف موديلات جديدة أو مقاسات وألواناً إضافية، مع تبييض الخلفية وطباعة ملصقات الباركود
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="neu-inset rounded-xl p-1 flex items-center gap-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('catalog')}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${viewMode === 'catalog' ? 'btn-primary-lux' : ''}`}
            >
              الموديلات
            </button>
            <button
              type="button"
              onClick={() => setViewMode('templates')}
              className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 cursor-pointer ${
                viewMode === 'templates' ? 'btn-primary-lux' : ''
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>دليل الأنواع والصور ({templates.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('movements')}
              className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 cursor-pointer ${
                viewMode === 'movements' ? 'btn-primary-lux' : ''
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>سجل الحركات</span>
            </button>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute right-3 top-2.5" style={{ color: 'var(--p-muted)' }} />
            <input
              className="neu-inset rounded-xl pr-8 pl-3 py-2 text-xs outline-none w-52"
              placeholder="ابحث بالاسم أو الكود أو الباركود..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button
            onClick={toggleAddForm}
            className="btn-primary-lux px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4 elgolea-icon" />
            <span>{showAdd ? 'إغلاق النموذج' : 'إضافة موديل جديد'}</span>
          </button>
          {!isCashier && (
            <>
              <button
                type="button"
                onClick={downloadCsvTemplate}
                className="neu-btn px-3 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
                title="تحميل نموذج Excel CSV"
              >
                <Download className="w-3.5 h-3.5" />
                <span>نموذج CSV</span>
              </button>
              <label className="neu-btn px-3 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer" title="استيراد موديلات من ملف CSV">
                <Upload className="w-3.5 h-3.5" />
                <span>استيراد CSV</span>
                <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => void handleImportCsv(e)} />
              </label>
            </>
          )}
        </div>
      </div>

      {viewMode === 'movements' && (
        <div className="glass-panel rounded-2xl p-4 overflow-x-auto text-xs space-y-2">
          <h3 className="text-sm font-extrabold">سجل حركات المخزون (آخر 80 حركة)</h3>
          <table className="w-full text-right">
            <thead>
              <tr className="border-b" style={{ color: 'var(--p-muted)', borderColor: 'var(--p-border)' }}>
                <th className="py-2">التاريخ</th>
                <th className="py-2">الموديل والمقاس</th>
                <th className="py-2">الحركة</th>
                <th className="py-2">الكمية</th>
                <th className="py-2">البيان</th>
                <th className="py-2">الموظف</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((m) => (
                <tr key={m.id} className="border-b last:border-b-0" style={{ borderColor: 'var(--p-border)' }}>
                  <td className="py-2 tabular-nums" style={{ color: 'var(--p-muted)' }}>
                    {m.created_at.slice(0, 16).replace('T', ' ')}
                  </td>
                  <td className="py-2 font-bold">
                    {m.product_name} ({m.color} / {m.size})
                  </td>
                  <td className="py-2 font-bold">
                    {m.movement_type === 'in'
                      ? 'دخول +'
                      : m.movement_type === 'out'
                        ? 'خروج -'
                        : m.movement_type === 'return'
                          ? 'مرتجع +'
                          : 'تعديل'}
                  </td>
                  <td className="py-2 tabular-nums font-extrabold">{m.quantity}</td>
                  <td className="py-2">{m.notes || '—'}</td>
                  <td className="py-2">{m.user_name || 'النظام'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {viewMode === 'templates' && (
        <div className="space-y-3 text-xs">
          <form onSubmit={handleSaveNewTemplate} className="glass-panel rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold">قاعدة بيانات أنواع الألبسة والإكسسوارات وصورها</h3>
                <p style={{ color: 'var(--p-muted)' }}>
                  اختر أي نوع لفتح نموذج إضافة سلعة بصورته الجاهزة، أو أضف نوعاً جديداً بصورة بخلفية بيضاء
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void openFilePickerForStudio('template', tplForm.name || 'نوع جديد')}
                  className="neu-btn px-3 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{tplForm.imageDataUrl ? 'تغيير صورة النوع' : 'اختيار صورة للنوع'}</span>
                </button>
                <button type="submit" className="btn-primary-lux px-4 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer">
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>حفظ في قاعدة البيانات</span>
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-center">
              <div className="flex items-center gap-2.5 lg:col-span-2">
                {tplForm.imageDataUrl ? (
                  <img
                    src={tplForm.imageDataUrl}
                    alt=""
                    className="w-12 h-12 rounded-xl object-contain bg-white border p-1 shrink-0"
                    style={{ borderColor: 'var(--p-border)' }}
                  />
                ) : (
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center border border-dashed shrink-0"
                    style={{ borderColor: 'var(--p-border-accent)' }}
                  >
                    <ImagePlus className="w-4 h-4" style={{ color: 'var(--p-muted)' }} />
                  </div>
                )}
                <input
                  className="neu-inset w-full rounded-xl px-3 py-2 outline-none"
                  placeholder="اسم النوع (مثال: ساعة جلدية فاخرة)"
                  value={tplForm.name}
                  onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })}
                  required
                />
              </div>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2 outline-none"
                placeholder="الفئة (قمصان / إكسسوارات...)"
                value={tplForm.category}
                onChange={(e) => setTplForm({ ...tplForm, category: e.target.value })}
                required
              />
              <select
                className="neu-inset w-full rounded-xl px-3 py-2 outline-none"
                value={tplForm.gender}
                onChange={(e) => setTplForm({ ...tplForm, gender: e.target.value })}
              >
                <option value="رجالي">رجالي</option>
                <option value="نسائي">نسائي</option>
                <option value="أطفال">أطفال</option>
                <option value="للجنسين">للجنسين</option>
              </select>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2 outline-none"
                placeholder="المقاسات الافتراضية"
                value={tplForm.default_sizes}
                onChange={(e) => setTplForm({ ...tplForm, default_sizes: e.target.value })}
              />
              <input
                type="number"
                min="0"
                className="neu-inset w-full rounded-xl px-3 py-2 outline-none tabular-nums"
                placeholder="سعر البيع الافتراضي"
                value={tplForm.default_retail}
                onChange={(e) => setTplForm({ ...tplForm, default_retail: e.target.value })}
              />
            </div>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            {templates.map((tpl) => {
              const imgUrl = tpl.image_path ? getProductImageUrl(tpl.image_path) : '';
              return (
                <div key={tpl.id} className="glass-panel rounded-2xl p-3 flex flex-col justify-between gap-2.5">
                  <div className="space-y-2">
                    <div
                      className="w-full h-36 rounded-xl bg-white border flex items-center justify-center overflow-hidden p-2"
                      style={{ borderColor: 'var(--p-border)' }}
                    >
                      {imgUrl ? (
                        <img src={imgUrl} alt={tpl.name} className="w-full h-full object-contain" />
                      ) : (
                        <ImagePlus className="w-8 h-8 text-slate-300" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-extrabold text-xs">{tpl.name}</span>
                        <span className="neu-inset px-2 py-0.5 rounded-lg text-[10px] font-bold">{tpl.category}</span>
                      </div>
                      <div className="text-[11px] mt-1" style={{ color: 'var(--p-muted)' }}>
                        {tpl.gender} • المقاسات: {tpl.default_sizes}
                      </div>
                      <div className="text-[11px] font-bold tabular-nums mt-0.5" style={{ color: 'var(--p-gold)' }}>
                        سعر مقترح: {Number(tpl.default_retail || 0).toLocaleString()} دج
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyTemplateToNewProduct(tpl, true)}
                      className="btn-primary-lux flex-1 py-2 rounded-xl font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة سلعة بهذا النوع</span>
                    </button>
                    {!isCashier && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteTemplate(tpl)}
                        className="neu-btn p-2 rounded-xl text-rose-500 cursor-pointer"
                        title="حذف النوع"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showAdd && (
        <form onSubmit={handleSave} className="glass-panel rounded-2xl p-4 space-y-3 text-xs">
          {templates.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-bold flex items-center gap-1.5" style={{ color: 'var(--p-muted)' }}>
                  <Layers className="w-3.5 h-3.5" />
                  <span>اختر نوع اللباس / الإكسسوار من قاعدة البيانات (تُرفق صورته ومقاساته تلقائياً)</span>
                </label>
                <button
                  type="button"
                  onClick={() => setViewMode('templates')}
                  className="font-bold underline cursor-pointer"
                  style={{ color: 'var(--p-gold)' }}
                >
                  إدارة دليل الأنواع والصور
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2">
                {templates.map((tpl) => {
                  const active = selectedTemplateId === tpl.id;
                  const imgUrl = tpl.image_path ? getProductImageUrl(tpl.image_path) : '';
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplateToNewProduct(tpl)}
                      className={`rounded-xl p-1.5 text-center transition cursor-pointer flex flex-col items-center gap-1 ${
                        active ? 'btn-primary-lux ring-2 ring-amber-400/70' : 'neu-btn'
                      }`}
                    >
                      <div className="w-full h-14 rounded-lg bg-white overflow-hidden flex items-center justify-center p-1">
                        {imgUrl ? (
                          <img src={imgUrl} alt={tpl.name} className="w-full h-full object-contain" />
                        ) : (
                          <ImagePlus className="w-4 h-4 text-slate-300" />
                        )}
                      </div>
                      <span className="font-bold text-[10px] leading-tight line-clamp-2">{tpl.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                كود الموديل (فريد)
              </label>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                placeholder="مثال: ELG-105"
                value={form.model_code}
                onChange={(e) => setForm({ ...form, model_code: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                اسم الموديل / السلعة
              </label>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                placeholder="مثال: قميص أوكسفورد صيفي"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                الفئة
              </label>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                placeholder="قمصان / فساتين / أحذية"
                value={form.category}
                onChange={(e) => {
                  setForm({ ...form, category: e.target.value });
                  matchCategoryPhoto(e.target.value);
                }}
                required
              />
            </div>

            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                القسم / الجنس
              </label>
              <select
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
              >
                <option value="رجالي">رجالي</option>
                <option value="نسائي">نسائي</option>
                <option value="أطفال">أطفال</option>
                <option value="للجنسين">للجنسين</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span style={{ color: 'var(--p-muted)' }}>فئات سريعة:</span>
            {QUICK_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setForm({ ...form, category: cat });
                  matchCategoryPhoto(cat);
                }}
                className={`px-2.5 py-1 rounded-lg cursor-pointer font-bold ${
                  form.category === cat ? 'btn-primary-lux' : 'neu-btn'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                سعر البيع تجزئة (دج)
              </label>
              <input
                type="number"
                min="0"
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none tabular-nums"
                value={form.retail_price}
                onChange={(e) => setForm({ ...form, retail_price: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                سعر الجملة (دج)
              </label>
              <input
                type="number"
                min="0"
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none tabular-nums"
                value={form.wholesale_price}
                onChange={(e) => setForm({ ...form, wholesale_price: e.target.value })}
              />
            </div>
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                سعر الشراء / التكلفة (دج)
              </label>
              <input
                type="number"
                min="0"
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none tabular-nums"
                value={form.cost_price}
                onChange={(e) => setForm({ ...form, cost_price: e.target.value })}
              />
            </div>
            <div>
              <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                الكمية الابتدائية لكل مقاس
              </label>
              <input
                type="number"
                min="0"
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none tabular-nums"
                value={form.default_stock}
                onChange={(e) => setForm({ ...form, default_stock: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-bold" style={{ color: 'var(--p-muted)' }}>
                  المقاسات (مفصولة بفاصلة)
                </label>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, sizes: 'S,M,L,XL,XXL' })}
                    className="neu-btn px-2 py-0.5 rounded-lg cursor-pointer"
                  >
                    ملابس (S–XXL)
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, sizes: '40,41,42,43,44' })}
                    className="neu-btn px-2 py-0.5 rounded-lg cursor-pointer"
                  >
                    أحذية (40–44)
                  </button>
                </div>
              </div>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                placeholder="مثال: S,M,L,XL"
                value={form.sizes}
                onChange={(e) => setForm({ ...form, sizes: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block font-bold" style={{ color: 'var(--p-muted)' }}>
                الألوان (انقر لاختيار أو أضف بالفاصلة)
              </label>
              <input
                className="neu-inset w-full rounded-xl px-3 py-2.5 outline-none"
                placeholder="مثال: أسود,أبيض,بيج"
                value={form.colors}
                onChange={(e) => setForm({ ...form, colors: e.target.value })}
              />
              <div className="flex flex-wrap gap-1">
                {Object.entries(COLOR_HEX_MAP).map(([cName, hex]) => {
                  const active = form.colors
                    .split(',')
                    .map((c) => c.trim())
                    .includes(cName);
                  return (
                    <button
                      key={cName}
                      type="button"
                      onClick={() => toggleColorChip(cName)}
                      className={`px-2 py-1 rounded-lg flex items-center gap-1 cursor-pointer ${
                        active ? 'btn-primary-lux font-bold' : 'neu-btn'
                      }`}
                    >
                      <span className="w-2.5 h-2.5 rounded-full border border-white/50" style={{ backgroundColor: hex }} />
                      <span>{cName}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 neu-inset rounded-xl p-2.5">
            <div className="flex items-center gap-3">
              {newImageDataUrl || newTemplateImagePath ? (
                <div className="relative shrink-0">
                  <img
                    src={newImageDataUrl || (newTemplateImagePath ? getProductImageUrl(newTemplateImagePath) ?? '' : '')}
                    alt={form.name || 'صورة الموديل'}
                    className="w-16 h-16 rounded-xl object-contain bg-white border p-1"
                    style={{ borderColor: 'var(--p-border)' }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setNewImageDataUrl('');
                      setNewTemplateImagePath('');
                      setSelectedTemplateId(null);
                    }}
                    className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center cursor-pointer shadow"
                    title="إزالة الصورة المرفقة"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <div
                  className="w-16 h-16 rounded-xl flex items-center justify-center border border-dashed shrink-0"
                  style={{ borderColor: 'var(--p-border-accent)' }}
                >
                  <ImagePlus className="w-6 h-6" style={{ color: 'var(--p-muted)' }} />
                </div>
              )}
              <div>
                <div className="font-bold">
                  {newImageDataUrl
                    ? 'تم تجهيز صورة مخصصة بخلفية بيضاء — جاهزة للإرفاق مع السلعة'
                    : newTemplateImagePath
                      ? 'الصورة المرفقة جاهزة من قاعدة بيانات الأنواع (تُحفظ تلقائياً مع السلعة)'
                      : 'صورة الموديل (اختياري — مع تبييض الخلفية تلقائياً)'}
                </div>
                <div style={{ color: 'var(--p-muted)' }}>
                  يمكنك الاحتفاظ بصورة النوع المرفقة أو رفع صورة جديدة أو التقاطها بكاميرا الهاتف
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void openFilePickerForStudio('new', form.name || 'موديل جديد')}
                className="neu-btn px-3 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>{newImageDataUrl || newTemplateImagePath ? 'تغيير الصورة' : 'اختيار صورة'}</span>
              </button>
              <button
                type="button"
                onClick={() => void saveCurrentAsTemplate()}
                className="neu-btn px-3 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
                title="حفظ هذا الصنف وصورته في قاعدة بيانات الأنواع لاستخدامه لاحقاً"
              >
                <BookmarkPlus className="w-4 h-4" />
                <span>حفظ كنوع في الدليل</span>
              </button>
              <button type="submit" className="btn-primary-lux px-5 py-2 rounded-xl font-bold cursor-pointer">
                حفظ الموديل وتوليد الباركود
              </button>
            </div>
          </div>
        </form>
      )}

      {viewMode === 'catalog' && (
        <div className="space-y-3">
          {filteredProducts.map((p) => (
          <div
            key={p.id}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => handleDropImage(p.id, p.name, e)}
            className="glass-panel rounded-2xl p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <ProductThumb
                  imagePath={p.image_path}
                  name={p.name}
                  accentHex={p.variants[0]?.color_hex}
                  sizeClass="w-12 h-12"
                  onClick={p.image_path ? () => setZoomProduct(p) : undefined}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-extrabold">{p.name}</h3>
                  <span className="neu-inset px-2 py-0.5 rounded-lg text-xs">{p.model_code}</span>
                  <span className="text-xs" style={{ color: 'var(--p-muted)' }}>
                    {p.category}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setAddingVariantFor((cur) => (cur === p.id ? null : p.id))}
                  className="neu-btn px-2.5 py-1.5 rounded-lg font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة مقاس/لون</span>
                </button>
                <button
                  type="button"
                  onClick={() => void openFilePickerForStudio(p.id, p.name)}
                  className="neu-btn px-2.5 py-1.5 rounded-lg font-bold flex items-center gap-1 cursor-pointer"
                  title="أو اسحب وأفلت صورة على البطاقة"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{p.image_path ? 'تغيير الصورة' : 'إضافة صورة'}</span>
                </button>
                {p.image_path && (
                  <button
                    type="button"
                    onClick={() => void openExistingInStudio(p)}
                    className="neu-btn px-2.5 py-1.5 rounded-lg font-bold flex items-center gap-1 cursor-pointer"
                    style={{ color: 'var(--p-gold)' }}
                    title="معالجة الخلفية البيضاء وضبط الإضاءة"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>تبييض الخلفية</span>
                  </button>
                )}
                {p.image_path && (
                  <button
                    type="button"
                    onClick={() =>
                      void window.api.clearProductImage(p.id).then(() => {
                        bumpRefresh();
                        showToast('تم إزالة الصورة', 'info');
                      })
                    }
                    className="neu-btn p-1.5 rounded-lg cursor-pointer"
                    title="حذف الصورة"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <span>
                  التجزئة: <strong style={{ color: 'var(--p-primary-light)' }}>{p.retail_price.toLocaleString('fr-DZ')} دج</strong>
                </span>
                <span>
                  الجملة: <strong style={{ color: 'var(--p-gold)' }}>{p.wholesale_price.toLocaleString('fr-DZ')} دج</strong>
                </span>
                <span>
                  المجموع: <strong>{p.total_stock} قطعة</strong>
                </span>
                {!isCashier && (
                  <button
                    type="button"
                    onClick={() => void handleArchiveProduct(p)}
                    className="neu-btn px-2 py-1 rounded-lg font-bold flex items-center gap-1 cursor-pointer"
                    style={{ color: confirmArchiveId === p.id ? 'var(--p-danger)' : 'var(--p-muted)' }}
                    title="أرشفة وإخفاء الموديل المنتهي"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>{confirmArchiveId === p.id ? 'تأكيد الأرشفة؟' : 'أرشفة'}</span>
                  </button>
                )}
              </div>
            </div>

            {addingVariantFor === p.id && (
              <div className="neu-card rounded-xl p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 items-end text-xs">
                <div>
                  <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                    المقاس الجديد
                  </label>
                  <input
                    className="neu-inset w-full rounded-lg px-2.5 py-2 outline-none"
                    value={newVariantForm.size}
                    onChange={(e) => setNewVariantForm({ ...newVariantForm, size: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                    اللون الجديد
                  </label>
                  <input
                    className="neu-inset w-full rounded-lg px-2.5 py-2 outline-none"
                    value={newVariantForm.color}
                    onChange={(e) => setNewVariantForm({ ...newVariantForm, color: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block mb-1 font-bold" style={{ color: 'var(--p-muted)' }}>
                    الكمية الأولية
                  </label>
                  <input
                    type="number"
                    min="0"
                    className="neu-inset w-full rounded-lg px-2.5 py-2 outline-none tabular-nums"
                    value={newVariantForm.stock}
                    onChange={(e) => setNewVariantForm({ ...newVariantForm, stock: e.target.value })}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleAddVariantToExisting(p)}
                  className="btn-primary-lux py-2 rounded-lg font-bold cursor-pointer"
                >
                  تأكيد الإضافة
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
              {p.variants.map((v) => (
                <div key={v.id} className="neu-card rounded-xl p-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full border border-white/40" style={{ backgroundColor: v.color_hex }} />
                      <span>
                        {v.color} / {v.size}
                      </span>
                    </div>
                    <div className="flex items-center gap-1" style={{ color: 'var(--p-muted)' }}>
                      <Barcode className="w-3.5 h-3.5" />
                      <span className="tabular-nums">{v.barcode}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => void adjust(v.id, -1)} className="neu-btn w-7 h-7 rounded-lg font-bold cursor-pointer">
                      -
                    </button>
                    <strong className="w-7 text-center tabular-nums">{v.stock_quantity}</strong>
                    <button onClick={() => void adjust(v.id, 1)} className="neu-btn w-7 h-7 rounded-lg font-bold cursor-pointer">
                      +
                    </button>
                    <button
                      onClick={() =>
                        void window.api
                          .printLabel({
                            name: p.name,
                            size: v.size,
                            color: v.color,
                            price: p.retail_price,
                            barcode: v.barcode,
                            copies: 1
                          })
                          .then(() => showToast('تم إرسال الملصق للطابعة', 'info'))
                      }
                      className="neu-btn p-1.5 rounded-lg cursor-pointer"
                      title="طباعة باركود"
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
        </div>
      )}
      <ImageLightboxModal product={zoomProduct} onClose={() => setZoomProduct(null)} />
      <StudioWhiteModal
        open={Boolean(studioTarget)}
        productName={studioTarget?.name ?? ''}
        rawSource={studioTarget?.source ?? null}
        onClose={() => setStudioTarget(null)}
        onSave={async (processedDataUrl) => {
          if (!studioTarget) return;
          if (studioTarget.productId === 'new') {
            setNewImageDataUrl(processedDataUrl);
            setStudioTarget(null);
            showToast('تم تجهيز الصورة بخلفية بيضاء — اضغط حفظ الموديل', 'success');
            return;
          }
          if (studioTarget.productId === 'template') {
            setTplForm((t) => ({ ...t, imageDataUrl: processedDataUrl }));
            setStudioTarget(null);
            showToast('تم تجهيز صورة النوع بخلفية بيضاء — اضغط حفظ في قاعدة البيانات', 'success');
            return;
          }
          await window.api.uploadProductImage(studioTarget.productId, processedDataUrl);
          setStudioTarget(null);
          bumpRefresh();
          showToast('تم حفظ الصورة بالخلفية البيضاء بنجاح', 'success');
        }}
      />
    </div>
  );
}
