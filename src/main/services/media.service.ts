import fs from 'fs';
import path from 'path';
import { getDB } from '../db/database';

let mediaDir = '';
let seedDir = '';

export function initMediaStorage(userDataPath: string, appPath: string): string {
  mediaDir = path.join(userDataPath, 'media', 'products');
  seedDir = path.join(appPath, 'resources', 'seed-media');
  fs.mkdirSync(mediaDir, { recursive: true });
  return mediaDir;
}

export function getMediaDir(): string {
  return mediaDir;
}

export function ensureSeedMediaFile(filename: string): string | null {
  if (!mediaDir || !seedDir) return null;
  const safeName = path.basename(filename);
  const dest = path.join(mediaDir, safeName);
  if (fs.existsSync(dest)) return safeName;
  const src = path.join(seedDir, safeName);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dest);
    return safeName;
  }
  return null;
}

export function resolveMediaFile(filename: string): string | null {
  if (!mediaDir || !filename) return null;
  const safeName = path.basename(filename);
  if (!safeName || safeName === '.' || safeName === '..') return null;
  const target = path.join(mediaDir, safeName);
  return fs.existsSync(target) ? target : null;
}

function removeOldCustomImage(productId: number): void {
  const row = getDB().prepare('SELECT image_path FROM products WHERE id = ?').get(productId) as
    | { image_path: string | null }
    | undefined;
  if (row?.image_path && row.image_path.startsWith('prod-')) {
    const oldPath = resolveMediaFile(row.image_path);
    if (oldPath) {
      try {
        fs.unlinkSync(oldPath);
      } catch {}
    }
  }
}

export function saveProductImageFromBuffer(productId: number, ext: string, buf: Buffer): string {
  if (!mediaDir) throw new Error('مجلد الوسائط غير مهيأ');
  const cleanExt = ext.toLowerCase().replace(/[^a-z0-9]/g, '');
  const finalExt = ['jpg', 'jpeg', 'png', 'webp'].includes(cleanExt) ? cleanExt : 'jpg';
  const filename = `prod-${productId}-${Date.now()}.${finalExt}`;
  removeOldCustomImage(productId);
  fs.writeFileSync(path.join(mediaDir, filename), buf);
  getDB().prepare('UPDATE products SET image_path = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(filename, productId);
  return filename;
}

export function saveProductImageFromFile(productId: number, srcPath: string): string {
  const buf = fs.readFileSync(srcPath);
  const ext = path.extname(srcPath).slice(1) || 'jpg';
  return saveProductImageFromBuffer(productId, ext, buf);
}

function parseImageDataUrl(dataUrl: string): { ext: string; buf: Buffer } {
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) throw new Error('صيغة الصورة غير مدعومة (PNG / JPG / WebP فقط)');
  const buf = Buffer.from(match[2].replace(/\s/g, ''), 'base64');
  if (buf.byteLength > 8 * 1024 * 1024) throw new Error('حجم الصورة يتجاوز الحد المسموح (8 ميغابايت)');
  const cleanExt = match[1].toLowerCase().replace(/[^a-z0-9]/g, '');
  const ext = ['jpg', 'jpeg', 'png', 'webp'].includes(cleanExt) ? cleanExt : 'jpg';
  return { ext, buf };
}

export function saveProductImageFromDataUrl(productId: number, dataUrl: string): string {
  const { ext, buf } = parseImageDataUrl(dataUrl);
  return saveProductImageFromBuffer(productId, ext, buf);
}

export function saveTemplateImageFromDataUrl(dataUrl: string): string {
  if (!mediaDir) throw new Error('مجلد الوسائط غير مهيأ');
  const { ext, buf } = parseImageDataUrl(dataUrl);
  const filename = `tpl-${Date.now()}.${ext}`;
  fs.writeFileSync(path.join(mediaDir, filename), buf);
  return filename;
}

export function clearProductImage(productId: number): void {
  removeOldCustomImage(productId);
  getDB().prepare('UPDATE products SET image_path = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(productId);
}
