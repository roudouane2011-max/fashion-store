import fs from "fs";
import http from "http";
import os from "os";
import path from "path";
import { getSetting, setSetting } from "../db/database";
import {
  getOrderBordereauHtml,
  getReceiptHtml,
  printOrderBordereau,
  printReceipt,
} from "../printing/printer";
import { listLoginProfiles, login } from "../services/auth.service";
import {
  adjustVariantStock,
  getVariantByBarcode,
  listProducts,
  listProductTemplates,
  saveProduct,
} from "../services/catalog.service";
import { getLicenseStatus } from "../services/license.service";
import {
  resolveMediaFile,
  saveProductImageFromDataUrl,
} from "../services/media.service";
import {
  createOrder,
  getOrderStats,
  listCustomers,
  listOrders,
  payPartyDebt,
  saveCustomer,
  updateOrderStatus,
  updateOrderTracking,
} from "../services/orders.service";
import {
  getDashboardReport,
  getPeriodReport,
} from "../services/reports.service";
import { createSale } from "../services/sales.service";
import {
  ensureSyncIdentity,
  handleSyncPull,
  handleSyncPush,
  verifySyncToken,
} from "../services/sync.service";
import type {
  CreateOrderInput,
  CreateSaleInput,
  LanServerInfo,
  OrderStatus,
  SaveProductInput,
} from "../shared/types";
import { MOBILE_COMPANION_HTML } from "./pwaHtml";

let server: http.Server | null = null;
let serverPort = 4040;
const sseClients = new Set<http.ServerResponse>();

function isExcludedAdapter(name: string, ip: string): boolean {
  const parts = ip.split('.').map(Number);
  const isCgnat = parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127;
  const isVirtual = /tailscale|vethernet|wsl|docker|virtual|vmware|vbox|hyper-v|tun|tap|hamachi|zerotier|wireguard|loopback|nord|proton|bluetooth/i.test(
    name
  );
  return isVirtual || isCgnat || ip.startsWith('169.254.');
}

function scoreLanCandidate(name: string, ip: string): number {
  const parts = ip.split('.').map(Number);
  let score = 30;
  if (parts[0] === 192 && parts[1] === 168) score = 100;
  else if (parts[0] === 10 || (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31)) score = 70;
  if (/wi-?fi|wlan|wireless/i.test(name)) score += 20;
  else if (/ethernet|lan/i.test(name)) score += 10;
  return score;
}

