import React from 'react';
import { Maximize2, Shirt, Sparkles, X } from 'lucide-react';
import type { ImageCardStyle } from '../../../main/shared/types';
import { getProductImageUrl } from '../utils/media';

export interface PhotoProductSummary {
  id: number;
  model_code: string;
  name: string;
  category: string;
  retail_price: number;
  total_stock?: number;
  image_path?: string | null;
  variants?: Array<{ color: string; color_hex: string }>;
}

const STYLE_LABELS: Array<{ id: ImageCardStyle; label: string }> = [
  { id: 'cutout', label: 'خلفية بيضاء' },
  { id: 'lookbook', label: 'لوك بوك' },
  { id: 'editorial', label: 'بوتيك' }
];

export function ImageStyleSwitcher({
  value,
  onChange
}: {
  value: ImageCardStyle;
  onChange: (style: ImageCardStyle) => void;
}): React.ReactElement {
  return (
    <div className="neu-inset rounded-xl p-1 flex items-center gap-1 text-[11px]" title="نمط عرض الصور">
      {STYLE_LABELS.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onChange(item.id)}
          className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer flex items-center gap-1 ${
            value === item.id ? 'btn-primary-lux' : ''
          }`}
        >
          {item.id === 'editorial' && <Sparkles className="w-3 h-3" />}
          <span>{item.label}</span>
        </button>
      ))}
    </div>
  );
}

export function ProductThumb({
  imagePath,
  name,
  accentHex = '#2563EB',
  sizeClass = 'w-11 h-11',
  onClick
}: {
  imagePath?: string | null;
  name: string;
  accentHex?: string;
  sizeClass?: string;
  onClick?: () => void;
}): React.ReactElement {
  const url = getProductImageUrl(imagePath);
  return (
    <div
      onClick={onClick}
      className={`${sizeClass} neu-inset rounded-xl overflow-hidden flex items-center justify-center shrink-0 ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      {url ? (
        <img src={url} alt={name} className="w-full h-full object-contain bg-white" />
      ) : (
        <Shirt className="w-5 h-5" style={{ color: accentHex }} />
      )}
    </div>
  );
}

