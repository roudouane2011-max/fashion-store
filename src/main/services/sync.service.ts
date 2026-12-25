import crypto from 'crypto';
import { getDB, getSetting, nextDocNumber, setSetting } from '../db/database';
import { getLicenseStatus } from './license.service';

export interface SyncIdentity {
  storeId: string;
  syncToken: string;
  desktopDeviceId: string;
}

export interface SyncPushResultItem {
  idempotencyKey: string;
  status: 'APPLIED' | 'DUPLICATE' | 'CONFLICT' | 'REJECTED';
  code?: string;
  message?: string;
  productId?: string;
  serverStockQty?: number;
}

export function ensureSyncIdentity(): SyncIdentity {
  let storeId = getSetting('sync_store_id');
  if (!storeId) {
    storeId = crypto.randomUUID();
    setSetting('sync_store_id', storeId);
  }
  let syncToken = getSetting('sync_token');
  if (!syncToken) {
    syncToken = crypto.randomBytes(24).toString('hex');
    setSetting('sync_token', syncToken);
  }
  let desktopDeviceId = getSetting('sync_desktop_device_id');
  if (!desktopDeviceId) {
    desktopDeviceId = crypto.randomUUID();
    setSetting('sync_desktop_device_id', desktopDeviceId);
  }

  // Ensure current PC appears inside sync_devices
  try {
    getDB()
      .prepare(
        `INSERT OR IGNORE INTO sync_devices (device_id, store_id, device_name, platform, last_synced_at, is_active)
         VALUES (?, ?, 'كاشير المحل (PC)', 'DESKTOP', ?, 1)`
      )
      .run(desktopDeviceId, storeId, new Date().toISOString());
  } catch {}

  return { storeId, syncToken, desktopDeviceId };
}

export function rotateSyncToken(): SyncIdentity {
  const identity = ensureSyncIdentity();
  const fresh = crypto.randomBytes(24).toString('hex');
  setSetting('sync_token', fresh);
  return { ...identity, syncToken: fresh };
}

export function verifySyncToken(candidate: string | null | undefined): boolean {
  if (!candidate || !candidate.trim()) return false;
  const { syncToken } = ensureSyncIdentity();
  const a = crypto.createHash('sha256').update(syncToken).digest();
  const b = crypto.createHash('sha256').update(candidate.trim()).digest();
  return crypto.timingSafeEqual(a, b);
}

export function listSyncDevices(): Array<{
  id: string;
  store_id: string;
  device_name: string;
  platform: string;
  last_synced_at: string | null;
  is_active: boolean;
}> {
  ensureSyncIdentity();
  const rows = getDB()
    .prepare('SELECT device_id, store_id, device_name, platform, last_synced_at, is_active FROM sync_devices ORDER BY platform ASC, last_synced_at DESC')
    .all() as Array<{
    device_id: string;
    store_id: string;
    device_name: string;
    platform: string;
    last_synced_at: string | null;
    is_active: number;
  }>;
  return rows.map((r) => ({
    id: r.device_id,
    store_id: r.store_id,
    device_name: r.device_name,
    platform: r.platform,
    last_synced_at: r.last_synced_at,
    is_active: r.is_active === 1
  }));
}

export function setSyncDeviceActive(deviceId: string, active: boolean): void {
  getDB()
    .prepare('UPDATE sync_devices SET is_active = ? WHERE device_id = ?')
    .run(active ? 1 : 0, deviceId);
}

function getOrCreateRemoteUuid(entityType: string, localId: number): string {
  const db = getDB();
  const existing = db
    .prepare('SELECT remote_uuid FROM sync_uuid_map WHERE entity_type = ? AND local_id = ? LIMIT 1')
    .get(entityType, localId) as { remote_uuid: string } | undefined;
  if (existing) return existing.remote_uuid;
  const created = crypto.randomUUID();
  db.prepare('INSERT OR IGNORE INTO sync_uuid_map (remote_uuid, entity_type, local_id) VALUES (?, ?, ?)').run(
    created,
    entityType,
    localId
  );
  return created;
}