export function listLanCandidates(): Array<{ name: string; ip: string; score: number }> {
  const nets = os.networkInterfaces();
  const candidates: Array<{ name: string; ip: string; score: number }> = [];
  for (const [name, list] of Object.entries(nets)) {
    for (const iface of list ?? []) {
      if (iface.family === 'IPv4' && !iface.internal && !isExcludedAdapter(name, iface.address)) {
        candidates.push({ name, ip: iface.address, score: scoreLanCandidate(name, iface.address) });
      }
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates;
}

export function detectLanIp(): string {
  const best = listLanCandidates()[0];
  return best ? best.ip : '127.0.0.1';
}

export function getLanServerInfo(): LanServerInfo {
  const candidates = listLanCandidates();
  const ip = candidates[0]?.ip || '127.0.0.1';
  return {
    running: server !== null && server.listening,
    port: serverPort,
    ip,
    url: `http://${ip}:${serverPort}`,
    urls: candidates.map((c) => `http://${c.ip}:${serverPort}`),
    connectedClients: sseClients.size,
  };
}

export function broadcastLanRefresh(): void {
  const payload = `data: ${JSON.stringify({ type: "refresh", ts: Date.now() })}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
}

function readJsonBody(
  req: http.IncomingMessage,
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 6e6) reject(new Error("Body too large"));
    });
    req.on("end", () => {
      try {
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res: http.ServerResponse, code: number, data: unknown): void {
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
  });
  res.end(JSON.stringify(data));
}

function localDateIso(offsetDays = 0): string {
  const now = new Date();
  now.setDate(now.getDate() + offsetDays);
  const offsetMs = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 10);
}

function readHeldCarts(): Array<Record<string, unknown>> {
  try {
    const raw = getSetting("_mobile_held_carts");
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? (parsed as Array<Record<string, unknown>>)
      : [];
  } catch {
    return [];
  }
}

function writeHeldCarts(carts: Array<Record<string, unknown>>): void {
  setSetting("_mobile_held_carts", JSON.stringify(carts));
}

function readBundledAsset(prefixes: string[], ext: string): Buffer | null {
  const dirs = [
    path.join(__dirname, "../renderer/assets"),
    path.join(process.cwd(), "out/renderer/assets"),
    path.join(process.cwd(), "build"),
    path.join(process.cwd(), "src/renderer/src/assets/fonts"),
    path.join(process.cwd(), "src/renderer/src/assets"),
  ];
  for (const dir of dirs) {
    try {
      if (!fs.existsSync(dir)) continue;
      const files = fs.readdirSync(dir);
      const found = files.find(
        (f) =>
          f.toLowerCase().endsWith(ext) &&
          prefixes.some((p) => f.toLowerCase().startsWith(p.toLowerCase())),
      );
      if (found) return fs.readFileSync(path.join(dir, found));
    } catch {}
  }
  return null;
}

function buildPwaManifest(): string {
  const storeName = getSetting("store_name") || "EL GOLEA FASHION";
  return JSON.stringify(
    {
      name: `${storeName} — المرافق المحمول`,
      short_name: storeName,
      description:
        "تطبيق PWA متصل محلياً بالكاشير عبر Wi-Fi لإدارة المبيعات والمخزون وتتبع الطرود",
      dir: "rtl",
      lang: "ar",
      start_url: "/",
      scope: "/",
      display: "standalone",
      orientation: "portrait",
      background_color: "#10131B",
      theme_color: "#10131B",
      icons: [
        {
          src: "/icon.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "any",
        },
      ],
    },
    null,
    2,
  );
}

const PWA_SW_JS = `const CACHE_NAME = 'elgolea-pwa-v2';
const SHELL_URLS = ['/', '/manifest.webmanifest', '/icon.png', '/fonts/Cairo.ttf'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/media/')) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
`;

function extractAuthToken(
  req: http.IncomingMessage,
  url: URL,
): string {
  const auth = req.headers.authorization;
  if (auth && auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return (url.searchParams.get("token") || "").trim();
}

function isRemoteTunnelTraffic(req: http.IncomingMessage): boolean {
  return Boolean(
    req.headers["cf-ray"] ||
      req.headers["cf-connecting-ip"] ||
      req.headers["x-forwarded-for"],
  );
}

export function startLanServer(
  port = 4040,
  onDataMutated?: () => void,
): LanServerInfo {
  if (server && server.listening) return getLanServerInfo();
  serverPort = Number(process.env.ELGOLEA_LAN_PORT) || port;
  ensureSyncIdentity();

  server = http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", `http://localhost:${serverPort}`);

    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Device-Id",
      });
      res.end();
      return;
    }

    try {
      const token = extractAuthToken(req, url);
      const isSyncRoute = url.pathname.startsWith("/api/v1/sync/");
      const needsTokenOverTunnel =
        isRemoteTunnelTraffic(req) &&
        (url.pathname.startsWith("/api/") ||
          url.pathname.startsWith("/media/") ||
          url.pathname.startsWith("/download/"));

      if (isSyncRoute || needsTokenOverTunnel) {
        if (!verifySyncToken(token)) {
          sendJson(res, 401, { error: "رمز المزامنة (Bearer Token) غير صالح أو مفقود" });
          return;
        }
      }

      if (url.pathname === "/api/v1/sync/push" && req.method === "POST") {
        const body = await readJsonBody(req);
        try {
          const result = handleSyncPush(body);
          broadcastLanRefresh();
          onDataMutated?.();
          sendJson(res, 200, result);
        } catch (syncErr) {
          const msg = syncErr instanceof Error ? syncErr.message : "Sync error";
          const code = msg.includes("DEVICE_DISABLED") || msg.includes("SUBSCRIPTION_LIMITED") ? 403 : 400;
          sendJson(res, code, { error: msg });
        }
        return;
      }

      if (url.pathname === "/api/v1/sync/pull" && req.method === "GET") {
        try {
          const result = handleSyncPull({
            storeId: url.searchParams.get("storeId") || "",
            deviceId:
              String(req.headers["x-device-id"] || "") ||
              url.searchParams.get("deviceId") ||
              "unknown-mobile",
            platform: url.searchParams.get("platform") || "MOBILE",
            since: url.searchParams.get("since") || "",
            limit: Number(url.searchParams.get("limit")) || 100,
          });
          sendJson(res, 200, result);
        } catch (syncErr) {
          const msg = syncErr instanceof Error ? syncErr.message : "Sync error";
          const code = msg.includes("DEVICE_DISABLED") || msg.includes("SUBSCRIPTION_LIMITED") ? 403 : 400;
          sendJson(res, code, { error: msg });
        }
        return;
      }
      if (url.pathname === "/api/events") {
        res.writeHead(200, {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
          "Access-Control-Allow-Origin": "*",
        });
        sseClients.add(res);
        res.write(
          `data: ${JSON.stringify({ type: "connected", clients: sseClients.size })}\n\n`,
        );
        req.on("close", () => sseClients.delete(res));
        return;
      }

      if (url.pathname === "/manifest.webmanifest" && req.method === "GET") {
        res.writeHead(200, {
          "Content-Type": "application/manifest+json; charset=utf-8",
          "Cache-Control": "no-cache",
        });
        res.end(buildPwaManifest());
        return;
      }

      if (url.pathname === "/sw.js" && req.method === "GET") {
        res.writeHead(200, {
          "Content-Type": "application/javascript; charset=utf-8",
          "Cache-Control": "no-cache",
        });
        res.end(PWA_SW_JS);
        return;
      }

      if (url.pathname === "/icon.png" && req.method === "GET") {
        const buf = readBundledAsset(["brand-icon", "icon"], ".png");
        if (!buf) {
          res.writeHead(404);
          res.end();
          return;
        }
        res.writeHead(200, {
          "Content-Type": "image/png",
          "Content-Length": buf.length,
          "Cache-Control": "public, max-age=86400",
        });
        res.end(buf);
        return;
      }

      if (url.pathname === "/fonts/Cairo.ttf" && req.method === "GET") {
        const buf = readBundledAsset(["Cairo"], ".ttf");
        if (!buf) {
          res.writeHead(404);
          res.end();
          return;
        }
        res.writeHead(200, {
          "Content-Type": "font/ttf",
          "Content-Length": buf.length,
          "Cache-Control": "public, max-age=604800",
        });
        res.end(buf);
        return;
      }

      if (url.pathname === "/download/elgolea-fashion.apk" && req.method === "GET") {
        const apkCandidates = [
          path.join(process.resourcesPath || "", "elgolea-fashion-mobile.apk"),
          path.join(__dirname, "../../resources/elgolea-fashion-mobile.apk"),
          path.join(process.cwd(), "resources/elgolea-fashion-mobile.apk"),
          path.join(process.cwd(), "dist/elgolea-fashion-mobile.apk"),
          path.join(process.cwd(), "mobile-apk/build/app/outputs/flutter-apk/app-release.apk"),
        ];
        const foundApk = apkCandidates.find((p) => {
          try {
            return Boolean(p) && fs.existsSync(p) && fs.statSync(p).isFile();
          } catch {
            return false;
          }
        });
        if (!foundApk) {
          sendJson(res, 404, { error: "ملف APK غير متوفر بعد" });
          return;
        }
        const stat = fs.statSync(foundApk);
        res.writeHead(200, {
          "Content-Type": "application/vnd.android.package-archive",
          "Content-Length": stat.size,
          "Content-Disposition": 'attachment; filename="EL-GOLEA-FASHION.apk"',
          "Cache-Control": "no-cache",
        });
        fs.createReadStream(foundApk).pipe(res);
        return;
      }

      if (url.pathname === "/api/bootstrap" && req.method === "GET") {
        sendJson(res, 200, {
          store_name: getSetting("store_name") || "EL GOLEA FASHION",
          lan_url: getLanServerInfo().url,
          license: getLicenseStatus(),
          profiles: listLoginProfiles(),
        });
        return;
      }

      if (url.pathname === "/api/dashboard" && req.method === "GET") {
        sendJson(res, 200, getDashboardReport());
        return;
      }

      if (url.pathname === "/api/report" && req.method === "GET") {
        const range = url.searchParams.get("range") || "today";
        const today = localDateIso(0);
        const from =
          range === "month"
            ? localDateIso(-29)
            : range === "week"
              ? localDateIso(-6)
              : today;
        sendJson(res, 200, getPeriodReport(from, today));
        return;
      }

      if (url.pathname === "/api/products" && req.method === "GET") {
        const q = url.searchParams.get("q") || "";
        sendJson(res, 200, listProducts({ search: q }));
        return;
      }

      const barcodeMatch = url.pathname.match(
        /^\/api\/variants\/barcode\/(.+)$/,
      );
      if (barcodeMatch && req.method === "GET") {
        const variant = getVariantByBarcode(
          decodeURIComponent(barcodeMatch[1]),
        );
        if (!variant) {
          sendJson(res, 404, { error: "الباركود غير موجود في قاعدة البيانات" });
          return;
        }
        sendJson(res, 200, variant);
        return;
      }

      if (url.pathname === "/api/templates" && req.method === "GET") {
        sendJson(res, 200, listProductTemplates());
        return;
      }

      if (url.pathname === "/api/orders" && req.method === "GET") {
        const status = url.searchParams.get("status") || undefined;
        sendJson(res, 200, listOrders(status));
        return;
      }

      if (url.pathname === "/api/orders/stats" && req.method === "GET") {
        sendJson(res, 200, getOrderStats());
        return;
      }

      if (url.pathname === "/api/customers" && req.method === "GET") {
        sendJson(res, 200, listCustomers());
        return;
      }

      if (url.pathname === "/api/sales/held" && req.method === "GET") {
        sendJson(res, 200, readHeldCarts());
        return;
      }

      const receiptMatch = url.pathname.match(/^\/api\/sales\/(\d+)\/receipt$/);
      if (receiptMatch && req.method === "GET") {
        sendJson(res, 200, { html: getReceiptHtml(Number(receiptMatch[1])) });
        return;
      }

      const bordereauMatch = url.pathname.match(
        /^\/api\/orders\/(\d+)\/bordereau$/,
      );
      if (bordereauMatch && req.method === "GET") {
        sendJson(res, 200, {
          html: getOrderBordereauHtml(Number(bordereauMatch[1])),
        });
        return;
      }

      if (url.pathname.startsWith("/media/") && req.method === "GET") {
        const fname = decodeURIComponent(url.pathname.slice("/media/".length));
        const full = resolveMediaFile(fname);
        if (!full) {
          res.writeHead(404);
          res.end();
          return;
        }
        const ext = path.extname(full).toLowerCase();
        const mime =
          ext === ".png"
            ? "image/png"
            : ext === ".webp"
              ? "image/webp"
              : "image/jpeg";
        res.writeHead(200, {
          "Content-Type": mime,
          "Cache-Control": "public, max-age=3600",
        });
        fs.createReadStream(full).pipe(res);
        return;
      }

      if (url.pathname === "/api/auth/login" && req.method === "POST") {
        const body = await readJsonBody(req);
        const user = login(
          String(body.username || ""),
          String(body.password || ""),
        );
        if (!user) {
          sendJson(res, 401, {
            error: "اسم المستخدم أو كلمة المرور غير صحيحة",
          });
          return;
        }
        sendJson(res, 200, { user });
        return;
      }

      if (url.pathname === "/api/products" && req.method === "POST") {
        const body = await readJsonBody(req);
        const id = saveProduct(body as unknown as SaveProductInput);
        broadcastLanRefresh();
        onDataMutated?.();
        sendJson(res, 200, { ok: true, id });
        return;
      }

      if (url.pathname === "/api/products/image" && req.method === "POST") {
        const body = await readJsonBody(req);
        const productId = Number(body.product_id);
        const dataUrl = String(body.data_url || "");
        const imagePath = saveProductImageFromDataUrl(productId, dataUrl);
        broadcastLanRefresh();
        onDataMutated?.();
        sendJson(res, 200, { ok: true, image_path: imagePath });
        return;
      }

      if (url.pathname === "/api/stock/adjust" && req.method === "POST") {
        const body = await readJsonBody(req);
        const variantId = Number(body.variant_id);
        const delta = Number(body.delta);
        const notes = String(body.notes || "تعديل سريع من الهاتف عبر Wi-Fi");
        const userId = Number(body.user_id) || 1;
        const qty = adjustVariantStock(variantId, delta, notes, userId);
        broadcastLanRefresh();
        onDataMutated?.();
        sendJson(res, 200, { ok: true, stock_quantity: qty });
        return;
      }

      if (url.pathname === "/api/sales" && req.method === "POST") {
        const body = await readJsonBody(req);
        const result = createSale({
          customer_id: body.customer_id ? Number(body.customer_id) : null,
          cashier_id: Number(body.cashier_id) || 1,
          items: (body.items as CreateSaleInput["items"]) || [],
          discount_amount: Number(body.discount_amount) || 0,
          amount_paid: Number(body.amount_paid) || 0,
          payment_method: String(
            body.payment_method || "cash",
          ) as CreateSaleInput["payment_method"],
          notes: body.notes ? String(body.notes) : "بيع من مرافق الهاتف PWA",
        });
        if (body.print_receipt) {
          void printReceipt(result.id).catch(() => {});
        }
        broadcastLanRefresh();
        onDataMutated?.();
        sendJson(res, 200, result);
        return;
      }

      const printSaleMatch = url.pathname.match(/^\/api\/sales\/(\d+)\/print$/);
      if (printSaleMatch && req.method === "POST") {
        await printReceipt(Number(printSaleMatch[1]));
        sendJson(res, 200, { ok: true });
        return;
      }

      if (url.pathname === "/api/sales/hold" && req.method === "POST") {
        const body = await readJsonBody(req);
        const carts = readHeldCarts();
        carts.unshift({
          id: String(Date.now()),
          label: String(body.label || "فاتورة معلقة من الهاتف"),
          items: Array.isArray(body.items) ? body.items : [],
          customer_id: body.customer_id ?? null,
          discount_amount: Number(body.discount_amount) || 0,
          created_at: new Date().toISOString(),
        });
        writeHeldCarts(carts.slice(0, 20));
        broadcastLanRefresh();
        onDataMutated?.();
        sendJson(res, 200, { ok: true });
        return;
      }

      const delHeldMatch = url.pathname.match(/^\/api\/sales\/held\/(.+)$/);
      if (delHeldMatch && req.method === "DELETE") {
        const targetId = decodeURIComponent(delHeldMatch[1]);
        writeHeldCarts(
          readHeldCarts().filter((c) => String(c.id) !== targetId),
        );
        broadcastLanRefresh();
        onDataMutated?.();
        sendJson(res, 200, { ok: true });
        return;
      }

      if (url.pathname === "/api/orders" && req.method === "POST") {
        const body = await readJsonBody(req);
        const result = createOrder({
          ...(body as unknown as CreateOrderInput),
          source: "mobile-pwa",
        });
        broadcastLanRefresh();
        onDataMutated?.();
        sendJson(res, 200, result);
        return;
      }

      if (url.pathname === "/api/orders/status" && req.method === "POST") {
        const body = await readJsonBody(req);
        updateOrderStatus(
          Number(body.order_id),
          String(body.status) as OrderStatus,
          Number(body.user_id) || 1,
        );
        broadcastLanRefresh();
        onDataMutated?.();
        sendJson(res, 200, { ok: true });
        return;
      }

      if (url.pathname === "/api/orders/tracking" && req.method === "POST") {
        const body = await readJsonBody(req);
        updateOrderTracking(
          Number(body.order_id),
          String(body.tracking_code || ""),
          body.delivery_company ? String(body.delivery_company) : undefined,
        );
        broadcastLanRefresh();
        onDataMutated?.();
        sendJson(res, 200, { ok: true });
        return;
      }

      const printOrderMatch = url.pathname.match(
        /^\/api\/orders\/(\d+)\/print$/,
      );
      if (printOrderMatch && req.method === "POST") {
        await printOrderBordereau(Number(printOrderMatch[1]));
        sendJson(res, 200, { ok: true });
        return;
      }

      if (url.pathname === "/api/customers" && req.method === "POST") {
        const body = await readJsonBody(req);
        const id = saveCustomer({
          id: body.id ? Number(body.id) : undefined,
          name: String(body.name || "").trim(),
          phone: body.phone ? String(body.phone) : undefined,
          address: body.address ? String(body.address) : undefined,
          customer_type:
            body.customer_type === "wholesale" ? "wholesale" : "retail",
        });
        broadcastLanRefresh();
        onDataMutated?.();
        sendJson(res, 200, { ok: true, id });
        return;
      }

      if (url.pathname === "/api/customers/pay" && req.method === "POST") {
        const body = await readJsonBody(req);
        payPartyDebt(
          "customer",
          Number(body.customer_id),
          Number(body.amount),
          String(body.method || "cash"),
          Number(body.user_id) || 1,
          null,
        );
        broadcastLanRefresh();
        onDataMutated?.();
        sendJson(res, 200, { ok: true });
        return;
      }

      if (url.pathname === "/" || url.pathname === "/index.html") {
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-cache",
        });
        res.end(MOBILE_COMPANION_HTML);
        return;
      }

      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : "Server error",
      });
    }
  });

  server.on("error", (err) => {
    console.warn("[LAN]", err.message);
  });
  server.listen(serverPort, "0.0.0.0");
  return getLanServerInfo();
}

export function stopLanServer(): void {
  for (const c of sseClients) {
    try {
      c.end();
    } catch {}
  }
  sseClients.clear();
  if (server) {
    server.close();
    server = null;
  }
}
