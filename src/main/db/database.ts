import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import { SCHEMA_SQL } from './schema';
import { ensureSeedMediaFile } from '../services/media.service';

let db: Database.Database | null = null;
let currentDataDir = '';

export function getDB(): Database.Database {
  if (!db) throw new Error('قاعدة البيانات غير مهيأة');
  return db;
}

export function getDataDir(): string {
  return currentDataDir;
}

export function initDatabase(userDataPath: string): Database.Database {
  currentDataDir = path.join(userDataPath, 'data');
  fs.mkdirSync(currentDataDir, { recursive: true });
  const dbPath = path.join(currentDataDir, 'elgolea_v2.db');

  db = new Database(dbPath);
  db.exec(SCHEMA_SQL);
  ensureMigrations(db);
  seedDefaults(db);
  return db;
}

function ensureMigrations(database: Database.Database): void {
  const prodCols = database.prepare('PRAGMA table_info(products)').all() as Array<{ name: string }>;
  if (!prodCols.some((c) => c.name === 'image_path')) {
    database.exec('ALTER TABLE products ADD COLUMN image_path TEXT');
  }

  const orderCols = database.prepare('PRAGMA table_info(orders)').all() as Array<{ name: string }>;
  const addOrderCol = (name: string, def: string): void => {
    if (!orderCols.some((c) => c.name === name)) {
      database.exec(`ALTER TABLE orders ADD COLUMN ${name} ${def}`);
    }
  };
  addOrderCol('delivery_type', "TEXT DEFAULT 'home'");
  addOrderCol('tracking_code', 'TEXT');
  addOrderCol('source', "TEXT DEFAULT 'instagram'");
  addOrderCol('shipping_paid_by', "TEXT DEFAULT 'customer'");
  addOrderCol('discount_amount', 'REAL DEFAULT 0');

  database.exec(`
    CREATE TABLE IF NOT EXISTS sync_idempotency (
      idempotency_key TEXT PRIMARY KEY,
      entity_type     TEXT NOT NULL,
      entity_id       TEXT NOT NULL,
      status          TEXT NOT NULL,
      response_json   TEXT,
      created_at      TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sync_uuid_map (
      remote_uuid TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      local_id    INTEGER NOT NULL,
      updated_at  TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_sync_uuid_local ON sync_uuid_map(entity_type, local_id);

    CREATE TABLE IF NOT EXISTS sync_devices (
      device_id      TEXT PRIMARY KEY,
      store_id       TEXT NOT NULL,
      device_name    TEXT NOT NULL,
      platform       TEXT NOT NULL,
      last_synced_at TEXT,
      is_active      INTEGER DEFAULT 1
    );
  `);
}

export function closeDatabase(): void {
  if (db) {
    db.close();
    db = null;
  }
}

export function reinitDatabaseConnection(): Database.Database {
  closeDatabase();
  const dbPath = path.join(currentDataDir, 'elgolea_v2.db');
  db = new Database(dbPath);
  db.exec(SCHEMA_SQL);
  ensureMigrations(db);
  seedDefaults(db);
  return db;
}

export function getSetting(key: string): string | null {
  const row = getDB().prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row ? row.value : null;
}

export function setSetting(key: string, value: string): void {
  getDB().prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, value);
}

export function getAllSettings(): Record<string, string> {
  const rows = getDB().prepare('SELECT key, value FROM settings').all() as Array<{
    key: string;
    value: string;
  }>;
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

const SEQ_TABLES: Record<string, { table: string; col: string }> = {
  order: { table: 'orders', col: 'order_number' },
  sale: { table: 'sales', col: 'sale_number' },
  return: { table: 'sale_returns', col: 'return_number' },
  wholesale: { table: 'wholesale_invoices', col: 'invoice_number' },
  purchase: { table: 'purchase_invoices', col: 'invoice_number' }
};

export function nextDocNumber(prefix: string, seqKey: string): string {
  const database = getDB();
  const year = new Date().getFullYear();
  const key = `_seq_${seqKey}_${year}`;
  const row = database.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  let next = row ? parseInt(row.value, 10) + 1 : 1;

  const target = SEQ_TABLES[seqKey];
  if (target) {
    const existsStmt = database.prepare(`SELECT 1 FROM ${target.table} WHERE ${target.col} = ? LIMIT 1`);
    while (existsStmt.get(`${prefix}-${year}-${String(next).padStart(5, '0')}`)) {
      next += 1;
    }
  }

  database.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, String(next));
  return `${prefix}-${year}-${String(next).padStart(5, '0')}`;
}