function resolveVariantId(remoteProductId: string, sku?: string, barcode?: string): number | null {
  const db = getDB();
  if (remoteProductId) {
    const mapped = db
      .prepare("SELECT local_id FROM sync_uuid_map WHERE remote_uuid = ? AND entity_type = 'variant' LIMIT 1")
      .get(remoteProductId) as { local_id: number } | undefined;
    if (mapped) return mapped.local_id;
  }
  if (barcode) {
    const byBc = db.prepare('SELECT id FROM product_variants WHERE barcode = ? LIMIT 1').get(barcode) as
      | { id: number }
      | undefined;
    if (byBc) return byBc.id;
  }
  if (sku) {
    const bySku = db.prepare('SELECT id FROM product_variants WHERE sku = ? LIMIT 1').get(sku) as
      | { id: number }
      | undefined;
    if (bySku) return bySku.id;
  }
  return null;
}

function guardDeviceAndPlan(storeId: string, deviceId: string, platform: string, deviceName?: string): void {
  const lic = getLicenseStatus();
  if (lic.limited) {
    throw new Error('SUBSCRIPTION_LIMITED: يرجى تفعيل أو تجديد اشتراك البرنامج');
  }
  const db = getDB();
  const existing = db.prepare('SELECT is_active FROM sync_devices WHERE device_id = ? LIMIT 1').get(deviceId) as
    | { is_active: number }
    | undefined;
  if (existing && existing.is_active === 0) {
    throw new Error('DEVICE_DISABLED: هذا الجهاز موقوف من إدارة المتجر');
  }
  db.prepare(
    `INSERT INTO sync_devices (device_id, store_id, device_name, platform, last_synced_at, is_active)
     VALUES (?, ?, ?, ?, ?, 1)
     ON CONFLICT(device_id) DO UPDATE SET last_synced_at = excluded.last_synced_at, store_id = excluded.store_id`
  ).run(deviceId, storeId, deviceName || (platform === 'MOBILE' ? 'هاتف محمول' : 'حاسوب'), platform, new Date().toISOString());
}

