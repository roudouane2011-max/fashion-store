import React, { useEffect, useState } from 'react';
import { Crown, FileDown, Printer, X } from 'lucide-react';

interface DocumentPreviewModalProps {
  docId: number | null;
  title: string;
  subtitle: string;
  loadHtml: (id: number) => Promise<string>;
  printDoc: (id: number) => Promise<unknown>;
  exportPdf: (id: number) => Promise<{ saved: boolean; filePath?: string }>;
  onClose: () => void;
  onToast: (text: string, kind?: 'success' | 'error' | 'info') => void;
}

export function DocumentPreviewModal({
  docId,
  title,
  subtitle,
  loadHtml,
  printDoc,
  exportPdf,
  onClose,
  onToast
}: DocumentPreviewModalProps): React.ReactElement | null {
  const [html, setHtml] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!docId) return;
    setHtml('');
    void loadHtml(docId)
      .then((res) => setHtml(String(res || '')))
      .catch(() => onToast('تعذر تجهيز معاينة المستند', 'error'));
  }, [docId]);

  if (!docId) return null;

  const handlePrint = async (): Promise<void> => {
    setBusy(true);
    try {
      await printDoc(docId);
      onToast('تم الإرسال للطباعة بنجاح', 'success');
    } catch {
      onToast('تعذر الإرسال للطابعة', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleExportPdf = async (): Promise<void> => {
    setBusy(true);
    try {
      const res = await exportPdf(docId);
      if (res.saved) onToast('تم حفظ المستند بصيغة PDF', 'success');
    } catch {
      onToast('تعذر تصدير ملف PDF', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="glass-panel rounded-3xl p-4 max-w-3xl w-full space-y-3 text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl btn-primary-lux flex items-center justify-center">
              <Crown className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold">{title}</h3>
              <p style={{ color: 'var(--p-muted)' }}>{subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy || !html}
              onClick={() => void handleExportPdf()}
              className="neu-btn px-3 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              <span>حفظ PDF</span>
            </button>
            <button
              type="button"
              disabled={busy || !html}
              onClick={() => void handlePrint()}
              className="btn-primary-lux px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة مباشرة</span>
            </button>
            <button type="button" onClick={onClose} className="neu-btn p-2 rounded-xl cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="neu-inset rounded-2xl p-2 bg-white overflow-hidden">
          {html ? (
            <iframe
              title={title}
              srcDoc={html}
              className="w-full h-[70vh] border-0 rounded-xl bg-white"
            />
          ) : (
            <div className="h-[70vh] flex items-center justify-center text-slate-500">جاري تجهيز المعاينة...</div>
          )}
        </div>
      </div>
    </div>
  );
}