export function ProductStyledVisual({
  product,
  styleMode,
  isSelected = false,
  onSelect,
  onZoom
}: {
  product: PhotoProductSummary;
  styleMode: ImageCardStyle;
  isSelected?: boolean;
  onSelect: () => void;
  onZoom?: (e: React.MouseEvent) => void;
}): React.ReactElement {
  const url = getProductImageUrl(product.image_path);
  const accentHex = product.variants?.[0]?.color_hex || '#38BDF8';
  const uniqueColors = Array.from(
    new Map((product.variants ?? []).map((v) => [v.color, v.color_hex])).entries()
  ).slice(0, 4);
  const priceText = `${product.retail_price.toLocaleString('fr-DZ')} دج`;
  const stockCount = product.total_stock ?? 0;

  const fallbackArtwork = (
    <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 opacity-80">
      <div
        className="w-12 h-12 rounded-2xl flex items-center justify-center"
        style={{ background: `${accentHex}28`, border: `1px solid ${accentHex}55` }}
      >
        <Shirt className="w-6 h-6" style={{ color: accentHex }} />
      </div>
      <span className="text-[10px] font-bold" style={{ color: 'var(--p-muted)' }}>
        بدون صورة
      </span>
    </div>
  );

  const zoomBtn =
    url && onZoom ? (
      <span
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          onZoom(e);
        }}
        className="photo-zoom-btn"
        title="تكبير الصورة"
      >
        <Maximize2 className="w-3 h-3" />
      </span>
    ) : null;

  if (styleMode === 'editorial') {
    return (
      <button
        type="button"
        onClick={onSelect}
        className={`neu-card photo-card-editorial text-right rounded-2xl overflow-hidden cursor-pointer flex flex-col ${
          isSelected ? 'is-selected-card' : ''
        }`}
      >
        <div className="photo-frame-editorial relative w-full aspect-[4/3]">
          {url ? <img src={url} alt={product.name} className="w-full h-full object-cover photo-img-zoom" /> : fallbackArtwork}
          {zoomBtn}
          <div className="photo-editorial-scrim">
            <div className="text-[10px] font-bold" style={{ color: '#fcd34d' }}>
              {product.model_code} • {product.category}
            </div>
            <div className="font-extrabold text-xs text-white truncate">{product.name}</div>
            <div className="flex items-center justify-between text-[11px] pt-0.5">
              <strong className="tabular-nums" style={{ color: '#fbbf24' }}>
                {priceText}
              </strong>
              <span className="tabular-nums text-slate-200">المتوفر: {stockCount}</span>
            </div>
          </div>
        </div>
      </button>
    );
  }

  if (styleMode === 'cutout') {
    return (
      <button
        type="button"
        onClick={onSelect}
        className={`neu-card text-right rounded-2xl p-2.5 space-y-2 cursor-pointer flex flex-col ${
          isSelected ? 'is-selected-card' : ''
        }`}
      >
        <div className="photo-frame-cutout relative w-full aspect-[4/3] rounded-xl overflow-hidden">
          {url ? <img src={url} alt={product.name} className="photo-cutout-img photo-img-zoom" /> : fallbackArtwork}
          {zoomBtn}
          <span className="photo-pill-code">{product.model_code}</span>
          <span className="photo-pill-stock tabular-nums">{stockCount}</span>
        </div>
        <div className="w-full space-y-0.5">
          <div className="font-extrabold text-xs truncate">{product.name}</div>
          <div className="flex items-center justify-between text-[11px]">
            <strong className="tabular-nums" style={{ color: 'var(--p-gold)' }}>
              {priceText}
            </strong>
            <span style={{ color: 'var(--p-muted)' }}>{product.category}</span>
          </div>
        </div>
      </button>
    );
  }

  // Default: 'lookbook' (Studio Lookbook Glass Card)
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`neu-card text-right rounded-2xl p-2.5 space-y-2 cursor-pointer flex flex-col ${
        isSelected ? 'is-selected-card' : ''
      }`}
    >
      <div className="neu-inset rounded-xl p-1 w-full">
        <div className="relative w-full aspect-[4/3] rounded-lg overflow-hidden">
          {url ? <img src={url} alt={product.name} className="w-full h-full object-cover photo-img-zoom" /> : fallbackArtwork}
          {zoomBtn}
          <div className="photo-lookbook-bar">
            <strong className="tabular-nums text-xs" style={{ color: 'var(--p-gold)' }}>
              {priceText}
            </strong>
            <span className="tabular-nums text-[10px] font-bold" style={{ color: 'var(--p-success)' }}>
              {stockCount} قطعة
            </span>
          </div>
        </div>
      </div>
      <div className="w-full space-y-1">
        <div className="font-extrabold text-xs truncate">{product.name}</div>
        <div className="flex items-center justify-between gap-1">
          <span className="text-[10px] truncate" style={{ color: 'var(--p-muted)' }}>
            {product.model_code} • {product.category}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            {uniqueColors.map(([c, hex]) => (
              <span
                key={c}
                title={c}
                className="w-2.5 h-2.5 rounded-full border border-white/50"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>
      </div>
    </button>
  );
}

export function ImageLightboxModal({
  product,
  onClose
}: {
  product: PhotoProductSummary | null;
  onClose: () => void;
}): React.ReactElement | null {
  if (!product) return null;
  const url = getProductImageUrl(product.image_path);
  if (!url) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="glass-panel rounded-3xl p-4 max-w-lg w-full space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-extrabold">{product.name}</h3>
            <p className="text-xs" style={{ color: 'var(--p-muted)' }}>
              {product.model_code} • {product.category} •{' '}
              <strong style={{ color: 'var(--p-gold)' }}>
                {product.retail_price.toLocaleString('fr-DZ')} دج
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="neu-btn p-2 rounded-xl cursor-pointer"
            title="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="neu-inset rounded-2xl p-1.5 overflow-hidden">
          <img src={url} alt={product.name} className="w-full max-h-[65vh] object-contain rounded-xl" />
        </div>
      </div>
    </div>
  );
}
