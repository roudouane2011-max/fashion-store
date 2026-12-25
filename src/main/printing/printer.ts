import electron from 'electron';
import path from 'path';
import fs from 'fs';
import os from 'os';
import JsBarcode from 'jsbarcode';
import { DOMImplementation, XMLSerializer } from '@xmldom/xmldom';
import { getAllSettings } from '../db/database';
import { getOrder } from '../services/orders.service';
import { getSale, getWholesaleInvoice } from '../services/sales.service';

let cachedCairoCss: string | null = null;

function getCairoFontCss(): string {
  if (cachedCairoCss !== null) return cachedCairoCss;
  const candidates = [
    path.join(electron.app.getAppPath(), 'resources', 'fonts', 'Cairo.ttf'),
    path.join(electron.app.getAppPath(), 'src', 'renderer', 'src', 'assets', 'fonts', 'Cairo.ttf')
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const b64 = fs.readFileSync(p).toString('base64');
        cachedCairoCss = `@font-face { font-family: 'Cairo'; src: url('data:font/ttf;base64,${b64}') format('truetype'); font-weight: 100 900; font-style: normal; font-display: swap; }`;
        return cachedCairoCss;
      }
    } catch {}
  }
  cachedCairoCss = '';
  return cachedCairoCss;
}

function getBarcodeSvg(text: string): string {
  try {
    const clean = String(text || '').trim();
    if (!clean) return '';
    const doc = new DOMImplementation().createDocument('http://www.w3.org/1999/xhtml', 'html', null);
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    JsBarcode(svg as unknown as Element, clean, {
      xmlDocument: doc as unknown as XMLDocument,
      format: 'CODE128',
      displayValue: false,
      margin: 0,
      width: 1.5,
      height: 36,
      lineColor: '#000000',
      background: '#ffffff'
    });
    svg.setAttribute('style', 'max-width:100%;height:auto;display:block;margin:0 auto;');
    return new XMLSerializer().serializeToString(svg);
  } catch {
    return `<div style="text-align:center;font-weight:bold;">${text}</div>`;
  }
}

async function printHtmlDocument(
  html: string,
  tmpName: string,
  options: {
    width?: number;
    height?: number;
    dynamicRollWidthMicrons?: number;
    extraFeedMm?: number;
    printOptions: Electron.WebContentsPrintOptions;
  }
): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const tmpPath = path.join(os.tmpdir(), tmpName);
    const cleanup = (): void => {
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {}
    };
    try {
      fs.writeFileSync(tmpPath, html, 'utf-8');
      const win = new electron.BrowserWindow({
        show: false,
        width: options.width ?? 800,
        height: options.height ?? 900,
        webPreferences: { nodeIntegration: false, contextIsolation: true }
      });
      win.loadFile(tmpPath);
      win.webContents.once('did-finish-load', async () => {
        try {
          let finalPrintOptions = { ...options.printOptions };
          if (options.dynamicRollWidthMicrons) {
            await win.webContents.executeJavaScript('document.fonts ? document.fonts.ready : Promise.resolve()');
            const heightPx = (await win.webContents.executeJavaScript(
              'Math.ceil(document.body.getBoundingClientRect().height)'
            )) as number;
            const feedMm = Math.max(2, options.extraFeedMm ?? 6);
            const widthMm = Math.round(options.dynamicRollWidthMicrons / 1000);
            const heightMm = Math.max(45, Math.ceil(heightPx * 0.264583 + feedMm));
            await win.webContents.insertCSS(`@page { size: ${widthMm}mm ${heightMm}mm; margin: 0; }`);
            finalPrintOptions = {
              ...finalPrintOptions,
              pageSize: { width: options.dynamicRollWidthMicrons, height: heightMm * 1000 }
            };
          }
          setTimeout(() => {
            win.webContents.print(finalPrintOptions, (ok) => {
              win.close();
              cleanup();
              resolve(ok);
            });
          }, 180);
        } catch (err) {
          win.close();
          cleanup();
          reject(err);
        }
      });
    } catch (err) {
      cleanup();
      reject(err);
    }
  });
}

interface ThermalRollSpec {
  paperMm: number;
  printableMm: number;
  paddingMm: number;
  feedMm: number;
  fontScale: number;
  windowWidthPx: number;
}

function getThermalRollSpec(s: Record<string, string>): ThermalRollSpec {
  const size = s.receipt_paper_size || '80mm';
  const defaultPaperMm = size === '58mm' ? 58 : size === '76mm' ? 76 : 80;
  const defaultPrintableMm = size === '58mm' ? 48 : size === '76mm' ? 66 : 72;
  const customPrintable = Number(s.receipt_printable_width_mm);
  const printableMm =
    customPrintable >= 38 && customPrintable <= defaultPaperMm ? customPrintable : defaultPrintableMm;
  const paddingMm = Math.min(6, Math.max(0, Number(s.receipt_padding_mm ?? 1.5) || 1.5));
  const feedMm = Math.min(25, Math.max(2, Number(s.receipt_feed_mm ?? 6) || 6));
  const fontScale = Math.min(1.25, Math.max(0.8, Number(s.receipt_font_scale ?? 1) || 1));
  const windowWidthPx = Math.round(defaultPaperMm * 3.78);
  return { paperMm: defaultPaperMm, printableMm, paddingMm, feedMm, fontScale, windowWidthPx };
}

