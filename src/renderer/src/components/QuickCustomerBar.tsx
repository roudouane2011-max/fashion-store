import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';

interface QuickCustomerBarProps {
  customerType: 'retail' | 'wholesale';
  onCreated: (newId: string) => void;
}

export function QuickCustomerBar({ customerType, onCreated }: QuickCustomerBarProps): React.ReactElement {
  const { bumpRefresh, showToast } = useAppStore();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');

  const handleSave = async (): Promise<void> => {
    if (!name.trim()) {
      showToast('أدخل اسم العميل أولاً', 'error');
      return;
    }
    try {
      const id = (await window.api.saveCustomer({
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        customer_type: customerType
      })) as number;
      setName('');
      setPhone('');
      setAddress('');
      setOpen(false);
      bumpRefresh();
      onCreated(String(id));
      showToast('تمت إضافة العميل واختياره مباشرة', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إضافة العميل', 'error');
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="neu-btn px-2.5 py-2 rounded-xl font-bold flex items-center gap-1 cursor-pointer shrink-0 text-xs"
        title="إضافة عميل جديد دون مغادرة الصفحة"
      >
        <UserPlus className="w-3.5 h-3.5" />
        <span>+ عميل</span>
      </button>
    );
  }

  return (
    <div className="neu-card rounded-xl p-2.5 flex flex-wrap items-center gap-2 text-xs mt-1.5">
      <input
        className="neu-inset flex-1 min-w-[120px] rounded-lg px-2.5 py-1.5 outline-none"
        placeholder="الاسم الكامل"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <input
        className="neu-inset w-32 rounded-lg px-2.5 py-1.5 outline-none tabular-nums"
        placeholder="الهاتف"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
      />
      <input
        className="neu-inset w-28 rounded-lg px-2.5 py-1.5 outline-none"
        placeholder="العنوان"
        value={address}
        onChange={(e) => setAddress(e.target.value)}
      />
      <button type="button" onClick={() => void handleSave()} className="btn-primary-lux px-3 py-1.5 rounded-lg font-bold cursor-pointer">
        حفظ
      </button>
      <button type="button" onClick={() => setOpen(false)} className="neu-btn px-2.5 py-1.5 rounded-lg cursor-pointer">
        إلغاء
      </button>
    </div>
  );
}
