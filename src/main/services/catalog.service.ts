import { getDB } from '../db/database';
import { saveTemplateImageFromDataUrl } from './media.service';
import type { Product, ProductTemplate, ProductVariant, SaveProductInput } from '../shared/types';

export function listProducts(filters?: { search?: string; category?: string }): Product[] {
  const db = getDB();
  const where: string[] = ['p.is_active = 1'];
  const params: unknown[] = [];

  if (filters?.category && filters.category !== 'all') {
    where.push('p.category = ?');
    params.push(filters.category);
  }
  if (filters?.search?.trim()) {
    const q = `%${filters.search.trim()}%`;
    where.push('(p.name LIKE ? OR p.model_code LIKE ? OR EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id AND (pv.barcode LIKE ? OR pv.sku LIKE ?)))');
    params.push(q, q, q, q);
  }

  const products = db
    .prepare(`SELECT p.* FROM products p WHERE ${where.join(' AND ')} ORDER BY p.id DESC`)
    .all(...params) as Product[];

  const getVars = db.prepare(
    'SELECT * FROM product_variants WHERE product_id = ? AND is_active = 1 ORDER BY color, id'
  );
  for (const prod of products) {
    prod.variants = getVars.all(prod.id) as ProductVariant[];
    prod.total_stock = prod.variants.reduce((sum, v) => sum + v.stock_quantity, 0);
  }
  return products;
}

export function getProduct(id: number): Product | null {
  const db = getDB();
  const prod = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Product | undefined;
  if (!prod) return null;
  prod.variants = db
    .prepare('SELECT * FROM product_variants WHERE product_id = ? AND is_active = 1 ORDER BY color, id')
    .all(id) as ProductVariant[];
  return prod;
}

export function getVariantByBarcode(barcode: string): (ProductVariant & { product_name: string; retail_price: number; wholesale_price: number; image_path: string | null }) | null {
  const clean = barcode.trim();
  if (!clean) return null;
  const row = getDB()
    .prepare(
      `SELECT pv.*, p.name as product_name, p.retail_price, p.wholesale_price, p.image_path
       FROM product_variants pv
       JOIN products p ON pv.product_id = p.id
       WHERE (pv.barcode = ? OR pv.sku = ?) AND pv.is_active = 1 AND p.is_active = 1
       LIMIT 1`
    )
    .get(clean, clean);
  return (row as ProductVariant & { product_name: string; retail_price: number; wholesale_price: number; image_path: string | null }) ?? null;
}

export function saveProduct(input: SaveProductInput): number {
  const db = getDB();
  const tx = db.transaction(() => {
    let productId = input.id;
    if (productId) {
      db.prepare(
        `UPDATE products
         SET model_code = ?, name = ?, category = ?, gender = ?, brand = ?, retail_price = ?, wholesale_price = ?, cost_price = ?, image_path = COALESCE(?, image_path), updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`
      ).run(
        input.model_code.trim(),
        input.name.trim(),
        input.category.trim(),
        input.gender ?? 'رجالي',
        input.brand ?? null,
        input.retail_price,
        input.wholesale_price,
        input.cost_price,
        input.image_path ?? null,
        productId
      );
    } else {
      const exists = db.prepare('SELECT id FROM products WHERE model_code = ?').get(input.model_code.trim()) as
        | { id: number }
        | undefined;
      if (exists) {
        throw new Error(`كود الموديل (${input.model_code.trim()}) مستخدم مسبقاً، يرجى اختيار كود آخر`);
      }
      const res = db
        .prepare(
          'INSERT INTO products (model_code, name, category, gender, brand, retail_price, wholesale_price, cost_price, image_path) VALUES (?,?,?,?,?,?,?,?,?)'
        )
        .run(
          input.model_code.trim(),
          input.name.trim(),
          input.category.trim(),
          input.gender ?? 'رجالي',
          input.brand ?? null,
          input.retail_price,
          input.wholesale_price,
          input.cost_price,
          input.image_path ?? null
        );
      productId = Number(res.lastInsertRowid);
    }

    if (input.variants && input.variants.length > 0) {
      const updateVar = db.prepare('UPDATE product_variants SET stock_quantity = ? WHERE id = ? AND product_id = ?');
      const insVar = db.prepare(
        'INSERT OR IGNORE INTO product_variants (product_id, size, color, color_hex, sku, barcode, stock_quantity) VALUES (?,?,?,?,?,?,?)'
      );
      for (const v of input.variants) {
        if (v.id) updateVar.run(Math.max(0, v.stock_quantity), v.id, productId);
        else insVar.run(productId, v.size, v.color, v.color_hex, v.sku, v.barcode, Math.max(0, v.stock_quantity));
      }
    } else if (!input.id && input.sizes.length > 0 && input.colors.length > 0) {
      const insVar = db.prepare(
        'INSERT OR IGNORE INTO product_variants (product_id, size, color, color_hex, sku, barcode, stock_quantity) VALUES (?,?,?,?,?,?,?)'
      );
      let seq = Date.now() % 1000000;
      for (const color of input.colors) {
        for (const size of input.sizes) {
          const sku = `${input.model_code.trim()}-${color.name}-${size}`;
          const barcode = `613${String(productId).padStart(4, '0')}${String(++seq).padStart(6, '0')}`.slice(0, 13);
          insVar.run(productId, size, color.name, color.hex, sku, barcode, input.default_stock ?? 5);
        }
      }
    }

    return productId;
  });
  return tx();
}