function seedDefaults(database: Database.Database): void {
  const defaultSettings: Array<[string, string]> = [
    ['store_name', 'EL GOLEA FASHION'],
    ['store_phone', '0550 00 00 00'],
    ['store_address', 'وسط المدينة، المنيعة - الجزائر'],
    ['store_rc', ''],
    ['store_nif', ''],
    ['store_nis', ''],
    ['store_art', ''],
    ['receipt_footer', 'شكراً لزيارتكم — التبديل خلال 7 أيام بالوصل'],
    ['receipt_paper_size', '80mm'],
    ['receipt_printable_width_mm', ''],
    ['receipt_padding_mm', '1.5'],
    ['receipt_feed_mm', '6'],
    ['receipt_font_scale', '1'],
    ['label_paper_size', '40x20mm'],
    ['printer_receipt_name', ''],
    ['printer_label_name', ''],
    ['printer_invoice_name', ''],
    ['theme', 'dark'],
    ['image_card_style', 'cutout'],
    ['watermark_enabled', '1'],
    ['watermark_text', 'EL GOLEA FASHION'],
    ['watermark_image_data', ''],
    ['watermark_opacity', '0.08'],
    ['lan_port', '4040'],
    ['sync_store_id', crypto.randomUUID()],
    ['sync_token', crypto.randomBytes(24).toString('hex')],
    ['cf_tunnel_mode', 'quick'],
    ['cf_tunnel_token', ''],
    ['cf_tunnel_domain', ''],
    ['enabled_modules', JSON.stringify({ wholesale: true, online: true, lan: true, finance: true })]
  ];
  const insertSetting = database.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [k, v] of defaultSettings) {
    insertSetting.run(k, v);
  }

  const userCount = (database.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  if (userCount === 0) {
    const ownerHash = bcrypt.hashSync('1234', 10);
    const cashierHash = bcrypt.hashSync('1234', 10);
    database
      .prepare('INSERT INTO users (username, password_hash, full_name, role, phone) VALUES (?,?,?,?,?)')
      .run('admin', ownerHash, 'المدير العام', 'owner', '0550000001');
    database
      .prepare('INSERT INTO users (username, password_hash, full_name, role, phone) VALUES (?,?,?,?,?)')
      .run('caisse', cashierHash, 'أمين الصندوق', 'cashier', '0550000002');
  }

  const prodCount = (database.prepare('SELECT COUNT(*) as c FROM products').get() as { c: number }).c;
  if (prodCount === 0) {
    seedSampleCatalog(database);
  }
  backfillStarterImages(database);
}

const STARTER_IMAGE_MAP: Record<string, string> = {
  'JK-204': 'seed-jk204.jpg',
  'SH-118': 'seed-sh118.jpg',
  'DR-509': 'seed-dr509.jpg',
  'SN-302': 'seed-sn302.jpg'
};

