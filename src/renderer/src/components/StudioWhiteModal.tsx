import React, { useEffect, useState } from 'react';
import { Check, Sparkles, Wand2, X } from 'lucide-react';
import {
  DEFAULT_STUDIO_OPTIONS,
  processToWhiteStudio,
  type StudioWhiteOptions
} from '../utils/studioWhiteBackdrop';

interface StudioWhiteModalProps {
  open: boolean;
  productName: string;
  rawSource: string | File | null;
  onSave: (processedDataUrl: string) => Promise<void> | void;
  onClose: () => void;
}

export function StudioWhiteModal({
  open,
  productName,
  rawSource,
  onSave,
  onClose
}: StudioWhiteModalProps): React.ReactElement | null {
  const [opts, setOpts] = useState<StudioWhiteOptions>(DEFAULT_STUDIO_OPTIONS);
  const [rawUrl, setRawUrl] = useState<string>('');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !rawSource) return;
    if (typeof rawSource === 'string') {
      setRawUrl(rawSource);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setRawUrl(String(reader.result));
    reader.readAsDataURL(rawSource);
  }, [open, rawSource]);

  useEffect(() => {
    if (!open || !rawSource) return;
    const timer = setTimeout(() => {
      setBusy(true);
      void processToWhiteStudio(rawSource, opts)
        .then((out) => setPreviewUrl(out))
        .catch(() => {})
        .finally(() => setBusy(false));
    }, 60);
    return () => clearTimeout(timer);
  }, [open, rawSource, opts]);

  if (!open || !rawSource) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md" onClick={onClose}>
      <div
        className="glass-panel rounded-3xl p-5 max-w-3xl w-full space-y-4 text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl btn-primary-lux flex items-center justify-center">
              <Wand2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold">استوديو الخلفية البيضاء — {productName || 'موديل جديد'}</h3>
              <p style={{ color: 'var(--p-muted)' }}>
                تفريغ وتوسيط تلقائي أوفلاين لإظهار القطعة بخلفية بيضاء نظيفة واحترافية
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="neu-btn p-2 rounded-xl cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Before / After Comparison */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="font-bold" style={{ color: 'var(--p-muted)' }}>
              الصورة الأصلية
            </div>
            <div className="neu-inset rounded-2xl p-2 aspect-square flex items-center justify-center overflow-hidden">
              {rawUrl && <img src={rawUrl} alt="أصلية" className="w-full h-full object-contain rounded-xl" />}
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold" style={{ color: 'var(--p-gold)' }}>
                النتيجة بخلفية بيضاء استوديو
              </span>
              {busy && <span style={{ color: 'var(--p-muted)' }}>جاري المعالجة...</span>}
            </div>
            <div
              className="rounded-2xl p-2 aspect-square flex items-center justify-center overflow-hidden border"
              style={{ backgroundColor: '#ffffff', borderColor: 'var(--p-border-accent)' }}
            >
              {previewUrl && <img src={previewUrl} alt="استوديو" className="w-full h-full object-contain rounded-xl" />}
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="neu-card rounded-2xl p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="neu-inset rounded-xl p-1 flex items-center gap-1">
              <button
                type="button"
                onClick={() => setOpts({ ...opts, mode: 'auto_whiten' })}
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer flex items-center gap-1 ${
                  opts.mode === 'auto_whiten' ? 'btn-primary-lux' : ''
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>تبييض وإزالة الخلفية</span>
              </button>
              <button
                type="button"
                onClick={() => setOpts({ ...opts, mode: 'soft_frame' })}
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                  opts.mode === 'soft_frame' ? 'btn-primary-lux' : ''
                }`}
              >
                <span>إطار أبيض بدون قص (للخلفيات المعقدة)</span>
              </button>
            </div>
            <label className="flex items-center gap-2 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={opts.shadow}
                onChange={(e) => setOpts({ ...opts, shadow: e.target.checked })}
              />
              <span>ظل استوديو ناعم تحت القطعة</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {opts.mode === 'auto_whiten' && (
              <label className="space-y-1 block">
                <div className="flex justify-between font-bold">
                  <span>حساسية الخلفية</span>
                  <span className="tabular-nums" style={{ color: 'var(--p-primary-light)' }}>
                    {opts.tolerance}
                  </span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={85}
                  value={opts.tolerance}
                  onChange={(e) => setOpts({ ...opts, tolerance: Number(e.target.value) })}
                  className="w-full"
                />
              </label>
            )}
            <label className="space-y-1 block">
              <div className="flex justify-between font-bold">
                <span>إضاءة القطعة</span>
                <span className="tabular-nums">{opts.brightness}%</span>
              </div>
              <input
                type="range"
                min={-15}
                max={30}
                value={opts.brightness}
                onChange={(e) => setOpts({ ...opts, brightness: Number(e.target.value) })}
                className="w-full"
              />
            </label>
            <label className="space-y-1 block">
              <div className="flex justify-between font-bold">
                <span>وضوح وتباين الألوان</span>
                <span className="tabular-nums">{opts.contrast}%</span>
              </div>
              <input
                type="range"
                min={-10}
                max={30}
                value={opts.contrast}
                onChange={(e) => setOpts({ ...opts, contrast: Number(e.target.value) })}
                className="w-full"
              />
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="neu-btn px-4 py-2.5 rounded-xl font-bold cursor-pointer">
            إلغاء
          </button>
          <button
            type="button"
            disabled={!previewUrl || busy}
            onClick={() => previewUrl && void onSave(previewUrl)}
            className="btn-primary-lux px-5 py-2.5 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            <span>اعتماد وحفظ بالخلفية البيضاء</span>
          </button>
        </div>
      </div>
    </div>
  );
}
