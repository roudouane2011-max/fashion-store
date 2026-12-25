export type StudioWhiteMode = 'auto_whiten' | 'soft_frame';

export interface StudioWhiteOptions {
  mode: StudioWhiteMode;
  tolerance: number;
  feather: number;
  brightness: number;
  contrast: number;
  shadow: boolean;
}

export const DEFAULT_STUDIO_OPTIONS: StudioWhiteOptions = {
  mode: 'auto_whiten',
  tolerance: 36,
  feather: 14,
  brightness: 4,
  contrast: 6,
  shadow: true
};

function loadHtmlImage(source: string | File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onerror = () => reject(new Error('تعذر تحميل الصورة للمعالجة'));
    if (typeof source === 'string') {
      img.onload = () => resolve(img);
      img.src = source;
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
    reader.onload = () => {
      img.onload = () => resolve(img);
      img.src = String(reader.result);
    };
    reader.readAsDataURL(source);
  });
}

function perceptualDist(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(0.3 * dr * dr + 0.59 * dg * dg + 0.11 * db * db);
}

function median(values: number[]): number {
  if (values.length === 0) return 255;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function estimateBorderRgb(data: Uint8ClampedArray, w: number, h: number): [number, number, number] {
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  const stepX = Math.max(1, Math.floor(w / 40));
  const stepY = Math.max(1, Math.floor(h / 40));

  for (let x = 0; x < w; x += stepX) {
    for (const y of [0, 1, h - 2, h - 1]) {
      const idx = (y * w + x) * 4;
      if (data[idx + 3] > 20) {
        rs.push(data[idx]);
        gs.push(data[idx + 1]);
        bs.push(data[idx + 2]);
      }
    }
  }
  for (let y = 0; y < h; y += stepY) {
    for (const x of [0, 1, w - 2, w - 1]) {
      const idx = (y * w + x) * 4;
      if (data[idx + 3] > 20) {
        rs.push(data[idx]);
        gs.push(data[idx + 1]);
        bs.push(data[idx + 2]);
      }
    }
  }
  return [median(rs), median(gs), median(bs)];
}

function extractEdgeConnectedForeground(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  tolerance: number,
  feather: number
): { minX: number; minY: number; maxX: number; maxY: number; fgCount: number } {
  const total = w * h;
  const bgMask = new Uint8Array(total);
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const [refR, refG, refB] = estimateBorderRgb(data, w, h);
  const maxRefDist = tolerance * 1.25;
  const maxStepDist = Math.max(12, tolerance * 0.6);

  const enqueueIfBg = (x: number, y: number, prevIdx: number): void => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const p = y * w + x;
    if (visited[p]) return;
    const i = p * 4;
    if (data[i + 3] < 24) {
      visited[p] = 1;
      bgMask[p] = 1;
      queue[tail++] = p;
      return;
    }
    const dRef = perceptualDist(data[i], data[i + 1], data[i + 2], refR, refG, refB);
    let dStep = 0;
    if (prevIdx >= 0) {
      const pi = prevIdx * 4;
      dStep = perceptualDist(data[i], data[i + 1], data[i + 2], data[pi], data[pi + 1], data[pi + 2]);
    }
    if (dRef <= maxRefDist && dStep <= maxStepDist) {
      visited[p] = 1;
      bgMask[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    enqueueIfBg(x, 0, -1);
    enqueueIfBg(x, h - 1, -1);
  }
  for (let y = 1; y < h - 1; y++) {
    enqueueIfBg(0, y, -1);
    enqueueIfBg(w - 1, y, -1);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    enqueueIfBg(x + 1, y, p);
    enqueueIfBg(x - 1, y, p);
    enqueueIfBg(x, y + 1, p);
    enqueueIfBg(x, y - 1, p);
  }

  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  let fgCount = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const i = p * 4;
      if (bgMask[p]) {
        data[i + 3] = 0;
        continue;
      }

      // Soft edge feathering for pixels directly touching the background mask
      const touchesBg =
        (x > 0 && bgMask[p - 1]) ||
        (x < w - 1 && bgMask[p + 1]) ||
        (y > 0 && bgMask[p - w]) ||
        (y < h - 1 && bgMask[p + w]);

      if (touchesBg && feather > 0) {
        const dRef = perceptualDist(data[i], data[i + 1], data[i + 2], refR, refG, refB);
        const alphaRatio = Math.min(1, Math.max(0.18, (dRef - tolerance * 0.5) / Math.max(8, feather)));
        data[i + 3] = Math.round(data[i + 3] * alphaRatio);
      }

      if (data[i + 3] > 35) {
        fgCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  return { minX, minY, maxX, maxY, fgCount };
}

export async function processToWhiteStudio(
  source: string | File,
  partialOpts?: Partial<StudioWhiteOptions>
): Promise<string> {
  const opts: StudioWhiteOptions = { ...DEFAULT_STUDIO_OPTIONS, ...partialOpts };
  const img = await loadHtmlImage(source);

  const workMax = 680;
  const scale = Math.min(1, workMax / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = w;
  workCanvas.height = h;
  const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!wCtx) throw new Error('تعذر تهيئة محرك الصور');

  wCtx.filter = `brightness(${100 + opts.brightness}%) contrast(${100 + opts.contrast}%) saturate(104%)`;
  wCtx.drawImage(img, 0, 0, w, h);
  wCtx.filter = 'none';

  const outSize = 800;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = outSize;
  outCanvas.height = outSize;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) throw new Error('تعذر إنشاء اللوحة النهائية');

  // Crisp pure white studio backdrop
  outCtx.fillStyle = '#FFFFFF';
  outCtx.fillRect(0, 0, outSize, outSize);

  let sx = 0;
  let sy = 0;
  let sw = w;
  let sh = h;

  if (opts.mode === 'auto_whiten') {
    const imgData = wCtx.getImageData(0, 0, w, h);
    const bounds = extractEdgeConnectedForeground(imgData.data, w, h, opts.tolerance, opts.feather);
    wCtx.putImageData(imgData, 0, 0);

    if (bounds.fgCount > w * h * 0.03 && bounds.maxX > bounds.minX && bounds.maxY > bounds.minY) {
      sx = Math.max(0, bounds.minX - 2);
      sy = Math.max(0, bounds.minY - 2);
      sw = Math.min(w - sx, bounds.maxX - bounds.minX + 5);
      sh = Math.min(h - sy, bounds.maxY - bounds.minY + 5);
    }
  }

  const padding = Math.round(outSize * 0.085);
  const avail = outSize - padding * 2;
  const fitScale = Math.min(avail / sw, avail / sh);
  const dw = Math.round(sw * fitScale);
  const dh = Math.round(sh * fitScale);
  const dx = Math.round((outSize - dw) / 2);
  const dy = Math.round((outSize - dh) / 2);

  if (opts.shadow) {
    outCtx.save();
    outCtx.shadowColor = 'rgba(15, 23, 42, 0.16)';
    outCtx.shadowBlur = 24;
    outCtx.shadowOffsetX = 0;
    outCtx.shadowOffsetY = 10;
    outCtx.drawImage(workCanvas, sx, sy, sw, sh, dx, dy, dw, dh);
    outCtx.restore();
  } else {
    outCtx.drawImage(workCanvas, sx, sy, sw, sh, dx, dy, dw, dh);
  }

  return outCanvas.toDataURL('image/jpeg', 0.9);
}
