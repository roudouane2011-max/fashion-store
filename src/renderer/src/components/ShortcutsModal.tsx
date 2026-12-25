import React from 'react';
import { Keyboard, X } from 'lucide-react';

const SHORTCUT_GROUPS: Array<{
  title: string;
  items: Array<{ keys: string; desc: string }>;
}> = [
  {
    title: 'اختصارات الكاشير (POS)',
    items: [
      { keys: 'F2', desc: 'التركيز السريع على خانة الباركود والبحث' },
      { keys: 'Enter', desc: 'إضافة الصنف تلقائياً عند مسح الباركود' },
      { keys: 'F3', desc: 'تعليق الفاتورة الحالية (Hold Sale) لخدمة زبون آخر' },
      { keys: 'F4', desc: 'فتح سجل الفواتير اليومية والمرتجعات وإعادة الطباعة' },
      { keys: 'F8', desc: 'حفظ الفاتورة وإتمام البيع دون طباعة' },
      { keys: 'F9', desc: 'تأكيد الفاتورة وطباعة الوصل الحراري فوراً' },
      { keys: 'F10', desc: 'التبديل بين البيع العادي وتبديل المقاس' }
    ]
  },
  {
    title: 'التنقل السريع في البرنامج',
    items: [
      { keys: 'F1', desc: 'فتح / إغلاق دليل الاختصارات' },
      { keys: 'Alt + 1', desc: 'نقطة البيع السريعة' },
      { keys: 'Alt + 2', desc: 'المخزون والباركود والحركات' },
      { keys: 'Alt + 3', desc: 'الجملة وبروفورما VIP' },
      { keys: 'Alt + 4', desc: 'طلبيات الولايات (58) وبوليصة VIP' },
      { keys: 'Alt + 5', desc: 'العملاء والديون' },
      { keys: 'Alt + 6', desc: 'المالية والموردين والتقارير' },
      { keys: 'Alt + 7 / 8', desc: 'تطبيق الهاتف Wi-Fi / الإعدادات' },
      { keys: 'Esc', desc: 'إغلاق أي نافذة منبثقة مفتوحة' }
    ]
  }
];

export function ShortcutsModal({ open, onClose }: { open: boolean; onClose: () => void }): React.ReactElement | null {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      onClick={onClose}
    >
      <div className="glass-panel rounded-3xl p-5 max-w-2xl w-full space-y-4 text-xs" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl btn-primary-lux flex items-center justify-center">
              <Keyboard className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold">اختصارات لوحة المفاتيح السريعة</h3>
              <p style={{ color: 'var(--p-muted)' }}>تحكم فائق السرعة في الكاشير والتنقل بين الأقسام دون استخدام الفأرة</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="neu-btn p-2 rounded-xl cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {SHORTCUT_GROUPS.map((grp) => (
            <div key={grp.title} className="neu-card rounded-2xl p-3.5 space-y-2">
              <div className="font-extrabold text-sm" style={{ color: 'var(--p-primary-light)' }}>
                {grp.title}
              </div>
              <div className="space-y-1.5">
                {grp.items.map((item) => (
                  <div key={item.keys} className="neu-inset rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2">
                    <span>{item.desc}</span>
                    <kbd
                      dir="ltr"
                      className="px-2 py-0.5 rounded-md font-extrabold shrink-0"
                      style={{ background: 'var(--p-gold-soft)', color: 'var(--p-gold)' }}
                    >
                      {item.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