export function handleSyncPush(body: Record<string, unknown>): {
  serverTime: string;
  results: SyncPushResultItem[];
} {
  const identity = ensureSyncIdentity();
  const storeId = String(body.storeId || identity.storeId);
  const deviceId = String(body.deviceId || 'unknown-mobile');
  const platform = String(body.platform || 'MOBILE');

  guardDeviceAndPlan(storeId, deviceId, platform);

  const db = getDB();
  const serverTime = new Date().toISOString();
  const results: SyncPushResultItem[] = [];

  const tx = db.transaction(() => {
    const products = Array.isArray(body.products) ? (body.products as Array<Record<string, unknown>>) : [];
    const movements = Array.isArray(body.movements) ? (body.movements as Array<Record<string, unknown>>) : [];
    const invoices = Array.isArray(body.invoices) ? (body.invoices as Array<Record<string, unknown>>) : [];
    const orders = Array.isArray(body.orders) ? (body.orders as Array<Record<string, unknown>>) : [];

    // 1. Products (upsert variant + product)
    for (const p of products) {
      const remoteUuid = String(p.id || '');
      const sku = String(p.sku || `MOB-${Date.now()}`).trim();
      const barcode = String(p.barcode || sku).trim();
      const name = String(p.name || 'منتج').trim();
      const category = String(p.category || 'قمصان');
      const size = String(p.size || 'M');
      const color = String(p.color || 'أسود');
      const retail = Math.max(0, Number(p.unit_price) || 0);
      const cost = Math.max(0, Number(p.cost_price) || 0);
      const wholesale = Math.max(0, Number(p.wholesale_price) || 0);
      const stockQty = Math.max(0, Math.round(Number(p.stock_qty) || 0));

      let variantId = resolveVariantId(remoteUuid, sku, barcode);
      if (variantId) {
        const varRow = db.prepare('SELECT product_id FROM product_variants WHERE id = ?').get(variantId) as
          | { product_id: number }
          | undefined;
        if (varRow) {
          db.prepare(
            'UPDATE products SET name = ?, category = ?, retail_price = ?, wholesale_price = ?, cost_price = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
          ).run(name, category, retail, wholesale, cost, varRow.product_id);
        }
      } else {
        const existingProd = db.prepare('SELECT id FROM products WHERE model_code = ? LIMIT 1').get(sku) as
          | { id: number }
          | undefined;
        let prodId = existingProd?.id;
        if (!prodId) {
          const insProd = db
            .prepare(
              `INSERT INTO products (model_code, name, category, retail_price, wholesale_price, cost_price)
               VALUES (?, ?, ?, ?, ?, ?)`
            )
            .run(sku, name, category, retail, wholesale, cost);
          prodId = Number(insProd.lastInsertRowid);
        }
        const insVar = db
          .prepare(
            `INSERT INTO product_variants (product_id, size, color, sku, barcode, stock_quantity)
             VALUES (?, ?, ?, ?, ?, ?)`
          )
          .run(prodId, size, color, sku, barcode, stockQty);
        variantId = Number(insVar.lastInsertRowid);
        if (remoteUuid) {
          db.prepare('INSERT OR REPLACE INTO sync_uuid_map (remote_uuid, entity_type, local_id) VALUES (?, ?, ?)').run(
            remoteUuid,
            'variant',
            variantId
          );
        }
      }
      if (remoteUuid) {
        results.push({ idempotencyKey: remoteUuid, status: 'APPLIED' });
      }
    }

    // 2. Stock movements (adjustments)
    for (const mov of movements) {
      const idemKey = String(mov.idempotency_key || mov.id || '');
      if (!idemKey) continue;
      const seen = db.prepare('SELECT status FROM sync_idempotency WHERE idempotency_key = ? LIMIT 1').get(idemKey) as
        | { status: string }
        | undefined;
      if (seen) {
        results.push({ idempotencyKey: idemKey, status: 'DUPLICATE' });
        continue;
      }

      const prodUuid = String(mov.product_id || '');
      const variantId = resolveVariantId(prodUuid);
      if (!variantId) {
        results.push({ idempotencyKey: idemKey, status: 'REJECTED', message: 'Product variant not mapped yet' });
        continue;
      }
      const delta = Math.round(Number(mov.qty_delta) || 0);
      const vRow = db.prepare('SELECT stock_quantity FROM product_variants WHERE id = ?').get(variantId) as {
        stock_quantity: number;
      };
      const nextQty = Math.max(0, vRow.stock_quantity + delta);
      db.prepare('UPDATE product_variants SET stock_quantity = ? WHERE id = ?').run(nextQty, variantId);
      db.prepare(
        `INSERT INTO inventory_movements (variant_id, movement_type, quantity, reference_type, reference_id, notes, created_by)
         VALUES (?, ?, ?, 'mobile_sync', NULL, ?, 1)`
      ).run(variantId, delta >= 0 ? 'in' : 'out', Math.abs(delta), String(mov.notes || 'مزامنة حركة هاتف'));
      db.prepare('INSERT INTO sync_idempotency (idempotency_key, entity_type, entity_id, status) VALUES (?, ?, ?, ?)').run(
        idemKey,
        'MOVEMENT',
        String(mov.id || idemKey),
        'APPLIED'
      );
      results.push({ idempotencyKey: idemKey, status: 'APPLIED', productId: prodUuid, serverStockQty: nextQty });
    }

    // 3. Offline Invoices (SALE & PURCHASE)
    for (const bundle of invoices) {
      const inv = (bundle.invoice as Record<string, unknown>) || bundle;
      const items = Array.isArray(bundle.items) ? (bundle.items as Array<Record<string, unknown>>) : [];
      const idemKey = String(inv.idempotency_key || inv.id || '');
      if (!idemKey) continue;

      const seen = db.prepare('SELECT status FROM sync_idempotency WHERE idempotency_key = ? LIMIT 1').get(idemKey) as
        | { status: string }
        | undefined;
      if (seen) {
        results.push({ idempotencyKey: idemKey, status: 'DUPLICATE' });
        continue;
      }

      const invType = String(inv.invoice_type || 'SALE');
      if (invType === 'PURCHASE') {
        const supName = String(inv.supplier_name || 'مورد الهاتف').trim();
        let sup = db.prepare('SELECT id FROM suppliers WHERE name = ? LIMIT 1').get(supName) as
          | { id: number }
          | undefined;
        if (!sup) {
          const insSup = db.prepare('INSERT INTO suppliers (name) VALUES (?)').run(supName);
          sup = { id: Number(insSup.lastInsertRowid) };
        }
        const invNum = nextDocNumber('ACH', 'purchase');
        const createdIso = String(inv.created_offline_at || serverTime).slice(0, 10);
        const totalAmt = Math.max(0, Number(inv.total_amount) || 0);
        const paidAmt = Math.max(0, Number(inv.amount_paid) || 0);
        const insP = db
          .prepare(
            `INSERT INTO purchase_invoices (invoice_number, supplier_id, invoice_date, total_amount, amount_paid, notes, created_by)
             VALUES (?, ?, ?, ?, ?, ?, 1)`
          )
          .run(invNum, sup.id, createdIso, totalAmt, paidAmt, `مزامنة هاتف: ${String(inv.invoice_number || '')}`);
        const purchaseId = Number(insP.lastInsertRowid);

        for (const it of items) {
          const vId = resolveVariantId(String(it.product_id || ''), String(it.sku || ''));
          if (!vId) continue;
          const qty = Math.max(1, Math.round(Number(it.quantity) || 1));
          const uCost = Math.max(0, Number(it.unit_price) || 0);
          db.prepare(
            'INSERT INTO purchase_items (purchase_id, variant_id, quantity, unit_cost, subtotal) VALUES (?, ?, ?, ?, ?)'
          ).run(purchaseId, vId, qty, uCost, qty * uCost);
          db.prepare('UPDATE product_variants SET stock_quantity = stock_quantity + ? WHERE id = ?').run(qty, vId);
          db.prepare(
            `INSERT INTO inventory_movements (variant_id, movement_type, quantity, reference_type, reference_id, notes, created_by)
             VALUES (?, 'in', ?, 'purchase', ?, 'تموين متزامن من الهاتف', 1)`
          ).run(vId, qty, purchaseId);
        }

        db.prepare('INSERT INTO sync_idempotency (idempotency_key, entity_type, entity_id, status) VALUES (?, ?, ?, ?)').run(
          idemKey,
          'INVOICE',
          String(purchaseId),
          'APPLIED'
        );
        results.push({ idempotencyKey: idemKey, status: 'APPLIED' });
        continue;
      }

      // SALE invoice: never drop a real offline sale; flag LOW_STOCK_CONFLICT if stock went below requested
      const saleNum = nextDocNumber('VTE', 'sale');
      const createdAt = String(inv.created_offline_at || serverTime);
      const saleDate = createdAt.slice(0, 10);
      const saleTime = createdAt.length >= 19 ? createdAt.slice(11, 19) : '12:00:00';
      const discount = Math.max(0, Number(inv.discount_amount) || 0);
      const totalAmt = Math.max(0, Number(inv.total_amount) || 0);
      const subtotal = totalAmt + discount;
      const paidAmt = Math.max(0, Number(inv.amount_paid) || 0);

      let conflictProductId: string | undefined;
      let conflictServerQty: number | undefined;

      const insSale = db
        .prepare(
          `INSERT INTO sales (sale_number, sale_date, sale_time, customer_id, shift_id, subtotal, discount_amount, total_amount, amount_paid, change_amount, payment_method, sale_mode, cashier_id, notes)
           VALUES (?, ?, ?, NULL, NULL, ?, ?, ?, ?, 0, ?, 'retail', 1, ?)`
        )
        .run(
          saleNum,
          saleDate,
          saleTime,
          subtotal,
          discount,
          totalAmt,
          paidAmt,
          String(inv.payment_method || 'cash'),
          `مزامنة هاتف (${String(inv.invoice_number || '')})`
        );
      const saleId = Number(insSale.lastInsertRowid);

      for (const it of items) {
        const remoteProdId = String(it.product_id || '');
        const vId = resolveVariantId(remoteProdId, String(it.sku || ''));
        if (!vId) continue;
        const qty = Math.max(1, Math.round(Number(it.quantity) || 1));
        const uPrice = Math.max(0, Number(it.unit_price) || 0);
        const uCost = Math.max(0, Number(it.cost_price) || 0);

        const vRow = db.prepare('SELECT stock_quantity FROM product_variants WHERE id = ?').get(vId) as {
          stock_quantity: number;
        };
        if (vRow.stock_quantity < qty && !conflictProductId) {
          conflictProductId = remoteProdId;
          conflictServerQty = Math.max(0, vRow.stock_quantity - qty);
        }
        const remaining = Math.max(0, vRow.stock_quantity - qty);
        db.prepare('UPDATE product_variants SET stock_quantity = ? WHERE id = ?').run(remaining, vId);
        db.prepare(
          'INSERT INTO sale_items (sale_id, variant_id, quantity, unit_price, cost_price, subtotal) VALUES (?, ?, ?, ?, ?, ?)'
        ).run(saleId, vId, qty, uPrice, uCost, qty * uPrice);
        db.prepare(
          `INSERT INTO inventory_movements (variant_id, movement_type, quantity, reference_type, reference_id, notes, created_by)
           VALUES (?, 'out', ?, 'sale', ?, 'بيع متزامن من الهاتف', 1)`
        ).run(vId, qty, saleId);
      }

      if (totalAmt > 0 && paidAmt > 0) {
        db.prepare('INSERT INTO sale_payments (sale_id, method, amount) VALUES (?, ?, ?)').run(
          saleId,
          String(inv.payment_method || 'cash'),
          Math.min(paidAmt, totalAmt)
        );
      }

      const finalStatus: 'APPLIED' | 'CONFLICT' = conflictProductId ? 'CONFLICT' : 'APPLIED';
      db.prepare('INSERT INTO sync_idempotency (idempotency_key, entity_type, entity_id, status) VALUES (?, ?, ?, ?)').run(
        idemKey,
        'INVOICE',
        String(saleId),
        finalStatus
      );
      results.push({
        idempotencyKey: idemKey,
        status: finalStatus,
        code: conflictProductId ? 'LOW_STOCK_CONFLICT' : undefined,
        productId: conflictProductId,
        serverStockQty: conflictServerQty
      });
    }

    // 4. Orders & tracking updates
    for (const bundle of orders) {
      const ord = (bundle.order as Record<string, unknown>) || bundle;
      const remoteOrderId = String(ord.id || '');
      const idemKey = String(ord.idempotency_key || remoteOrderId);
      if (!remoteOrderId) continue;

      const mapped = db
        .prepare("SELECT local_id FROM sync_uuid_map WHERE remote_uuid = ? AND entity_type = 'order' LIMIT 1")
        .get(remoteOrderId) as { local_id: number } | undefined;

      if (mapped) {
        db.prepare(
          `UPDATE orders SET status = ?, tracking_code = ?, delivery_company = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
        ).run(
          String(ord.status || 'new'),
          String(ord.tracking_code || ''),
          String(ord.delivery_company || 'Yalidine'),
          mapped.local_id
        );
        results.push({ idempotencyKey: idemKey, status: 'APPLIED' });
        continue;
      }

      const seen = db.prepare('SELECT status FROM sync_idempotency WHERE idempotency_key = ? LIMIT 1').get(idemKey) as
        | { status: string }
        | undefined;
      if (seen) {
        results.push({ idempotencyKey: idemKey, status: 'DUPLICATE' });
        continue;
      }

      const orderNumber = nextDocNumber('CMD', 'order');
      const qty = Math.max(1, Math.round(Number(ord.quantity) || 1));
      const uPrice = Math.max(0, Number(ord.unit_price) || 0);
      const shipFee = Math.max(0, Number(ord.shipping_fee) || 0);
      const subtotal = uPrice * qty;
      const totalAmt = Math.max(0, Number(ord.total_amount) || subtotal + shipFee);

      const insOrd = db
        .prepare(
          `INSERT INTO orders (order_number, status, customer_name, customer_phone, wilaya, commune, address, delivery_company, delivery_type, tracking_code, source, shipping_fee, subtotal, total_amount)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'mobile-offline', ?, ?, ?)`
        )
        .run(
          orderNumber,
          String(ord.status || 'new'),
          String(ord.customer_name || 'زبون'),
          String(ord.customer_phone || ''),
          String(ord.wilaya || '16 - الجزائر'),
          String(ord.commune || 'الجزائر'),
          String(ord.address || ''),
          String(ord.delivery_company || 'Yalidine'),
          String(ord.delivery_type || 'home'),
          String(ord.tracking_code || ''),
          shipFee,
          subtotal,
          totalAmt
        );
      const localOrderId = Number(insOrd.lastInsertRowid);
      const vId = resolveVariantId(String(ord.product_id || ''));
      if (vId) {
        db.prepare(
          'INSERT INTO order_items (order_id, variant_id, quantity, unit_price, cost_price, subtotal) VALUES (?, ?, ?, ?, 0, ?)'
        ).run(localOrderId, vId, qty, uPrice, subtotal);
        db.prepare('UPDATE product_variants SET stock_quantity = MAX(0, stock_quantity - ?) WHERE id = ?').run(qty, vId);
      }

      db.prepare('INSERT OR REPLACE INTO sync_uuid_map (remote_uuid, entity_type, local_id) VALUES (?, ?, ?)').run(
        remoteOrderId,
        'order',
        localOrderId
      );
      db.prepare('INSERT INTO sync_idempotency (idempotency_key, entity_type, entity_id, status) VALUES (?, ?, ?, ?)').run(
        idemKey,
        'ORDER',
        String(localOrderId),
        'APPLIED'
      );
      results.push({ idempotencyKey: idemKey, status: 'APPLIED' });
    }
  });

  tx();
  return { serverTime, results };
}

export function handleSyncPull(params: {
  storeId: string;
  deviceId: string;
  platform: string;
  since?: string;
  limit?: number;
}): {
  serverTime: string;
  hasMore: boolean;
  storeName: string;
  plan: string;
  products: Array<Record<string, unknown>>;
  orders: Array<Record<string, unknown>>;
  devices: Array<Record<string, unknown>>;
} {
  const identity = ensureSyncIdentity();
  const storeId = params.storeId || identity.storeId;
  guardDeviceAndPlan(storeId, params.deviceId || 'unknown-mobile', params.platform || 'MOBILE');

  const db = getDB();
  const serverTime = new Date().toISOString();
  const limit = Math.min(200, Math.max(10, Number(params.limit) || 100));
  const sinceIso = (params.since || '').trim();
  const sinceSqlite = sinceIso ? sinceIso.replace('T', ' ').slice(0, 19) : '';

  const varRows = db
    .prepare(
      `SELECT pv.id as variant_id, pv.sku, pv.barcode, pv.size, pv.color, pv.stock_quantity, pv.reorder_level, pv.is_active as v_active,
              p.name, p.category, p.retail_price, p.wholesale_price, p.cost_price, p.image_path, p.is_active as p_active, p.updated_at
       FROM product_variants pv
       JOIN products p ON pv.product_id = p.id
       ${sinceSqlite ? 'WHERE p.updated_at >= ?' : ''}
       ORDER BY p.updated_at DESC
       LIMIT ?`
    )
    .all(...(sinceSqlite ? [sinceSqlite, limit] : [limit])) as Array<Record<string, unknown>>;

  const products = varRows.map((r) => {
    const uuid = getOrCreateRemoteUuid('variant', Number(r.variant_id));
    return {
      id: uuid,
      store_id: identity.storeId,
      sku: r.sku,
      barcode: r.barcode,
      name: r.name,
      category: r.category,
      size: r.size,
      color: r.color,
      unit_price: r.retail_price,
      wholesale_price: r.wholesale_price,
      cost_price: r.cost_price,
      stock_qty: r.stock_quantity,
      min_stock: r.reorder_level,
      allow_negative_stock: true,
      image_path: null,
      updated_at: r.updated_at,
      updated_by_device: identity.desktopDeviceId,
      version: 1,
      is_deleted: Number(r.v_active) === 0 || Number(r.p_active) === 0
    };
  });

  const ordRows = db
    .prepare(
      `SELECT o.*, (SELECT oi.variant_id FROM order_items oi WHERE oi.order_id = o.id LIMIT 1) as first_variant_id,
              (SELECT oi.quantity FROM order_items oi WHERE oi.order_id = o.id LIMIT 1) as first_qty,
              (SELECT oi.unit_price FROM order_items oi WHERE oi.order_id = o.id LIMIT 1) as first_price,
              (SELECT p.name FROM order_items oi JOIN product_variants pv ON oi.variant_id = pv.id JOIN products p ON pv.product_id = p.id WHERE oi.order_id = o.id LIMIT 1) as first_prod_name
       FROM orders o
       ${sinceSqlite ? 'WHERE o.updated_at >= ?' : ''}
       ORDER BY o.updated_at DESC
       LIMIT ?`
    )
    .all(...(sinceSqlite ? [sinceSqlite, limit] : [limit])) as Array<Record<string, unknown>>;

  const orders = ordRows.map((o) => {
    const uuid = getOrCreateRemoteUuid('order', Number(o.id));
    const varUuid = o.first_variant_id ? getOrCreateRemoteUuid('variant', Number(o.first_variant_id)) : '';
    return {
      id: uuid,
      store_id: identity.storeId,
      device_id: identity.desktopDeviceId,
      order_number: o.order_number,
      customer_name: o.customer_name,
      customer_phone: o.customer_phone,
      wilaya: o.wilaya,
      commune: o.commune,
      address: o.address || '',
      delivery_company: o.delivery_company || 'Yalidine',
      delivery_type: o.delivery_type || 'home',
      tracking_code: o.tracking_code || '',
      shipping_fee: o.shipping_fee || 0,
      total_amount: o.total_amount || 0,
      status: o.status || 'new',
      product_id: varUuid,
      product_name: o.first_prod_name || 'طلبية ملابس',
      quantity: o.first_qty || 1,
      unit_price: o.first_price || 0,
      created_offline_at: String(o.created_at || serverTime),
      updated_at: String(o.updated_at || serverTime),
      idempotency_key: uuid
    };
  });

  const lic = getLicenseStatus();
  return {
    serverTime,
    hasMore: false,
    storeName: getSetting('store_name') || 'EL GOLEA FASHION',
    plan: lic.plan || 'HYBRID_DUO',
    products,
    orders,
    devices: listSyncDevices()
  };
}