const DEFAULT_TEMPLATES: Array<{
  name: string;
  category: string;
  gender: string;
  sizes: string;
  colors: string;
  retail: number;
  wholesale: number;
  cost: number;
  image: string;
  order: number;
}> = [
  { name: 'قميص كلاسيك أكسفورد', category: 'قمصان', gender: 'رجالي', sizes: 'S,M,L,XL', colors: 'أبيض,كحلي,بيج', retail: 3200, wholesale: 2400, cost: 1850, image: 'seed-sh118.jpg', order: 1 },
  { name: 'جاكيت / معطف شتوي', category: 'سترات ومعاطف', gender: 'رجالي', sizes: 'M,L,XL,XXL', colors: 'أسود,كحلي,بني', retail: 6800, wholesale: 5200, cost: 4100, image: 'seed-jk204.jpg', order: 2 },
  { name: 'فستان مطرز / سهرة', category: 'فساتين', gender: 'نسائي', sizes: 'S,M,L,XL', colors: 'زمردي,بيج,أسود', retail: 5900, wholesale: 4500, cost: 3400, image: 'seed-dr509.jpg', order: 3 },
  { name: 'سروال جينز كلاسيك', category: 'سراويل', gender: 'رجالي', sizes: '30,32,34,36', colors: 'أزرق,أسود,رمادي', retail: 4200, wholesale: 3200, cost: 2400, image: 'tpl-jeans.jpg', order: 4 },
  { name: 'هودي / سويتر قطن', category: 'هودي وكنزات', gender: 'للجنسين', sizes: 'S,M,L,XL', colors: 'بيج,أسود,رمادي', retail: 3900, wholesale: 2900, cost: 2200, image: 'tpl-hoodie.jpg', order: 5 },
  { name: 'بليزر / جاكيت بدلة', category: 'بدلات وبليزر', gender: 'رجالي', sizes: '48,50,52,54', colors: 'كحلي,أسود,رمادي', retail: 9500, wholesale: 7400, cost: 5800, image: 'tpl-blazer.jpg', order: 6 },
  { name: 'حذاء رياضي جلد طبيعي', category: 'أحذية', gender: 'رجالي', sizes: '40,41,42,43,44', colors: 'أبيض,أسود', retail: 7400, wholesale: 5800, cost: 4600, image: 'seed-sn302.jpg', order: 7 },
  { name: 'حذاء كلاسيكي جلد', category: 'أحذية كلاسيكية', gender: 'رجالي', sizes: '40,41,42,43,44', colors: 'بني,أسود', retail: 8200, wholesale: 6400, cost: 5000, image: 'tpl-dress-shoes.jpg', order: 8 },
  { name: 'حقيبة يد جلد فاخرة', category: 'حقائب', gender: 'نسائي', sizes: 'Standard', colors: 'أسود,بيج,بني', retail: 5500, wholesale: 4200, cost: 3100, image: 'tpl-handbag.jpg', order: 9 },
  { name: 'إكسسوارات (حزام / نظارة / ساعة)', category: 'إكسسوارات', gender: 'للجنسين', sizes: 'Standard', colors: 'أسود,بني', retail: 2500, wholesale: 1800, cost: 1200, image: 'tpl-accessories.jpg', order: 10 }
];

function backfillStarterImages(database: Database.Database): void {
  const upd = database.prepare("UPDATE products SET image_path = ? WHERE model_code = ? AND (image_path IS NULL OR image_path = '')");
  for (const [code, file] of Object.entries(STARTER_IMAGE_MAP)) {
    const ready = ensureSeedMediaFile(file);
    if (ready) upd.run(ready, code);
  }

  const tplCount = (database.prepare('SELECT COUNT(*) as c FROM product_templates').get() as { c: number }).c;
  if (tplCount === 0) {
    const insTpl = database.prepare(
      'INSERT INTO product_templates (name, category, gender, default_sizes, default_colors, default_retail, default_wholesale, default_cost, image_path, sort_order) VALUES (?,?,?,?,?,?,?,?,?,?)'
    );
    for (const t of DEFAULT_TEMPLATES) {
      insTpl.run(t.name, t.category, t.gender, t.sizes, t.colors, t.retail, t.wholesale, t.cost, t.image, t.order);
    }
  }
  for (const t of DEFAULT_TEMPLATES) {
    ensureSeedMediaFile(t.image);
  }
}