export function archiveProduct(id: number): void {
  const db = getDB();
  db.prepare('UPDATE products SET is_active = 0 WHERE id = ?').run(id);
  db.prepare('UPDATE product_variants SET is_active = 0 WHERE product_id = ?').run(id);
}

export function importProductsBatch(items: SaveProductInput[]): { imported: number; skipped: number } {
  const db = getDB();
  let imported = 0;
  let skipped = 0;
  const tx = db.transaction(() => {
    for (const item of items) {
      const code = item.model_code?.trim();
      const name = item.name?.trim();
      if (!code || !name) {
        skipped++;
        continue;
      }
      const dup = db.prepare('SELECT id FROM products WHERE model_code = ?').get(code) as { id: number } | undefined;
      if (dup) {
        skipped++;
        continue;
      }
      saveProduct(item);
      imported++;
    }
  });
  tx();
  return { imported, skipped };
}

export function adjustVariantStock(variantId: number, delta: number, notes: string, userId: number): number {
  const db = getDB();
  const tx = db.transaction(() => {
    const row = db.prepare('SELECT stock_quantity FROM product_variants WHERE id = ?').get(variantId) as
      | { stock_quantity: number }
      | undefined;
    if (!row) throw new Error('الصنف غير موجود');
    const nextQty = Math.max(0, row.stock_quantity + delta);
    db.prepare('UPDATE product_variants SET stock_quantity = ? WHERE id = ?').run(nextQty, variantId);
    db.prepare(
      'INSERT INTO inventory_movements (variant_id, movement_type, quantity, reference_type, notes, created_by) VALUES (?,?,?,?,?,?)'
    ).run(variantId, delta >= 0 ? 'in' : 'adjustment', Math.abs(delta), 'manual', notes, userId);
    return nextQty;
  });
  return tx();
}

export function listMovements(limit = 60): unknown[] {
  return getDB()
    .prepare(
      `SELECT im.*, pv.size, pv.color, pv.sku, p.name as product_name, u.full_name as user_name
       FROM inventory_movements im
       JOIN product_variants pv ON im.variant_id = pv.id
       JOIN products p ON pv.product_id = p.id
       LEFT JOIN users u ON im.created_by = u.id
       ORDER BY im.id DESC LIMIT ?`
    )
    .all(limit);
}

export function listProductTemplates(): ProductTemplate[] {
  return getDB().prepare('SELECT * FROM product_templates ORDER BY sort_order ASC, id ASC').all() as ProductTemplate[];
}

export function saveProductTemplate(input: {
  id?: number;
  name: string;
  category: string;
  gender?: string;
  default_sizes: string;
  default_colors: string;
  default_retail: number;
  default_wholesale: number;
  default_cost: number;
  image_path?: string | null;
}): number {
  const db = getDB();
  let resolvedImagePath = input.image_path ?? null;
  if (resolvedImagePath && resolvedImagePath.startsWith('data:image/')) {
    resolvedImagePath = saveTemplateImageFromDataUrl(resolvedImagePath);
  }
  if (input.id) {
    db.prepare(
      'UPDATE product_templates SET name = ?, category = ?, gender = ?, default_sizes = ?, default_colors = ?, default_retail = ?, default_wholesale = ?, default_cost = ?, image_path = COALESCE(?, image_path) WHERE id = ?'
    ).run(
      input.name.trim(),
      input.category.trim(),
      input.gender ?? 'رجالي',
      input.default_sizes,
      input.default_colors,
      input.default_retail,
      input.default_wholesale,
      input.default_cost,
      resolvedImagePath,
      input.id
    );
    return input.id;
  }
  const res = db
    .prepare(
      'INSERT INTO product_templates (name, category, gender, default_sizes, default_colors, default_retail, default_wholesale, default_cost, image_path, sort_order) VALUES (?,?,?,?,?,?,?,?,?,99)'
    )
    .run(
      input.name.trim(),
      input.category.trim(),
      input.gender ?? 'رجالي',
      input.default_sizes,
      input.default_colors,
      input.default_retail,
      input.default_wholesale,
      input.default_cost,
      resolvedImagePath
    );
  return Number(res.lastInsertRowid);
}

export function deleteProductTemplate(id: number): void {
  getDB().prepare('DELETE FROM product_templates WHERE id = ?').run(id);
}