function renderReceiptDocumentHtml(
  sale: {
    sale_number: string;
    sale_date: string;
    sale_time: string;
    cashier_name: string;
    customer_name?: string;
    subtotal: number;
    discount_amount: number;
    total_amount: number;
    amount_paid: number;
    change_amount: number;
    payment_method: string;
    sale_mode: string;
    items: Array<{ product_name: string; size: string; color: string; quantity: number; unit_price: number; subtotal: number }>;
  },
  s: Record<string, string>,
  roll: ThermalRollSpec
): string {
  const barcode = getBarcodeSvg(sale.sale_number);
  const compact = roll.paperMm <= 58;
  const baseFontPx = Math.round((compact ? 10.5 : 11.5) * roll.fontScale * 10) / 10;

  const rows = sale.items
    .map(
      (i) => `
      <tr>
        <td style="padding:3px 0;border-bottom:1px dashed #000;">
          <div style="font-weight:800;">${escapeHtml(i.product_name)}</div>
          <div style="font-size:${Math.max(8.5, baseFontPx - 2)}px;">${escapeHtml(i.color)} / ${escapeHtml(i.size)}</div>
        </td>
        <td style="text-align:center;border-bottom:1px dashed #000;font-weight:700;">${i.quantity}</td>
        <td style="text-align:left;border-bottom:1px dashed #000;font-weight:800;white-space:nowrap;">${i.subtotal.toLocaleString('fr-DZ')}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8">
  <style>
    ${getCairoFontCss()}
    @page { size: ${roll.paperMm}mm auto; margin: 0; }
    * { box-sizing: border-box; font-family: 'Cairo', Tahoma, Arial, sans-serif; color: #000 !important; -webkit-print-color-adjust: exact; }
    html, body {
      width: ${roll.printableMm}mm;
      margin: 0 auto;
      padding: 2mm ${roll.paddingMm}mm;
      font-size: ${baseFontPx}px;
      line-height: 1.38;
      background: #fff;
    }
    table { width: 100%; border-collapse: collapse; margin: 5px 0; font-size: ${baseFontPx}px; }
    .center { text-align: center; }
    .line { border-top: 1px dashed #000; margin: 5px 0; }
    .meta { font-size: ${Math.max(8.5, baseFontPx - 1.5)}px; display: flex; justify-content: space-between; gap: 4px; }
  </style></head><body>
    <div class="center">
      <div style="font-size:${Math.round(baseFontPx * 1.32)}px;font-weight:900;">${escapeHtml(s.store_name || 'EL GOLEA FASHION')}</div>
      ${s.store_address ? `<div style="font-size:${Math.max(8.5, baseFontPx - 2)}px;">${escapeHtml(s.store_address)}</div>` : ''}
      ${s.store_phone ? `<div style="font-size:${Math.max(8.5, baseFontPx - 2)}px;" dir="ltr">${escapeHtml(s.store_phone)}</div>` : ''}
    </div>
    <div class="line"></div>
    <div class="meta"><span>وصل: <b>${escapeHtml(sale.sale_number)}</b></span><span dir="ltr">${sale.sale_date} ${sale.sale_time}</span></div>
    <div class="meta"><span>البائع: ${escapeHtml(sale.cashier_name)}</span><span>${sale.sale_mode === 'exchange' ? 'تبديل مقاس' : escapeHtml(sale.payment_method)}</span></div>
    ${sale.customer_name ? `<div style="font-size:${Math.max(8.5, baseFontPx - 1.5)}px;">العميل: <b>${escapeHtml(sale.customer_name)}</b></div>` : ''}
    <table>
      <thead><tr style="border-bottom:1.5px solid #000;"><th style="text-align:right;padding-bottom:2px;">الصنف</th><th>ك</th><th style="text-align:left;">المجموع</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="line"></div>
    ${sale.discount_amount > 0 ? `<div style="display:flex;justify-content:space-between;"><span>الخصم:</span><b dir="ltr">-${sale.discount_amount.toLocaleString('fr-DZ')} دج</b></div>` : ''}
    <div style="display:flex;justify-content:space-between;font-size:${Math.round(baseFontPx * 1.25)}px;font-weight:900;">
      <span>الإجمالي:</span><span dir="ltr">${sale.total_amount.toLocaleString('fr-DZ')} دج</span>
    </div>
    <div style="display:flex;justify-content:space-between;font-size:${Math.max(8.5, baseFontPx - 1.5)}px;">
      <span>المدفوع: ${sale.amount_paid.toLocaleString('fr-DZ')}</span>
      <span>الباقي: ${sale.change_amount.toLocaleString('fr-DZ')}</span>
    </div>
    <div class="line"></div>
    <div class="center" style="margin-top:4px;max-width:92%;margin-inline:auto;">
      ${barcode}
      <div style="font-size:${Math.max(8.5, baseFontPx - 2)}px;font-weight:800;margin-top:2px;">${escapeHtml(sale.sale_number)}</div>
    </div>
    ${s.receipt_footer ? `<div class="center" style="font-size:${Math.max(8, baseFontPx - 2)}px;margin-top:4px;font-weight:700;">${escapeHtml(s.receipt_footer)}</div>` : ''}
    <div style="height:${roll.feedMm}mm;"></div>
  </body></html>`;
}

export function buildReceiptHtml(saleId: number): { html: string; roll: ThermalRollSpec; printerName?: string } {
  const sale = getSale(saleId) as Parameters<typeof renderReceiptDocumentHtml>[0] | null;
  if (!sale) throw new Error('الفاتورة غير موجودة');
  const s = getAllSettings();
  const roll = getThermalRollSpec(s);
  return { html: renderReceiptDocumentHtml(sale, s, roll), roll, printerName: s.printer_receipt_name };
}

export function getReceiptHtml(saleId: number): string {
  return buildReceiptHtml(saleId).html;
}

export async function printReceipt(saleId: number): Promise<boolean> {
  const { html, roll, printerName } = buildReceiptHtml(saleId);
  return printHtmlDocument(html, `receipt_${saleId}_${Date.now()}.html`, {
    width: roll.windowWidthPx,
    height: 700,
    dynamicRollWidthMicrons: roll.paperMm * 1000,
    extraFeedMm: roll.feedMm,
    printOptions: {
      silent: true,
      printBackground: false,
      color: false,
      margins: { marginType: 'none' },
      ...(printerName ? { deviceName: printerName } : {})
    }
  });
}

export async function printTestReceipt(): Promise<boolean> {
  const s = getAllSettings();
  const roll = getThermalRollSpec(s);
  const html = renderReceiptDocumentHtml(
    {
      sale_number: `TEST-${roll.paperMm}MM`,
      sale_date: new Date().toISOString().slice(0, 10),
      sale_time: new Date().toTimeString().slice(0, 5),
      cashier_name: 'معايرة الطابعة',
      customer_name: `عرض اللفة ${roll.paperMm}mm / الطباعة ${roll.printableMm}mm`,
      subtotal: 9500,
      discount_amount: 500,
      total_amount: 9000,
      amount_paid: 10000,
      change_amount: 1000,
      payment_method: 'نقداً',
      sale_mode: 'retail',
      items: [
        { product_name: 'قميص أوكسفورد كلاسيكي', color: 'أبيض', size: 'L', quantity: 1, unit_price: 3200, subtotal: 3200 },
        { product_name: 'جاكيت جلد كلاسيك', color: 'أسود', size: 'XL', quantity: 1, unit_price: 6300, subtotal: 6300 }
      ]
    },
    s,
    roll
  );
  return printHtmlDocument(html, `test_receipt_${Date.now()}.html`, {
    width: roll.windowWidthPx,
    height: 700,
    dynamicRollWidthMicrons: roll.paperMm * 1000,
    extraFeedMm: roll.feedMm,
    printOptions: {
      silent: true,
      printBackground: false,
      color: false,
      margins: { marginType: 'none' },
      ...(s.printer_receipt_name ? { deviceName: s.printer_receipt_name } : {})
    }
  });
}

const LABEL_DIMS: Record<string, [number, number]> = {
  '40x20mm': [40, 20],
  '40x30mm': [40, 30],
  '50x30mm': [50, 30],
  '58x40mm': [58, 40]
};

export async function printLabel(payload: {
  name: string;
  size: string;
  color: string;
  price: number;
  barcode: string;
  copies?: number;
}): Promise<boolean> {
  const s = getAllSettings();
  const [widthMm, heightMm] = LABEL_DIMS[s.label_paper_size || '40x20mm'] || [40, 20];
  const copies = Math.min(20, Math.max(1, payload.copies ?? 1));
  const svg = getBarcodeSvg(payload.barcode);
  const titlePx = widthMm >= 50 ? 10 : 8.5;
  const metaPx = widthMm >= 50 ? 8.5 : 7.5;

  const labels = Array.from({ length: copies })
    .map(
      () => `
      <div class="label">
        <div style="font-size:${titlePx}px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(payload.name)}</div>
        <div style="font-size:${metaPx}px;font-weight:700;">${escapeHtml(payload.color)} — ${escapeHtml(payload.size)} | ${payload.price.toLocaleString('fr-DZ')} دج</div>
        <div style="width:92%;margin:1px auto;">${svg}</div>
        <div style="font-size:${Math.max(6.5, metaPx - 1)}px;font-weight:700;letter-spacing:1px;">${escapeHtml(payload.barcode)}</div>
      </div>`
    )
    .join('');

  const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8">
  <style>
    ${getCairoFontCss()}
    @page { size: ${widthMm}mm ${heightMm}mm; margin: 0; }
    * { box-sizing: border-box; font-family: 'Cairo', Arial, sans-serif; color: #000 !important; }
    body { margin: 0; padding: 0; background: #fff; }
    .label { width: ${widthMm}mm; height: ${heightMm}mm; padding: 1.5mm; text-align: center; page-break-after: always; display: flex; flex-direction: column; justify-content: center; }
  </style></head><body>${labels}</body></html>`;

  return printHtmlDocument(html, `label_${Date.now()}.html`, {
    width: Math.round(widthMm * 4),
    height: Math.round(heightMm * 4),
    printOptions: {
      silent: true,
      printBackground: false,
      color: false,
      margins: { marginType: 'none' },
      pageSize: { width: widthMm * 1000, height: heightMm * 1000 },
      ...(s.printer_label_name ? { deviceName: s.printer_label_name } : {})
    }
  });
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderWatermarkHtml(s: Record<string, string>, fontSizePx = 56): string {
  if (s.watermark_enabled === '0') return '';
  const opacity = Math.min(0.35, Math.max(0.03, Number(s.watermark_opacity) || 0.08));
  const imgData = (s.watermark_image_data || '').trim();
  if (imgData.startsWith('data:image/')) {
    return `<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:0;overflow:hidden;"><img src="${imgData}" style="max-width:65%;max-height:55%;object-fit:contain;opacity:${opacity};transform:rotate(-24deg);" /></div>`;
  }
  const text = (s.watermark_text || s.store_name || 'EL GOLEA FASHION').trim();
  if (!text) return '';
  return `<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:0;overflow:hidden;"><span style="font-size:${fontSizePx}px;font-weight:900;color:#0b1220;opacity:${opacity};transform:rotate(-30deg);white-space:nowrap;letter-spacing:3px;border:4px solid #0b1220;padding:8px 26px;border-radius:18px;">${escapeHtml(text)}</span></div>`;
}

export function buildVipWholesaleHtml(invoiceId: number): { html: string; invoiceNumber: string } {
  const inv = getWholesaleInvoice(invoiceId) as {
    invoice_number: string;
    invoice_date: string;
    status: 'proforma' | 'validated' | 'cancelled';
    customer_name?: string;
    customer_phone?: string;
    customer_address?: string;
    customer_rc?: string;
    customer_nif?: string;
    customer_nis?: string;
    customer_art?: string;
    subtotal: number;
    discount_amount: number;
    total_amount: number;
    amount_paid: number;
    notes?: string;
    items: Array<{ product_name: string; size: string; color: string; series_count: number; quantity: number; unit_price: number; subtotal: number }>;
  } | null;
  if (!inv) throw new Error('فاتورة الجملة غير موجودة');

  const s = getAllSettings();
  const barcode = getBarcodeSvg(inv.invoice_number);
  const isProforma = inv.status === 'proforma';
  const isCancelled = inv.status === 'cancelled';
  const docTitleAr = isProforma ? 'فاتورة أولية VIP' : isCancelled ? 'فاتورة ملغاة' : 'فاتورة جملة معتمدة';
  const docTitleFr = isProforma ? 'FACTURE PROFORMA VIP' : isCancelled ? 'FACTURE ANNULÉE' : 'FACTURE DE GROS VIP';
  const badgeColor = isProforma ? '#f59e0b' : isCancelled ? '#ef4444' : '#10b981';

  const storeFiscal = [
    s.store_rc ? `RC: ${escapeHtml(s.store_rc)}` : '',
    s.store_nif ? `NIF: ${escapeHtml(s.store_nif)}` : '',
    s.store_nis ? `NIS: ${escapeHtml(s.store_nis)}` : '',
    s.store_art ? `ART: ${escapeHtml(s.store_art)}` : ''
  ]
    .filter(Boolean)
    .join(' • ');

  const custFiscal = [
    inv.customer_rc ? `RC: ${escapeHtml(inv.customer_rc)}` : '',
    inv.customer_nif ? `NIF: ${escapeHtml(inv.customer_nif)}` : '',
    inv.customer_nis ? `NIS: ${escapeHtml(inv.customer_nis)}` : '',
    inv.customer_art ? `ART: ${escapeHtml(inv.customer_art)}` : ''
  ]
    .filter(Boolean)
    .join(' • ');

  const rows = inv.items
    .map(
      (i, idx) => `
      <tr>
        <td style="text-align:center;color:#64748b;">${idx + 1}</td>
        <td><b>${escapeHtml(i.product_name)}</b></td>
        <td style="text-align:center;">${escapeHtml(i.color)} / <b>${escapeHtml(i.size)}</b></td>
        <td style="text-align:center;">${i.series_count || '—'}</td>
        <td style="text-align:center;font-weight:800;">${i.quantity}</td>
        <td style="text-align:left;">${i.unit_price.toLocaleString('fr-DZ')} دج</td>
        <td style="text-align:left;font-weight:800;">${i.subtotal.toLocaleString('fr-DZ')} دج</td>
      </tr>`
    )
    .join('');

  const remaining = Math.max(0, inv.total_amount - inv.amount_paid);
  const watermarkLayer = renderWatermarkHtml(s, 58);

  const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8">
  <style>
    ${getCairoFontCss()}
    @page { size: A4; margin: 10mm; }
    * { box-sizing: border-box; font-family: 'Cairo', Tahoma, Arial, sans-serif; }
    body { margin: 0; color: #0b1220; font-size: 12px; background: #fff; }
    .sheet { position: relative; border: 2px solid #0b1220; border-radius: 14px; overflow: hidden; min-height: 270mm; display: flex; flex-direction: column; justify-content: space-between; }
    .layer { position: relative; z-index: 1; }
    .vip-top {
      background: linear-gradient(135deg, #090e1c 0%, #172554 100%);
      color: #f8fafc;
      padding: 16px 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 4px solid #d4af37;
    }
    .seal {
      width: 48px; height: 48px; border-radius: 12px;
      background: linear-gradient(135deg, #f59e0b 0%, #d4af37 100%);
      color: #090e1c; font-weight: 900; font-size: 18px;
      display: flex; align-items: center; justify-content: center;
      border: 1.5px solid rgba(255,255,255,0.45);
    }
    .status-pill {
      display: inline-block; padding: 4px 12px; border-radius: 999px;
      font-weight: 900; font-size: 11px; color: #090e1c; background: ${badgeColor};
    }
    .cards { display: grid; grid-template-columns: 1.2fr 0.8fr; gap: 12px; margin-top: 14px; }
    .card { border: 1px solid #cbd5e1; border-radius: 12px; padding: 10px 14px; background: rgba(248,250,252,0.86); line-height: 1.65; }
    .card-title { font-size: 10.5px; font-weight: 800; color: #1e3a8a; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin-bottom: 6px; }
    table.inv { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 11.5px; background: rgba(255,255,255,0.88); }
    table.inv th { background: #0b1220; color: #f8fafc; padding: 8px; font-weight: 800; }
    table.inv td { border-bottom: 1px solid #e2e8f0; padding: 7px 8px; }
    table.inv tr:nth-child(even) td { background: rgba(248,250,252,0.75); }
    .summary-grid { display: grid; grid-template-columns: 1.2fr 1fr; gap: 14px; margin-top: 14px; align-items: start; }
    .totals-box {
      border: 2px solid #0b1220; border-right: 6px solid #d4af37; border-radius: 12px;
      padding: 12px 14px; background: rgba(255,251,235,0.88);
    }
    .tot-row { display: flex; justify-content: space-between; padding: 3px 0; font-size: 12px; }
    .tot-grand { border-top: 1.5px solid #cbd5e1; margin-top: 6px; padding-top: 6px; font-size: 17px; font-weight: 900; color: #0b1220; }
    .footer-sign { border-top: 1px dashed #94a3b8; margin-top: 18px; padding: 12px 20px; display: flex; justify-content: space-between; font-size: 11px; color: #475569; }
  </style></head><body>
    <div class="sheet">
      ${watermarkLayer}
      <div class="layer">
        <div class="vip-top">
          <div style="display:flex;align-items:center;gap:12px;">
            <div class="seal">EG</div>
            <div>
              <div style="font-size:20px;font-weight:900;">${escapeHtml(s.store_name || 'EL GOLEA FASHION')}</div>
              <div style="font-size:11px;color:#cbd5e1;">${escapeHtml(s.store_address || '')} • هاتف: <span dir="ltr">${escapeHtml(s.store_phone || '')}</span></div>
              ${storeFiscal ? `<div style="font-size:10px;color:#fbbf24;margin-top:2px;">${storeFiscal}</div>` : ''}
            </div>
          </div>
          <div style="text-align:left;">
            <span class="status-pill">${docTitleAr}</span>
            <div style="font-size:12px;font-weight:800;color:#e2e8f0;margin-top:5px;">${docTitleFr}</div>
            <div style="font-size:11px;color:#cbd5e1;">رقم: <b>${escapeHtml(inv.invoice_number)}</b> • ${inv.invoice_date}</div>
          </div>
        </div>

        <div style="padding:14px 20px;">
          <div class="cards">
            <div class="card">
              <div class="card-title">بيانات الزبون / التاجر (CLIENT VIP)</div>
              <div style="font-size:14px;font-weight:900;">${escapeHtml(inv.customer_name || 'زبون جملة عام')}</div>
              <div>الهاتف: <b dir="ltr">${escapeHtml(inv.customer_phone || '—')}</b> • العنوان: ${escapeHtml(inv.customer_address || '—')}</div>
              ${custFiscal ? `<div style="font-size:10px;color:#475569;margin-top:3px;">${custFiscal}</div>` : ''}
            </div>
            <div class="card" style="text-align:center;display:flex;flex-direction:column;justify-content:center;background:#fff;">
              ${barcode}
              <div style="font-size:11px;font-weight:800;letter-spacing:1px;margin-top:4px;">${escapeHtml(inv.invoice_number)}</div>
            </div>
          </div>

          <table class="inv">
            <thead>
              <tr>
                <th style="width:32px;">#</th>
                <th style="text-align:right;">الموديل / السلعة</th>
                <th>اللون والمقاس</th>
                <th>عدد السيريات</th>
                <th>الكمية</th>
                <th style="text-align:left;">سعر الوحدة</th>
                <th style="text-align:left;">المجموع الفرعي</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>

          <div class="summary-grid">
            <div class="card">
              <div class="card-title">الشروط والملاحظات</div>
              ${isProforma
                ? '<div style="font-weight:700;color:#92400e;">• هذه الفاتورة الأولية (Proforma) عبارة عن عرض سعر مبدئي صالح لمدة 15 يوماً ولا تُخصم السلع من المخزون إلا بعد الاعتماد النهائي.</div>'
                : '<div style="font-weight:700;color:#065f46;">• فاتورة جملة معتمدة رسمياً ومخصومة من المخزون.</div>'}
              <div style="margin-top:4px;">• العملة المعتمدة: الدينار الجزائري (DZD).</div>
              ${inv.notes ? `<div style="margin-top:4px;">• ملاحظة: ${escapeHtml(inv.notes)}</div>` : ''}
            </div>

            <div class="totals-box">
              <div class="tot-row"><span>المجموع الخام:</span><b dir="ltr">${(inv.subtotal ?? inv.total_amount).toLocaleString('fr-DZ')} دج</b></div>
              ${inv.discount_amount > 0 ? `<div class="tot-row" style="color:#b45309;"><span>خصم تجاري VIP:</span><b dir="ltr">-${inv.discount_amount.toLocaleString('fr-DZ')} دج</b></div>` : ''}
              <div class="tot-row tot-grand"><span>الصافي للدفع:</span><span dir="ltr">${inv.total_amount.toLocaleString('fr-DZ')} <small style="color:#b45309;">دج</small></span></div>
              <div class="tot-row" style="color:#059669;margin-top:4px;"><span>المدفوع:</span><b dir="ltr">${inv.amount_paid.toLocaleString('fr-DZ')} دج</b></div>
              <div class="tot-row" style="color:${remaining > 0 ? '#dc2626' : '#059669'};"><span>المتبقي:</span><b dir="ltr">${remaining.toLocaleString('fr-DZ')} دج</b></div>
            </div>
          </div>
        </div>
      </div>

      <div class="layer footer-sign">
        <div>توقيع وختم المؤسسة (${escapeHtml(s.store_name || 'EL GOLEA FASHION')}): ..............................</div>
        <div>توقيع المستلم بالاستلام والموافقة: ..............................</div>
      </div>
    </div>
  </body></html>`;

  return { html, invoiceNumber: inv.invoice_number };
}

export function getWholesaleInvoiceHtml(invoiceId: number): string {
  return buildVipWholesaleHtml(invoiceId).html;
}

export async function printWholesaleInvoice(invoiceId: number): Promise<boolean> {
  const s = getAllSettings();
  const { html, invoiceNumber } = buildVipWholesaleHtml(invoiceId);
  return printHtmlDocument(html, `vip_wholesale_${invoiceNumber}.html`, {
    width: 900,
    height: 1180,
    printOptions: {
      silent: true,
      printBackground: true,
      pageSize: 'A4',
      ...(s.printer_invoice_name ? { deviceName: s.printer_invoice_name } : {})
    }
  });
}

async function exportHtmlToPdf(opts: {
  html: string;
  dialogTitle: string;
  defaultFilename: string;
  pageSize: 'A4' | 'A5';
  width: number;
  height: number;
  parentWindow?: electron.BrowserWindow | null;
}): Promise<{ saved: boolean; filePath?: string }> {
  const saveOpts: electron.SaveDialogOptions = {
    title: opts.dialogTitle,
    defaultPath: path.join(electron.app.getPath('documents'), opts.defaultFilename),
    filters: [{ name: 'PDF Document', extensions: ['pdf'] }]
  };
  const saveRes = opts.parentWindow
    ? await electron.dialog.showSaveDialog(opts.parentWindow, saveOpts)
    : await electron.dialog.showSaveDialog(saveOpts);
  if (saveRes.canceled || !saveRes.filePath) return { saved: false };

  const tmpPath = path.join(os.tmpdir(), `vip_pdf_${Date.now()}.html`);
  fs.writeFileSync(tmpPath, opts.html, 'utf-8');
  const win = new electron.BrowserWindow({
    show: false,
    width: opts.width,
    height: opts.height,
    webPreferences: { nodeIntegration: false, contextIsolation: true }
  });
  try {
    await win.loadFile(tmpPath);
    const pdfBuf = await win.webContents.printToPDF({ pageSize: opts.pageSize, printBackground: true });
    fs.writeFileSync(saveRes.filePath, pdfBuf);
    void electron.shell.openPath(saveRes.filePath);
    return { saved: true, filePath: saveRes.filePath };
  } finally {
    win.close();
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {}
  }
}

export async function exportWholesaleInvoicePdf(
  invoiceId: number,
  parentWindow?: electron.BrowserWindow | null
): Promise<{ saved: boolean; filePath?: string }> {
  const { html, invoiceNumber } = buildVipWholesaleHtml(invoiceId);
  return exportHtmlToPdf({
    html,
    dialogTitle: 'حفظ الفاتورة VIP كملف PDF',
    defaultFilename: `VIP-Invoice-${invoiceNumber}.pdf`,
    pageSize: 'A4',
    width: 900,
    height: 1180,
    parentWindow
  });
}

export function buildVipBordereauHtml(orderId: number): { html: string; orderNumber: string } {
  const order = getOrder(orderId) as {
    order_number: string;
    customer_name: string;
    customer_phone: string;
    wilaya: string;
    commune: string;
    address?: string | null;
    delivery_company: string;
    delivery_type?: string;
    tracking_code?: string | null;
    source?: string;
    shipping_fee: number;
    shipping_paid_by?: string;
    discount_amount?: number;
    subtotal: number;
    total_amount: number;
    notes?: string | null;
    created_at: string;
    items: Array<{ product_name: string; size: string; color: string; quantity: number; unit_price: number }>;
  } | null;
  if (!order) throw new Error('الطلبية غير موجودة');

  const s = getAllSettings();
  const codeText = order.tracking_code || order.order_number;
  const barcode = getBarcodeSvg(codeText);
  const typeLabel = order.delivery_type === 'desk' ? 'استلام من المكتب • STOP DESK' : 'توصيل للمنزل • DOMICILE';
  const issueDate = String(order.created_at || new Date().toISOString()).slice(0, 16).replace('T', ' ');
  const wilayaParts = order.wilaya.split(' - ');
  const wilayaNum = wilayaParts[0] || '';
  const wilayaName = wilayaParts[1] || order.wilaya;

  const itemRows = order.items
    .map(
      (i, idx) => `
      <tr>
        <td style="text-align:center;color:#64748b;">${idx + 1}</td>
        <td><b>${i.product_name}</b></td>
        <td style="text-align:center;">${i.color} / <b>${i.size}</b></td>
        <td style="text-align:center;font-weight:800;">×${i.quantity}</td>
        <td style="text-align:left;font-weight:700;">${((i.unit_price || 0) * i.quantity).toLocaleString('fr-DZ')} دج</td>
      </tr>`
    )
    .join('');

  const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8">
  <style>
    ${getCairoFontCss()}
    @page { size: A5; margin: 6mm; }
    * { box-sizing: border-box; font-family: 'Cairo', Tahoma, Arial, sans-serif; }
    body { font-family: 'Cairo', Tahoma, Arial, sans-serif; color: #0b1220; font-size: 11px; margin: 0; background: #fff; }
    .vip-sheet { border: 2px solid #0b1220; border-radius: 12px; overflow: hidden; background: #fff; }
    .vip-header {
      background: linear-gradient(135deg, #090e1c 0%, #172554 100%);
      color: #f8fafc;
      padding: 10px 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 3px solid #d4af37;
    }
    .vip-brand { display: flex; align-items: center; gap: 10px; }
    .vip-seal {
      width: 38px; height: 38px; border-radius: 10px;
      background: linear-gradient(135deg, #f59e0b 0%, #d4af37 100%);
      color: #090e1c; font-weight: 900; font-size: 15px;
      display: flex; align-items: center; justify-content: center;
      border: 1px solid rgba(255,255,255,0.4);
    }
    .vip-badge {
      background: linear-gradient(135deg, #f59e0b, #fbbf24);
      color: #090e1c;
      font-weight: 900;
      font-size: 10px;
      padding: 3px 10px;
      border-radius: 999px;
      letter-spacing: 0.4px;
      display: inline-block;
    }
    .vip-body { padding: 10px 12px; }
    .route-strip {
      display: flex; justify-content: space-between; align-items: center; gap: 8px;
      background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 8px 10px;
    }
    .wilaya-badge {
      display: flex; align-items: center; gap: 8px;
    }
    .wilaya-num {
      background: #0b1220; color: #fbbf24; font-weight: 900; font-size: 17px;
      padding: 4px 10px; border-radius: 8px; min-width: 42px; text-align: center;
    }
    .barcode-box {
      margin: 8px 0; padding: 7px 10px; border: 1px dashed #94a3b8; border-radius: 10px; text-align: center; background: #fff;
    }
    .cards-2 { display: grid; grid-template-columns: 1fr 1.35fr; gap: 8px; margin-top: 8px; }
    .info-card {
      border: 1px solid #cbd5e1; border-radius: 10px; padding: 8px 10px; background: #f8fafc; line-height: 1.55;
    }
    .info-title {
      font-size: 10px; font-weight: 800; color: #1e3a8a; border-bottom: 1px solid #e2e8f0;
      padding-bottom: 3px; margin-bottom: 4px;
    }
    table.items { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 10.5px; }
    table.items th { background: #0b1220; color: #f8fafc; padding: 5px 6px; font-weight: 800; }
    table.items td { border-bottom: 1px solid #e2e8f0; padding: 5px 6px; }
    table.items tr:nth-child(even) td { background: #f8fafc; }
    .cod-vip {
      margin-top: 8px;
      border: 2px solid #0b1220;
      border-right: 6px solid #d4af37;
      border-radius: 10px;
      padding: 8px 12px;
      background: linear-gradient(90deg, #fffbeb 0%, #ffffff 65%);
      display: flex; justify-content: space-between; align-items: center;
    }
    .stub {
      margin-top: 8px; border-top: 1.5px dashed #64748b; padding-top: 6px;
      display: flex; justify-content: space-between; align-items: center; font-size: 9.5px; color: #475569;
    }
  </style></head><body>
    <div class="vip-sheet">
      <div class="vip-header">
        <div class="vip-brand">
          <div class="vip-seal">EG</div>
          <div>
            <div style="font-size:15px;font-weight:900;letter-spacing:0.5px;">${s.store_name || 'EL GOLEA FASHION'}</div>
            <div style="font-size:9.5px;color:#cbd5e1;">VIP BOUTIQUE EXPRESS • ${issueDate}</div>
          </div>
        </div>
        <div style="text-align:left;">
          <span class="vip-badge">VIP PRIORITY • طرد مميز</span>
          <div style="font-size:10px;color:#e2e8f0;margin-top:3px;font-weight:700;">${order.delivery_company}</div>
        </div>
      </div>

      <div class="vip-body">
        <div class="route-strip">
          <div class="wilaya-badge">
            <div class="wilaya-num">${wilayaNum}</div>
            <div>
              <div style="font-size:13px;font-weight:900;">${wilayaName}</div>
              <div style="font-size:10px;color:#475569;">البلدية: <b>${order.commune}</b></div>
            </div>
          </div>
          <div style="text-align:left;">
            <div style="background:#1e3a8a;color:#fff;padding:3px 9px;border-radius:7px;font-weight:800;font-size:10px;">
              ${typeLabel}
            </div>
            <div style="font-size:10px;color:#475569;margin-top:3px;">طلب رقم: <b>${order.order_number}</b></div>
          </div>
        </div>

        <div class="barcode-box">
          ${barcode}
          <div style="font-size:11px;font-weight:900;letter-spacing:1px;margin-top:2px;">${codeText}</div>
        </div>

        <div class="cards-2">
          <div class="info-card">
            <div class="info-title">بيانات المُرسِل (المتجر)</div>
            <div><b>${s.store_name || 'EL GOLEA FASHION'}</b></div>
            <div>الهاتف: <b dir="ltr">${s.store_phone || '—'}</b></div>
            <div style="font-size:9.5px;color:#475569;">${s.store_address || ''}</div>
          </div>
          <div class="info-card" style="background:#fff;border-color:#94a3b8;">
            <div class="info-title">بيانات المُستلِم VIP</div>
            <div style="font-size:12.5px;font-weight:900;">${order.customer_name}</div>
            <div style="font-size:13px;font-weight:900;color:#1e3a8a;" dir="ltr">${order.customer_phone}</div>
            ${order.address ? `<div style="font-size:10px;color:#334155;">العنوان: ${order.address}</div>` : ''}
          </div>
        </div>

        <table class="items">
          <thead>
            <tr>
              <th style="width:28px;">#</th>
              <th style="text-align:right;">الموديل / القطعة</th>
              <th>اللون والمقاس</th>
              <th>الكمية</th>
              <th style="text-align:left;">المبلغ</th>
            </tr>
          </thead>
          <tbody>${itemRows}</tbody>
        </table>

        <div class="cod-vip">
          <div>
            <div style="font-size:10px;font-weight:800;color:#92400e;">المبلغ المطلوب عند الاستلام (COD)</div>
            <div style="font-size:9.5px;color:#475569;">
              ${order.shipping_paid_by === 'store' ? 'شامل توصيل مجاني VIP على حساب المتجر' : `يشمل التوصيل (${order.shipping_fee.toLocaleString('fr-DZ')} دج)`}
              ${order.discount_amount && order.discount_amount > 0 ? ` • خصم VIP: -${order.discount_amount.toLocaleString('fr-DZ')} دج` : ''}
            </div>
          </div>
          <div style="font-size:21px;font-weight:900;color:#0b1220;">
            ${order.total_amount.toLocaleString('fr-DZ')} <span style="font-size:13px;color:#b45309;">دج</span>
          </div>
        </div>

        <div style="margin-top:6px;padding:5px 8px;border-radius:8px;background:#f8fafc;border:1px solid #e2e8f0;font-size:9.5px;color:#334155;">
          <b>تعليمات VIP للموزّع:</b> طرد أزياء فاخر — يرجى الاتصال بالزبون قبل التسليم وحفظ الطرد في مكان جاف.
          ${order.notes ? `<br/><b>ملاحظة العميل:</b> ${order.notes}` : ''}
        </div>

        <div class="stub">
          <span>توقيع المستلم: ........................</span>
          <span>قسيمة المتابعة: <b>${order.order_number}</b> • ${order.customer_name} • <b>${order.total_amount.toLocaleString('fr-DZ')} دج</b></span>
        </div>
      </div>
    </div>
  </body></html>`;

  return { html, orderNumber: order.order_number };
}

export function getOrderBordereauHtml(orderId: number): string {
  return buildVipBordereauHtml(orderId).html;
}

export async function printOrderBordereau(orderId: number): Promise<boolean> {
  const s = getAllSettings();
  const { html, orderNumber } = buildVipBordereauHtml(orderId);
  return printHtmlDocument(html, `vip_bordereau_${orderNumber}.html`, {
    width: 660,
    height: 920,
    printOptions: {
      silent: true,
      printBackground: true,
      pageSize: 'A5',
      ...(s.printer_invoice_name ? { deviceName: s.printer_invoice_name } : {})
    }
  });
}

export async function exportOrderBordereauPdf(
  orderId: number,
  parentWindow?: electron.BrowserWindow | null
): Promise<{ saved: boolean; filePath?: string }> {
  const { html, orderNumber } = buildVipBordereauHtml(orderId);
  return exportHtmlToPdf({
    html,
    dialogTitle: 'حفظ بوليصة VIP كملف PDF',
    defaultFilename: `VIP-Bordereau-${orderNumber}.pdf`,
    pageSize: 'A5',
    width: 660,
    height: 920,
    parentWindow
  });
}