function seedSampleCatalog(database: Database.Database): void {
  const sampleProducts = [
    {
      model_code: 'JK-204',
      name: 'جاكيت جلد كلاسيك',
      category: 'سترات ومعاطف',
      gender: 'رجالي',
      brand: 'EL GOLEA SELECT',
      retail_price: 6800,
      wholesale_price: 5200,
      cost_price: 4100,
      colors: [
        { name: 'أسود', hex: '#111827' },
        { name: 'بني', hex: '#78350F' }
      ],
      sizes: ['M', 'L', 'XL'],
      stocks: [4, 7, 3, 2, 5, 1]
    },
    {
      model_code: 'SH-118',
      name: 'قميص كتان صيفي',
      category: 'قمصان',
      gender: 'رجالي',
      brand: 'ATLAS WEAR',
      retail_price: 3200,
      wholesale_price: 2400,
      cost_price: 1850,
      colors: [
        { name: 'أبيض', hex: '#F8FAFC' },
        { name: 'كحلي', hex: '#1E3A8A' },
        { name: 'بيج', hex: '#D6C5A9' }
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      stocks: [5, 2, 8, 4, 3, 6, 4, 1, 2, 4, 6, 3]
    },
    {
      model_code: 'DR-509',
      name: 'فستان ميدي مطرز',
      category: 'فساتين',
      gender: 'نسائي',
      brand: 'NOOR MODE',
      retail_price: 5900,
      wholesale_price: 4500,
      cost_price: 3400,
      colors: [
        { name: 'زمردي', hex: '#059669' },
        { name: 'بيج', hex: '#E5D3B3' }
      ],
      sizes: ['S', 'M', 'L'],
      stocks: [3, 6, 2, 4, 5, 2]
    },
    {
      model_code: 'SN-302',
      name: 'حذاء رياضي جلد طبيعي',
      category: 'أحذية',
      gender: 'رجالي',
      brand: 'STEP PRO',
      retail_price: 7400,
      wholesale_price: 5800,
      cost_price: 4600,
      colors: [
        { name: 'أبيض', hex: '#F1F5F9' },
        { name: 'أسود', hex: '#0F172A' }
      ],
      sizes: ['40', '41', '42', '43'],
      stocks: [2, 5, 4, 2, 3, 6, 5, 2]
    }
  ];

  const insProd = database.prepare(
    'INSERT INTO products (model_code, name, category, gender, brand, retail_price, wholesale_price, cost_price) VALUES (?,?,?,?,?,?,?,?)'
  );
  const insVar = database.prepare(
    'INSERT INTO product_variants (product_id, size, color, color_hex, sku, barcode, stock_quantity) VALUES (?,?,?,?,?,?,?)'
  );

  let barcodeSeq = 613000100001;
  const tx = database.transaction(() => {
    for (const p of sampleProducts) {
      const res = insProd.run(
        p.model_code,
        p.name,
        p.category,
        p.gender,
        p.brand,
        p.retail_price,
        p.wholesale_price,
        p.cost_price
      );
      const pid = Number(res.lastInsertRowid);
      let idx = 0;
      for (const c of p.colors) {
        for (const s of p.sizes) {
          const sku = `${p.model_code}-${c.name}-${s}`;
          const barcode = String(barcodeSeq++);
          insVar.run(pid, s, c.name, c.hex, sku, barcode, p.stocks[idx++] ?? 4);
        }
      }
    }

    database
      .prepare('INSERT INTO customers (name, phone, address, customer_type, total_credit) VALUES (?,?,?,?,?)')
      .run('محل النور للألبسة', '0661223344', 'ورقلة', 'wholesale', 32000);
    database
      .prepare('INSERT INTO customers (name, phone, address, customer_type, loyalty_points) VALUES (?,?,?,?,?)')
      .run('أمين بن علي', '0551998877', 'المنيعة', 'retail', 18);
    database
      .prepare('INSERT INTO suppliers (name, phone, address, total_debt) VALUES (?,?,?,?)')
      .run('مؤسسة الأطلس للاستيراد', '0770112233', 'العلمة - سطيف', 85000);

    // Seed 2 online orders (reserving stock cleanly)
    const firstVar = database.prepare('SELECT id, unit_price FROM (SELECT id, (SELECT retail_price FROM products WHERE id = product_variants.product_id) as unit_price FROM product_variants LIMIT 1)').get() as { id: number; unit_price: number };
    if (firstVar) {
      const ord = database
        .prepare(
          'INSERT INTO orders (order_number, status, customer_name, customer_phone, wilaya, commune, delivery_company, shipping_fee, subtotal, total_amount, stock_reserved) VALUES (?,?,?,?,?,?,?,?,?,?,1)'
        )
        .run('CMD-2026-00001', 'new', 'سارة منصوري', '0554112233', '16 - الجزائر', 'باب الزوار', 'Yalidine', 600, firstVar.unit_price, firstVar.unit_price + 600);
      database
        .prepare('INSERT INTO order_items (order_id, variant_id, quantity, unit_price, subtotal) VALUES (?,?,?,?,?)')
        .run(ord.lastInsertRowid, firstVar.id, 1, firstVar.unit_price, firstVar.unit_price);
      database.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('_seq_order_2026', '1');
    }
  });
  tx();
}
